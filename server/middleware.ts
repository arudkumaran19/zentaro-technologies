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

export interface SessionMetadata {
  id: number
  rememberMe: boolean
  expiresAt: string
  lastActiveAt: string
  idleTimeoutMs: number
  idleRemainingMs: number
}

export interface SessionContext {
  user: AuthenticatedUser
  session: SessionMetadata
}

export interface AuthedRequest extends Request {
  user?: AuthenticatedUser
  sessionId?: number
}

export const SESSION_COOKIE_NAME = 'zentaro_session'
export const SESSION_STANDARD_IDLE_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes idle limit for standard sessions
export const SESSION_IDLE_TIMEOUT_MS = 12 * 60 * 60 * 1000 // 12 hours idle limit for Remember Me sessions
export const SESSION_STANDARD_TTL_MS = 8 * 60 * 60 * 1000 // 8 hours absolute cap for standard sessions
export const SESSION_REMEMBER_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days absolute cap for Remember Me sessions

export function parseUtcTimestampMs(raw: string | null | undefined): number {
  if (!raw) return 0
  const isoLike = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`
  const ms = Date.parse(isoLike)
  return Number.isFinite(ms) ? ms : 0
}

export function resolveSessionContext(req: Request, options?: { forceTouch?: boolean }): SessionContext | null {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME]
  if (!rawToken || typeof rawToken !== 'string') return null

  const tokenHash = hashToken(rawToken)
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role,
              s.id AS session_id, s.expires_at, s.last_active_at, s.remember_me, s.idle_timeout_ms
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(tokenHash) as
    | (AuthenticatedUser & {
        session_id: number
        expires_at: string
        last_active_at?: string
        remember_me?: number
        idle_timeout_ms?: number
      })
    | undefined

  if (!row) return null
  const now = Date.now()
  if (parseUtcTimestampMs(row.expires_at) <= now) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
    return null
  }

  const rememberMe = Boolean(row.remember_me)
  const idleTimeoutMs =
    typeof row.idle_timeout_ms === 'number' && row.idle_timeout_ms > 0
      ? row.idle_timeout_ms
      : rememberMe
        ? SESSION_IDLE_TIMEOUT_MS
        : SESSION_STANDARD_IDLE_TIMEOUT_MS

  const lastActiveMs = parseUtcTimestampMs(row.last_active_at)
  if (lastActiveMs > 0 && now - lastActiveMs > idleTimeoutMs) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
    return null
  }

  let effectiveLastActiveAt = row.last_active_at || new Date(now).toISOString()
  // Refresh sliding idle timestamp at most once per minute (or immediately when forceTouch is true)
  if (options?.forceTouch || lastActiveMs === 0 || now - lastActiveMs >= 60_000) {
    db.prepare(`UPDATE sessions SET last_active_at = datetime('now') WHERE token_hash = ?`).run(tokenHash)
    effectiveLastActiveAt = new Date(now).toISOString()
  }

  const nextLastActiveMs = parseUtcTimestampMs(effectiveLastActiveAt) || now
  const idleRemainingMs = Math.max(0, idleTimeoutMs - (now - nextLastActiveMs))

  return {
    user: { id: row.id, email: row.email, name: row.name, role: row.role },
    session: {
      id: row.session_id,
      rememberMe,
      expiresAt: row.expires_at,
      lastActiveAt: effectiveLastActiveAt,
      idleTimeoutMs,
      idleRemainingMs,
    },
  }
}

export function resolveSessionUser(req: Request): AuthenticatedUser | null {
  return resolveSessionContext(req)?.user ?? null
}

export function isPrivilegedCmsRole(role: string | undefined | null): boolean {
  return role === 'admin' || role === 'editor'
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const ctx = resolveSessionContext(req)
  if (!ctx || !isPrivilegedCmsRole(ctx.user.role)) {
    res.status(401).json({ error: 'Authentication required' })
    return
  }
  req.user = ctx.user
  req.sessionId = ctx.session.id
  next()
}

export function requireRole(...allowedRoles: Array<'admin' | 'editor'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const ctx = req.user && req.sessionId ? { user: req.user, session: { id: req.sessionId } } : resolveSessionContext(req)
    if (!ctx) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }
    if (!allowedRoles.includes(ctx.user.role as 'admin' | 'editor')) {
      res.status(403).json({ error: 'Insufficient role permissions for this internal operation' })
      return
    }
    req.user = ctx.user
    req.sessionId = ctx.session.id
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
