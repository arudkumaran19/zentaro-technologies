import crypto from 'node:crypto'
import path from 'node:path'

const isProduction = process.env.NODE_ENV === 'production'

const fallbackSecret = crypto
  .createHash('sha256')
  .update(`zentaro-dev-session-${process.cwd()}`)
  .digest('hex')

export const serverConfig = {
  port: Number(process.env.PORT ?? 3001),
  isProduction,
  dbPath: path.resolve(process.cwd(), process.env.DB_PATH ?? 'server/data/zentaro.db'),
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? 'server/uploads'),
  sessionSecret: process.env.SESSION_SECRET || (isProduction ? crypto.randomBytes(32).toString('hex') : fallbackSecret),
  adminEmail: (process.env.ADMIN_EMAIL ?? 'admin@zentaro.local').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? 'ZentaroAdmin!2026',
  usingDefaultAdminPassword: !process.env.ADMIN_PASSWORD,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  maxUploadBytes: 5 * 1024 * 1024,
}
