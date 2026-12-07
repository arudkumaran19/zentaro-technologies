import crypto from 'node:crypto'
import { Router, type Request } from 'express'
import { z } from 'zod'
import { serverConfig } from '../config.ts'
import { db, recordAdminAudit } from '../db.ts'
import { createRateLimiter, resolveSessionUser, SESSION_COOKIE_NAME } from '../middleware.ts'
import { generateSessionToken, hashPassword, hashToken, verifyPassword } from '../security.ts'

const router = Router()
const loginLimiter = createRateLimiter(25, 10 * 60 * 1000)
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

  // Prune expired and idle sessions cleanly
  db.prepare(
    `DELETE FROM sessions
     WHERE expires_at <= datetime('now')
        OR (last_active_at != '' AND last_active_at < datetime('now', '-12 hours'))`,
  ).run()

  const rawToken = generateSessionToken()
  const tokenHash = hashToken(rawToken)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, expires_at, last_active_at)
     VALUES (?, ?, ?, datetime('now'))`,
  ).run(user.id, tokenHash, expiresAt)

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookieRequest(req),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  })

  res.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  })
  recordAdminAudit({
    userId: user.id,
    userEmail: user.email,
    action: 'login_success',
    resourceType: 'auth',
    resourceId: user.id,
    details: `Role ${user.role} signed in`,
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
  const user = resolveSessionUser(req)
  if (!user) {
    res.status(401).json({ user: null })
    return
  }
  res.json({ user })
})

export default router
