import crypto from 'node:crypto'
import { Router, type Request } from 'express'
import { z } from 'zod'
import { serverConfig } from '../config.ts'
import { db, recordAdminAudit } from '../db.ts'
import {
  createRateLimiter,
  parseUtcTimestampMs,
  requireAdmin,
  resolveSessionContext,
  resolveSessionUser,
  SESSION_COOKIE_NAME,
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_REMEMBER_TTL_MS,
  SESSION_STANDARD_IDLE_TIMEOUT_MS,
  SESSION_STANDARD_TTL_MS,
  type AuthedRequest,
} from '../middleware.ts'
import { generateSessionToken, hashPassword, hashToken, verifyPassword } from '../security.ts'

const router = Router()
const loginLimiter = createRateLimiter(45, 10 * 60 * 1000)
const DUMMY_SCRYPT_HASH = hashPassword(crypto.randomBytes(24).toString('hex'))

const ACCOUNT_LOCK_WINDOW_MS = 15 * 60 * 1000
const ACCOUNT_LOCK_MAX_FAILURES = 10
const failedByEmail = new Map<string, { count: number; resetAt: number }>()

function isSecureCookieRequest(req: Request): boolean {
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0].trim()
  const isHttps = req.secure || forwardedProto === 'https'
  const host = (req.get('host') || '').toLowerCase()
  const isLocalLoopback = host.startsWith('localhost') || host.startsWith('127.0.0.1')
  return isHttps || (serverConfig.forceHttps && !isLocalLoopback)
}

function recordFailedLoginAttempt(email: string) {
  const now = Date.now()
  if (failedByEmail.size >= 1000) {
    for (const [k, v] of failedByEmail) {
      if (v.resetAt <= now) failedByEmail.delete(k)
    }
  }
  const cur = failedByEmail.get(email)
  if (!cur || cur.resetAt <= now) {
    failedByEmail.set(email, { count: 1, resetAt: now + ACCOUNT_LOCK_WINDOW_MS })
  } else {
    cur.count += 1
  }
}

const loginSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(6).max(200),
  rememberMe: z.boolean().optional().default(false),
})

router.post('/login', loginLimiter, (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email address and password.' })
    return
  }

  const email = parsed.data.email.trim().toLowerCase()
  const now = Date.now()
  const acctLock = failedByEmail.get(email)
  if (acctLock && acctLock.resetAt > now && acctLock.count >= ACCOUNT_LOCK_MAX_FAILURES) {
    const retryAfterSec = Math.max(1, Math.ceil((acctLock.resetAt - now) / 1000))
    res.setHeader('Retry-After', String(retryAfterSec))
    recordAdminAudit({
      userEmail: email,
      action: 'login_throttled',
      resourceType: 'auth',
      details: 'Temporary account login lockout after repeated failures',
    })
    res.status(429).json({ error: 'Too many failed sign-in attempts. Please wait and try again later.' })
    return
  }

  const user = db
    .prepare('SELECT id, email, name, role, password_hash FROM users WHERE email = ?')
    .get(email) as { id: number; email: string; name: string; role: string; password_hash: string } | undefined

  if (!user) {
    verifyPassword(parsed.data.password, DUMMY_SCRYPT_HASH)
  }
  const passwordValid = Boolean(user && verifyPassword(parsed.data.password, user.password_hash))

  if (!user || !passwordValid) {
    recordFailedLoginAttempt(email)
    recordAdminAudit({
      userEmail: email,
      action: 'login_failed',
      resourceType: 'auth',
      details: 'Rejected invalid credentials attempt',
    })
    res.status(401).json({ error: 'Invalid credentials.' })
    return
  }

  failedByEmail.delete(email)

  // Prune expired and per-session idle-exceeded sessions cleanly
  db.prepare(
    `DELETE FROM sessions
     WHERE expires_at <= datetime('now')
        OR (
          last_active_at != ''
          AND ((strftime('%s', 'now') - strftime('%s', last_active_at)) * 1000) > COALESCE(NULLIF(idle_timeout_ms, 0), ?)
        )`,
  ).run(SESSION_IDLE_TIMEOUT_MS)

  const rememberMe = Boolean(parsed.data.rememberMe)
  const ttlMs = rememberMe ? SESSION_REMEMBER_TTL_MS : SESSION_STANDARD_TTL_MS
  const idleTimeoutMs = rememberMe ? SESSION_IDLE_TIMEOUT_MS : SESSION_STANDARD_IDLE_TIMEOUT_MS
  const rawToken = generateSessionToken()
  const tokenHash = hashToken(rawToken)
  const expiresAt = new Date(Date.now() + ttlMs).toISOString()
  const userAgent = (req.get('user-agent') || '').slice(0, 240)
  const ipAddress = (req.ip || '').slice(0, 80)

  const insertResult = db
    .prepare(
      `INSERT INTO sessions (user_id, token_hash, expires_at, last_active_at, remember_me, idle_timeout_ms, user_agent, ip_address)
       VALUES (?, ?, ?, datetime('now'), ?, ?, ?, ?)`,
    )
    .run(user.id, tokenHash, expiresAt, rememberMe ? 1 : 0, idleTimeoutMs, userAgent, ipAddress)

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isSecureCookieRequest(req),
    path: '/',
    ...(rememberMe ? { maxAge: ttlMs } : {}),
  }

  res.cookie(SESSION_COOKIE_NAME, rawToken, cookieOptions)

  res.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    session: {
      id: Number(insertResult.lastInsertRowid),
      rememberMe,
      expiresAt,
      lastActiveAt: new Date().toISOString(),
      idleTimeoutMs,
      idleRemainingMs: idleTimeoutMs,
    },
  })
  recordAdminAudit({
    userId: user.id,
    userEmail: user.email,
    action: 'login_success',
    resourceType: 'auth',
    resourceId: user.id,
    details: `Role ${user.role} signed in (rememberMe=${rememberMe})`,
  })
})

router.post('/logout', (req, res) => {
  const user = resolveSessionUser(req)
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME]
  if (rawToken && typeof rawToken === 'string') {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken))
  }
  if (user) {
    recordAdminAudit({
      userId: user.id,
      userEmail: user.email,
      action: 'logout',
      resourceType: 'auth',
      resourceId: user.id,
    })
  }
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookieRequest(req),
    path: '/',
  })
  res.json({ ok: true })
})

router.get('/me', (req, res) => {
  const ctx = resolveSessionContext(req)
  if (!ctx) {
    res.status(401).json({ user: null, session: null })
    return
  }
  res.json({ user: ctx.user, session: ctx.session })
})

router.post('/heartbeat', (req, res) => {
  const ctx = resolveSessionContext(req, { forceTouch: true })
  if (!ctx) {
    res.status(401).json({ error: 'Authentication required' })
    return
  }
  res.json({ ok: true, session: ctx.session })
})

router.get('/sessions', requireAdmin, (req: AuthedRequest, res) => {
  const userId = req.user!.id
  const currentSessionId = req.sessionId ?? 0
  const now = Date.now()
  const rows = db
    .prepare(
      `SELECT id, remember_me, expires_at, last_active_at, idle_timeout_ms, user_agent, ip_address, created_at
       FROM sessions
       WHERE user_id = ? AND expires_at > datetime('now')
       ORDER BY last_active_at DESC, id DESC`,
    )
    .all(userId) as Array<{
    id: number
    remember_me: number
    expires_at: string
    last_active_at: string
    idle_timeout_ms: number
    user_agent: string
    ip_address: string
    created_at: string
  }>

  const activeSessions = rows
    .filter((row) => {
      const lastMs = parseUtcTimestampMs(row.last_active_at)
      const idleMs = row.idle_timeout_ms > 0 ? row.idle_timeout_ms : row.remember_me ? SESSION_IDLE_TIMEOUT_MS : SESSION_STANDARD_IDLE_TIMEOUT_MS
      return lastMs === 0 || now - lastMs <= idleMs
    })
    .map((row) => ({
      id: row.id,
      rememberMe: Boolean(row.remember_me),
      expiresAt: row.expires_at,
      lastActiveAt: row.last_active_at,
      idleTimeoutMs: row.idle_timeout_ms > 0 ? row.idle_timeout_ms : row.remember_me ? SESSION_IDLE_TIMEOUT_MS : SESSION_STANDARD_IDLE_TIMEOUT_MS,
      userAgent: row.user_agent,
      ipAddress: row.ip_address,
      createdAt: row.created_at,
      isCurrent: row.id === currentSessionId,
    }))

  res.json({ sessions: activeSessions })
})

router.delete('/sessions/:id', requireAdmin, (req: AuthedRequest, res) => {
  const sessionId = Number(req.params.id)
  if (!Number.isInteger(sessionId) || sessionId <= 0) {
    res.status(400).json({ error: 'Invalid session id.' })
    return
  }
  const userId = req.user!.id
  const info = db.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(sessionId, userId)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Session not found.' })
    return
  }
  if (sessionId === req.sessionId) {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureCookieRequest(req),
      path: '/',
    })
  }
  recordAdminAudit({
    userId,
    userEmail: req.user!.email,
    action: 'session_revoked',
    resourceType: 'auth',
    resourceId: sessionId,
  })
  res.json({ ok: true, revokedCurrent: sessionId === req.sessionId })
})

router.post('/logout-others', requireAdmin, (req: AuthedRequest, res) => {
  const userId = req.user!.id
  const currentSessionId = req.sessionId ?? 0
  const info = db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(userId, currentSessionId)
  recordAdminAudit({
    userId,
    userEmail: req.user!.email,
    action: 'logout_other_sessions',
    resourceType: 'auth',
    resourceId: userId,
    details: `Revoked ${info.changes} other active session(s)`,
  })
  res.json({ ok: true, revokedCount: info.changes })
})

export default router
