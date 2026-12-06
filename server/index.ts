import fs from 'node:fs'
import path from 'node:path'
import cookieParser from 'cookie-parser'
import express, { type Request } from 'express'
import { serverConfig } from './config.ts'
import { db } from './db.ts'
import { isPrivilegedCmsRole, resolveSessionUser } from './middleware.ts'
import adminRoutes from './routes/admin.ts'
import authRoutes from './routes/auth.ts'
import publicRoutes from './routes/public.ts'

interface ServiceMetaEntry {
  slug: string
  title: string
  description: string
  image: string
}

const SERVICE_META: ServiceMetaEntry[] = [
  {
    slug: 'ai-systems',
    title: 'AI & ML Intelligent Systems | Zentaro Technologies',
    description:
      'Custom machine learning and deep learning models, computer vision, Generative AI, business-specific AI assistants, agents, predictive analytics, and MLOps workflows.',
    image: '/images/capabilities/ai-systems.webp',
  },
  {
    slug: 'software-engineering',
    title: 'Software Engineering | Zentaro Technologies',
    description:
      'Custom web, mobile, and backend application engineering with clean API contracts, testing, and maintainable modular architecture.',
    image: '/images/capabilities/software-engineering.webp',
  },
  {
    slug: 'data-analytics',
    title: 'Data & Analytics | Zentaro Technologies',
    description:
      'Data preparation, modelling, business intelligence reporting, and decision-support analytics built for operational clarity.',
    image: '/images/capabilities/data-analytics.webp',
  },
  {
    slug: 'cybersecurity',
    title: 'Cybersecurity | Zentaro Technologies',
    description:
      'Security-minded application and API architecture, identity and access foundations, and pre-production risk reviews.',
    image: '/images/capabilities/cybersecurity.webp',
  },
  {
    slug: 'cloud-devops',
    title: 'Cloud & DevOps | Zentaro Technologies',
    description:
      'Cloud-ready infrastructure design, containerisation, automated CI/CD release workflows, and operational observability.',
    image: '/images/capabilities/cloud-devops.webp',
  },
  {
    slug: 'digital-growth',
    title: 'Digital Growth | Zentaro Technologies',
    description:
      'Search visibility, technical SEO foundations, digital channel structure, and conversion-focused user journeys.',
    image: '/images/capabilities/digital-growth.webp',
  },
  {
    slug: 'design-consulting',
    title: 'Design & Consulting | Zentaro Technologies',
    description:
      'Product discovery, UX/UI architecture, requirements clarity, and pragmatic technology transformation roadmaps.',
    image: '/images/capabilities/design-consulting.webp',
  },
]

const SERVICE_META_MAP = new Map(SERVICE_META.map((s) => [s.slug, s]))

const STATIC_ROUTE_META: Record<string, { title: string; description: string; noindex?: boolean }> = {
  '/': {
    title: 'Zentaro Technologies | Engineering Intelligence',
    description:
      'Zentaro Technologies designs and engineers dependable digital products across AI & ML, software engineering, data analytics, cybersecurity, cloud delivery, and digital experience.',
  },
  '/services': {
    title: 'Enterprise Engineering Capabilities | Zentaro Technologies',
    description:
      'Explore Zentaro Technologies engineering divisions across AI & ML, software, data, cybersecurity, cloud, digital growth, and consulting.',
  },
  '/insights': {
    title: 'Insights & Engineering Perspectives | Zentaro Technologies',
    description:
      'Grounded essays and technical guides from Zentaro Technologies on AI & ML, software architecture, cybersecurity, and operational data systems.',
  },
  '/privacy': {
    title: 'Privacy Policy | Zentaro Technologies',
    description:
      'How Zentaro Technologies handles project enquiry submissions, strictly necessary storage, optional preferences and analytics, and data subject rights.',
  },
  '/cookies': {
    title: 'Cookie Policy | Zentaro Technologies',
    description:
      'Detailed cookie and browser storage inventory, consent categories, retention periods, and preference management controls for Zentaro Technologies.',
  },
  '/terms': {
    title: 'Terms & Conditions | Zentaro Technologies',
    description:
      'Website terms of use, intellectual property notice, working concept disclaimers, enquiry terms, and liability limitations for Zentaro Technologies.',
  },
  '/careers': {
    title: 'Careers & Collaboration | Zentaro Technologies',
    description:
      'Founder-led engineering practice in applied AI, software engineering, cybersecurity, and cloud delivery.',
  },
  '/admin': {
    title: 'Editorial CMS Studio | Zentaro Technologies',
    description: 'Authorised content management studio.',
    noindex: true,
  },
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function escapeHtmlAttr(val: string): string {
  return val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function getBaseUrl(req: Request): string {
  if (serverConfig.publicSiteUrl) return serverConfig.publicSiteUrl
  const proto = req.get('x-forwarded-proto')?.split(',')[0].trim() || req.protocol || 'http'
  const host = req.get('host') || `localhost:${serverConfig.port}`
  if (!host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    return `${proto}://${host}`
  }
  return `${proto}://${host}`
}

const LOCALE_PREFIXES = ['en', 'si', 'ta', 'ja', 'zh', 'ko', 'es', 'no', 'it', 'de', 'nl', 'hi'] as const
type ServerLocale = (typeof LOCALE_PREFIXES)[number]
const LOCALE_SET = new Set<string>(LOCALE_PREFIXES)

function stripServerLocalePrefix(rawPath: string): { locale: ServerLocale; basePath: string; explicitLocale: boolean } {
  const clean = rawPath === '/' ? '/' : rawPath.replace(/\/+$/, '') || '/'
  const match = clean.match(/^\/([a-z]{2})(\/.*|$)/i)
  if (match && LOCALE_SET.has(match[1].toLowerCase())) {
    const locale = match[1].toLowerCase() as ServerLocale
    const rest = match[2] ? (match[2].startsWith('/') ? match[2] : `/${match[2]}`) : '/'
    return { locale, basePath: rest === '' ? '/' : rest, explicitLocale: true }
  }
  return { locale: 'en', basePath: clean, explicitLocale: false }
}

interface RouteResolution {
  status: number
  locale: ServerLocale
  basePath: string
  title: string
  description: string
  canonicalUrl: string
  ogType: 'website' | 'article'
  ogImage: string
  noindex: boolean
}

function resolveRouteSeo(req: Request, baseUrl: string): RouteResolution {
  const { locale, basePath } = stripServerLocalePrefix(req.path)

  if (STATIC_ROUTE_META[basePath]) {
    const m = STATIC_ROUTE_META[basePath]
    const canonicalPath = m.noindex ? basePath : basePath === '/' ? `/${locale}/` : `/${locale}${basePath}`
    return {
      status: 200,
      locale,
      basePath,
      title: m.title,
      description: m.description,
      canonicalUrl: `${baseUrl}${canonicalPath}`,
      ogType: 'website',
      ogImage: `${baseUrl}/images/capabilities/ai-systems.webp`,
      noindex: Boolean(m.noindex),
    }
  }

  if (basePath.startsWith('/services/')) {
    const slug = basePath.slice('/services/'.length)
    const service = SERVICE_META_MAP.get(slug)
    if (service) {
      return {
        status: 200,
        locale,
        basePath,
        title: service.title,
        description: service.description,
        canonicalUrl: `${baseUrl}/${locale}/services/${service.slug}`,
        ogType: 'website',
        ogImage: `${baseUrl}${service.image}`,
        noindex: false,
      }
    }
  }

  if (basePath.startsWith('/insights/')) {
    const slug = decodeURIComponent(basePath.slice('/insights/'.length))
    const preview = req.query.preview === '1' || req.query.preview === 'true'
    const sessionUser = preview ? resolveSessionUser(req) : null
    const adminUser = sessionUser && isPrivilegedCmsRole(sessionUser.role) ? sessionUser : null
    const nowIso = new Date().toISOString()

    const article = db
      .prepare(
        adminUser
          ? `SELECT title, excerpt, seo_title, seo_description, canonical_url, featured_image_url FROM articles WHERE slug = ?`
          : `SELECT title, excerpt, seo_title, seo_description, canonical_url, featured_image_url
             FROM articles
             WHERE slug = ? AND (status = 'published' OR (status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?))`,
      )
      .get(...(adminUser ? [slug] : [slug, nowIso])) as
      | {
          title: string
          excerpt: string
          seo_title: string
          seo_description: string
          canonical_url: string
          featured_image_url: string
        }
      | undefined

    if (article) {
      const img = article.featured_image_url
        ? article.featured_image_url.startsWith('http')
          ? article.featured_image_url
          : `${baseUrl}${article.featured_image_url}`
        : `${baseUrl}/images/capabilities/ai-systems.webp`
      return {
        status: 200,
        locale,
        basePath,
        title: `${article.seo_title || article.title} | Zentaro Insights`,
        description: article.seo_description || article.excerpt,
        canonicalUrl: article.canonical_url || `${baseUrl}/${locale}/insights/${encodeURIComponent(slug)}`,
        ogType: 'article',
        ogImage: img,
        noindex: Boolean(adminUser && preview),
      }
    }
  }

  return {
    status: 404,
    locale,
    basePath,
    title: 'Page Not Found (404) | Zentaro Technologies',
    description: 'The requested page could not be found on Zentaro Technologies.',
    canonicalUrl: `${baseUrl}${req.path}`,
    ogType: 'website',
    ogImage: `${baseUrl}/images/capabilities/ai-systems.webp`,
    noindex: true,
  }
}

function injectHtmlSeo(template: string, seo: RouteResolution, baseUrl: string): string {
  const safeTitle = escapeHtmlAttr(seo.title)
  const safeDesc = escapeHtmlAttr(seo.description)
  const safeUrl = escapeHtmlAttr(seo.canonicalUrl)
  const safeImg = escapeHtmlAttr(seo.ogImage)
  const robots = seo.noindex ? 'noindex, nofollow' : 'index, follow'

  let html = template
    .replace(/<html\s+lang="[^"]*"/i, `<html lang="${escapeHtmlAttr(seo.locale)}"`)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(/<meta\s+name="description"[\s\S]*?\/>/i, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/>/i, `<meta name="robots" content="${robots}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i, `<meta property="og:title" content="${safeTitle}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/>/i, `<meta property="og:type" content="${seo.ogType}" />`)
    .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/i, `<meta property="og:image" content="${safeImg}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:title" content="${safeTitle}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:description" content="${safeDesc}" />`)
    .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:image" content="${safeImg}" />`)

  if (!/<link\s+rel="canonical"/i.test(html)) {
    html = html.replace(/<\/head>/i, `  <link rel="canonical" href="${safeUrl}" />\n  </head>`)
  }
  if (!seo.noindex) {
    const suffix = seo.basePath === '/' ? '/' : seo.basePath
    const altLinks = [
      ...LOCALE_PREFIXES.map(
        (loc) => `  <link rel="alternate" hreflang="${loc}" href="${escapeHtmlAttr(`${baseUrl}/${loc}${suffix}`)}" data-zentaro-hreflang="1" />`,
      ),
      `  <link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(`${baseUrl}/en${suffix}`)}" data-zentaro-hreflang="1" />`,
    ].join('\n')
    html = html.replace(/<\/head>/i, `${altLinks}\n  </head>`)
  }
  return html
}

export function createApp() {
  const app = express()

  if (serverConfig.trustProxy) {
    app.set('trust proxy', 1)
  }

  app.disable('x-powered-by')

  // Production HTTPS enforcement behind TLS reverse proxy
  app.use((req, res, next) => {
    if (serverConfig.forceHttps) {
      const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0].trim()
      const isSecure = req.secure || forwardedProto === 'https'
      const host = req.get('host') || ''
      const isLocalLoopback = host.startsWith('localhost') || host.startsWith('127.0.0.1')
      if (!isSecure && !isLocalLoopback && host) {
        res.redirect(301, `https://${host}${req.originalUrl}`)
        return
      }
    }
    next()
  })

  app.use((req, res, next) => {
    const isHttps = serverConfig.forceHttps || req.secure || req.get('x-forwarded-proto') === 'https'
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
    if (isHttps) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    }
    const cspDirectives = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://plausible.io https://www.googletagmanager.com https://www.clarity.ms https://*.clarity.ms",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://plausible.io https://www.google-analytics.com https://*.clarity.ms https://c.clarity.ms https:",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
      ...(serverConfig.forceHttps ? ['upgrade-insecure-requests'] : []),
    ]
    res.setHeader('Content-Security-Policy', cspDirectives.join('; '))
    next()
  })

  app.use(cookieParser())
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'zentaro-cms' })
  })

  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req)
    res.type('text/plain; charset=utf-8').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n'),
    )
  })

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = getBaseUrl(req)
    const nowIso = new Date().toISOString()

    const staticUrls: Array<{ loc: string; changefreq: string; priority: string; lastmod?: string }> = [
      { loc: `${baseUrl}/`, changefreq: 'weekly', priority: '1.0' },
      ...(['en', 'si', 'ta'] as const).map((loc) => ({
        loc: `${baseUrl}/${loc}/`,
        changefreq: 'weekly',
        priority: loc === 'en' ? '1.0' : '0.9',
      })),
      { loc: `${baseUrl}/insights`, changefreq: 'weekly', priority: '0.9' },
      ...SERVICE_META.map((s) => ({
        loc: `${baseUrl}/services/${s.slug}`,
        changefreq: 'monthly',
        priority: '0.8',
      })),
      { loc: `${baseUrl}/careers`, changefreq: 'monthly', priority: '0.6' },
      { loc: `${baseUrl}/privacy`, changefreq: 'yearly', priority: '0.4' },
      { loc: `${baseUrl}/cookies`, changefreq: 'yearly', priority: '0.4' },
      { loc: `${baseUrl}/terms`, changefreq: 'yearly', priority: '0.4' },
    ]

    const publishedArticles = db
      .prepare(
        `SELECT slug, COALESCE(updated_at, published_at, created_at) as lastmod
         FROM articles
         WHERE status = 'published'
            OR (status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?)
         ORDER BY COALESCE(published_at, created_at) DESC`,
      )
      .all(nowIso) as Array<{ slug: string; lastmod: string }>

    const articleUrls = publishedArticles.map((a) => ({
      loc: `${baseUrl}/insights/${encodeURIComponent(a.slug)}`,
      changefreq: 'monthly',
      priority: '0.7',
      lastmod: new Date(a.lastmod).toISOString().split('T')[0],
    }))

    const xmlRows = [...staticUrls, ...articleUrls]
      .map(
        (u) =>
          `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n${u.lastmod ? `    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n` : ''}    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
      )
      .join('\n')

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlRows}\n</urlset>\n`
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=300')
    res.send(xml)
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
    const indexPath = path.join(distDir, 'index.html')
    const rawHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf-8') : ''

    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      }),
    )

    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
      }),
    )

    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        next()
        return
      }
      // Return genuine 404 for missing static asset requests
      if (/\.(js|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|webmanifest|json|xml|txt)$/i.test(req.path)) {
        res.status(404).type('text/plain').send('Not Found')
        return
      }
      const baseUrl = getBaseUrl(req)
      const seo = resolveRouteSeo(req, baseUrl)
      if (seo.noindex) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow')
      }
      res.setHeader('Cache-Control', 'no-cache')
      if (rawHtml) {
        res.status(seo.status).type('text/html; charset=utf-8').send(injectHtmlSeo(rawHtml, seo, baseUrl))
      } else {
        res.status(seo.status).sendFile(indexPath)
      }
    })
  }

  return app
}

const isDirectEntry = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)
if (isDirectEntry) {
  const app = createApp()
  app.listen(serverConfig.port, () => {
    if (serverConfig.missingProductionSessionSecret) {
      console.warn(
        '[zentaro-cms] WARNING: SESSION_SECRET not set in production; using ephemeral session key (sessions will reset on restart).',
      )
    }
    if (serverConfig.usingDefaultAdminPassword) {
      if (serverConfig.isProduction) {
        console.warn(
          '[zentaro-cms] WARNING: ADMIN_PASSWORD not set in production; generated an ephemeral non-default admin credential. Configure ADMIN_PASSWORD via environment secrets.',
        )
      } else {
        console.warn(
          `[zentaro-cms] ADMIN_PASSWORD not set; seeded dev admin (${serverConfig.adminEmail}) with local development password.`,
        )
      }
    }
    console.log(`[zentaro-cms] API server listening on http://localhost:${serverConfig.port}`)
  })
}
