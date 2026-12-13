import crypto from 'node:crypto'
import path from 'node:path'

const isProduction = process.env.NODE_ENV === 'production'

const fallbackDevSecret = crypto
  .createHash('sha256')
  .update(`zentaro-dev-session-${process.cwd()}`)
  .digest('hex')

// In production, never silently fall back to the public default development password.
const productionRandomPassword = isProduction && !process.env.ADMIN_PASSWORD
  ? crypto.randomBytes(24).toString('base64url')
  : ''

export const serverConfig = {
  port: Number(process.env.PORT ?? 3001),
  isProduction,
  trustProxy: isProduction || process.env.TRUST_PROXY === 'true',
  forceHttps: isProduction && process.env.FORCE_HTTPS !== 'false',
  publicSiteUrl: (process.env.PUBLIC_SITE_URL ?? '').trim().replace(/\/+$/, ''),
  canonicalDomain: 'https://zentarotechs.com',
  dbPath: path.resolve(process.cwd(), process.env.DB_PATH ?? 'server/data/zentaro.db'),
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? 'server/uploads'),
  sessionSecret:
    process.env.SESSION_SECRET ||
    (isProduction ? crypto.randomBytes(32).toString('hex') : fallbackDevSecret),
  missingProductionSessionSecret: isProduction && !process.env.SESSION_SECRET,
  adminEmail: (process.env.ADMIN_EMAIL ?? 'admin@zentaro.local').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || (isProduction ? productionRandomPassword : 'ZentaroAdmin!2026'),
  usingDefaultAdminPassword: !process.env.ADMIN_PASSWORD,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  maxUploadBytes: 5 * 1024 * 1024,
  cvUploadDir: path.resolve(process.cwd(), process.env.CV_UPLOAD_DIR ?? 'server/uploads/cvs'),
  companyInboxEmail: (process.env.COMPANY_INBOX_EMAIL ?? process.env.CONTACT_INBOX_EMAIL ?? 'arudkumaranv@gmail.com').trim(),
  careersInboxEmail: (process.env.CAREERS_INBOX_EMAIL ?? process.env.COMPANY_INBOX_EMAIL ?? process.env.CONTACT_INBOX_EMAIL ?? 'arudkumaranv@gmail.com').trim(),
  collabInboxEmail: (process.env.COLLAB_INBOX_EMAIL ?? process.env.COMPANY_INBOX_EMAIL ?? process.env.CONTACT_INBOX_EMAIL ?? 'arudkumaranv@gmail.com').trim(),
  emailFromName: (process.env.EMAIL_FROM_NAME ?? 'Zentaro Technologies').trim(),
  emailFromAddress: (process.env.EMAIL_FROM ?? process.env.SMTP_USER ?? 'no-reply@zentarotechs.com').trim(),
  resendApiKey: (process.env.RESEND_API_KEY ?? '').trim(),
  smtpHost: (process.env.SMTP_HOST ?? '').trim(),
  smtpPort: Number(process.env.SMTP_PORT ?? 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: (process.env.SMTP_USER ?? '').trim(),
  smtpPass: (process.env.SMTP_PASS ?? '').trim(),
  mailMode: (process.env.MAIL_MODE ?? 'auto').trim().toLowerCase(),
  googleSiteVerification: (process.env.GOOGLE_SITE_VERIFICATION ?? '').trim(),
  bingSiteVerification: (process.env.BING_SITE_VERIFICATION ?? '').trim(),
  indexNowKey: /^[a-zA-Z0-9-]{8,128}$/.test((process.env.INDEXNOW_KEY ?? '').trim())
    ? (process.env.INDEXNOW_KEY ?? '').trim()
    : '',
}
