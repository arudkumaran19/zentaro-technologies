import { Router } from 'express'
import { z } from 'zod'
import { serverConfig } from '../config.ts'
import { db, recordAdminAudit } from '../db.ts'
import { createRateLimiter, resolveSessionUser, SESSION_COOKIE_NAME } from '../middleware.ts'
import { generateSessionToken, hashToken, verifyPassword } from '../security.ts'

const router = Router()
const loginLimiter = createRateLimiter(12, 10 * 60 * 1000)

const loginSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(6).max(200),
})

router.post('/login', loginLimiter, (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email address and password.' })
    return
  }

  const email = parsed.data.email.trim().toLowerCase()
  const user = db
    .prepare('SELECT id, email, name, role, password_hash FROM users WHERE email = ?')
    .get(email) as { id: number; email: string; name: string; role: string; password_hash: string } | undefined

  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    recordAdminAudit({
      userEmail: email,
      action: 'login_failed',
      resourceType: 'auth',
      details: 'Rejected invalid credentials attempt',
    })
    res.status(401).json({ error: 'Invalid credentials.' })
    return
  }

  const rawToken = generateSessionToken()
  const tokenHash = hashToken(rawToken)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
    user.id,
    tokenHash,
    expiresAt,
  )

  const isHttps = req.secure || req.get('x-forwarded-proto') === 'https'
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: serverConfig.forceHttps || isHttps,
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
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' })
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
