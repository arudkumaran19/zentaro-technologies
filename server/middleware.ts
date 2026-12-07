import type { NextFunction, Request, Response } from 'express'
import { serverConfig } from './config.ts'
import { db } from './db.ts'
import { hashToken } from './security.ts'

export interface AuthenticatedUser {
  id: number
  email: string
  name: string
  role: string
}

export interface AuthedRequest extends Request {
  user?: AuthenticatedUser
}

export const SESSION_COOKIE_NAME = 'zentaro_session'
export const SESSION_IDLE_TIMEOUT_MS = 12 * 60 * 60 * 1000 // 12 hours idle limit

function parseUtcTimestampMs(raw: string | null | undefined): number {
  if (!raw) return 0
  const isoLike = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`
  const ms = Date.parse(isoLike)
  return Number.isFinite(ms) ? ms : 0
}

export function resolveSessionUser(req: Request): AuthenticatedUser | null {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME]
  if (!rawToken || typeof rawToken !== 'string') return null

  const tokenHash = hashToken(rawToken)
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, s.expires_at, s.last_active_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(tokenHash) as (AuthenticatedUser & { expires_at: string; last_active_at?: string }) | undefined

  if (!row) return null
  const now = Date.now()
  if (parseUtcTimestampMs(row.expires_at) <= now) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
    return null
  }

  const lastActiveMs = parseUtcTimestampMs(row.last_active_at)
  if (lastActiveMs > 0 && now - lastActiveMs > SESSION_IDLE_TIMEOUT_MS) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
    return null
  }

  // Refresh sliding idle timestamp at most once per minute
  if (lastActiveMs === 0 || now - lastActiveMs >= 60_000) {
    db.prepare(`UPDATE sessions SET last_active_at = datetime('now') WHERE token_hash = ?`).run(tokenHash)
  }

  return { id: row.id, email: row.email, name: row.name, role: row.role }
}

export function isPrivilegedCmsRole(role: string | undefined | null): boolean {
  return role === 'admin' || role === 'editor'
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = resolveSessionUser(req)
  if (!user || !isPrivilegedCmsRole(user.role)) {
    res.status(401).json({ error: 'Authentication required' })
    return
  }
  req.user = user
  next()
}

export function requireRole(...allowedRoles: Array<'admin' | 'editor'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = req.user ?? resolveSessionUser(req)
    if (!user) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }
    if (!allowedRoles.includes(user.role as 'admin' | 'editor')) {
      res.status(403).json({ error: 'Insufficient role permissions for this internal operation' })
      return
    }
    req.user = user
    next()
  }
}

export function createRateLimiter(maxHits: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>()
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now()
    if (buckets.size >= 2000) {
      for (const [k, v] of buckets) {
        if (v.resetAt <= now) buckets.delete(k)
      }
    }
    const cfIp = serverConfig.trustProxy ? req.get('cf-connecting-ip')?.trim() : ''
    const key = cfIp || req.ip || 'unknown'
    const current = buckets.get(key)
    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs })
      next()
      return
    }
    if (current.count >= maxHits) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retryAfterSec))
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' })
      return
    }
    current.count += 1
    next()
  }
}
