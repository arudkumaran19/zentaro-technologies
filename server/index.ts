import fs from 'node:fs'
import path from 'node:path'
import cookieParser from 'cookie-parser'
import express from 'express'
import { serverConfig } from './config.ts'
import './db.ts'
import adminRoutes from './routes/admin.ts'
import authRoutes from './routes/auth.ts'
import publicRoutes from './routes/public.ts'

export function createApp() {
  const app = express()

  app.disable('x-powered-by')
  app.use(cookieParser())
  app.use(express.json({ limit: '1mb' }))

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    next()
  })

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'zentaro-cms' })
  })

  app.use('/api/auth', authRoutes)
  app.use('/api', publicRoutes)
  app.use('/api/admin', adminRoutes)

  app.use(
    '/uploads',
    express.static(serverConfig.uploadDir, {
      fallthrough: false,
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff')
      },
    }),
  )

  const distDir = path.resolve(process.cwd(), 'dist')
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir))
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        next()
        return
      }
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  return app
}

const isDirectEntry = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)
if (isDirectEntry) {
  const app = createApp()
  app.listen(serverConfig.port, () => {
    if (serverConfig.usingDefaultAdminPassword) {
      console.warn(
        `[zentaro-cms] ADMIN_PASSWORD not set; seeded dev admin (${serverConfig.adminEmail}) with default development password.`,
      )
    }
    console.log(`[zentaro-cms] API server listening on http://localhost:${serverConfig.port}`)
  })
}
