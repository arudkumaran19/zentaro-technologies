import fs from 'node:fs'
import path from 'node:path'
import cookieParser from 'cookie-parser'
import express, { type Request } from 'express'
import { serverConfig } from './config.ts'
import { db } from './db.ts'
import { renderMarkdownForRoute } from './markdownRenderer.ts'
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
    title: 'Zentaro Technologies | AI, Software Engineering & Digital Solutions',
    description:
      'Zentaro Technologies combines AI, software engineering, data, cybersecurity and cloud technologies to build practical digital solutions for businesses.',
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
  '/authors': {
    title: 'Authors & Engineering Leadership | Zentaro Technologies',
    description:
      'Verified co-founders and engineering authors contributing technical perspectives and architectural guides at Zentaro Technologies.',
  },
  '/leadership': {
    title: 'Leadership & Founding Team | Zentaro Technologies',
    description:
      'Meet the founder-led executive and engineering leadership team guiding Zentaro Technologies across AI, software engineering, and cybersecurity.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Zentaro Technologies',
    description:
      'How Zentaro Technologies handles project enquiry submissions, strictly necessary storage, optional preferences and analytics, and data subject rights.',
  },
  '/cookie-policy': {
    title: 'Cookie Policy | Zentaro Technologies',
    description:
      'Detailed cookie and browser storage inventory, consent categories, retention periods, and preference management controls for Zentaro Technologies.',
  },
  '/terms-and-conditions': {
    title: 'Website Terms of Use & Conditions | Zentaro Technologies',
    description:
      'Website terms of use, intellectual property notice, working concept disclaimers, enquiry terms, and liability limitations for Zentaro Technologies.',
  },
  '/careers': {
    title: 'Careers & Collaboration | Zentaro Technologies',
    description:
      'Founder-led engineering practice in applied AI, software engineering, cybersecurity, and cloud delivery.',
  },
  '/academy': {
    title: 'Zentaro Academy | Coming Soon · Technology & AI Education',
    description:
      'Zentaro Academy is preparing practical, industry-oriented technology education across AI & ML, software engineering, data, cybersecurity, cloud, design, and business technology.',
  },
  '/contact': {
    title: 'Project Enquiry | Zentaro Technologies',
    description:
      'Tell Zentaro Technologies what you are trying to improve, build, or understand. Share your project context for a focused discovery conversation.',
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
  const host = (req.get('host') || '').toLowerCase()
  if (host === 'zentarotechs.com' || host === 'www.zentarotechs.com') {
    return serverConfig.canonicalDomain
  }
  const proto = req.get('x-forwarded-proto')?.split(',')[0].trim() || req.protocol || 'http'
  if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    return `${proto}://${host}`
  }
  return serverConfig.canonicalDomain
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
  author?: string
  noindex: boolean
  ssrHeading?: string
  ssrSummary?: string
  ssrExtraHtml?: string
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>
}

const BOT_SIGNATURES: Array<{
  name: string
  category: 'search_engine' | 'ai_search' | 'ai_training' | 'social_preview'
  role: 'search_index' | 'ai_discovery' | 'user_fetch' | 'ai_training' | 'social_preview'
  rx: RegExp
}> = [
  { name: 'OAI-SearchBot', category: 'ai_search', role: 'ai_discovery', rx: /OAI-SearchBot/i },
  { name: 'ChatGPT-User', category: 'ai_search', role: 'user_fetch', rx: /ChatGPT-User/i },
  { name: 'GPTBot', category: 'ai_training', role: 'ai_training', rx: /GPTBot/i },
  { name: 'PerplexityBot', category: 'ai_search', role: 'ai_discovery', rx: /PerplexityBot/i },
  { name: 'Perplexity-User', category: 'ai_search', role: 'user_fetch', rx: /Perplexity-User/i },
  { name: 'Claude-SearchBot', category: 'ai_search', role: 'ai_discovery', rx: /Claude-SearchBot/i },
  { name: 'Claude-User', category: 'ai_search', role: 'user_fetch', rx: /Claude-User/i },
  { name: 'ClaudeBot', category: 'ai_training', role: 'ai_training', rx: /ClaudeBot/i },
  { name: 'anthropic-ai', category: 'ai_training', role: 'ai_training', rx: /anthropic-ai/i },
  { name: 'Google-Extended', category: 'ai_training', role: 'ai_training', rx: /Google-Extended/i },
  { name: 'Googlebot', category: 'search_engine', role: 'search_index', rx: /Googlebot|Google-InspectionTool/i },
  { name: 'Bingbot', category: 'search_engine', role: 'search_index', rx: /Bingbot|bingpreview/i },
  { name: 'Applebot', category: 'search_engine', role: 'search_index', rx: /Applebot/i },
  { name: 'DuckAssistBot', category: 'ai_search', role: 'ai_discovery', rx: /DuckAssistBot/i },
  { name: 'DuckDuckBot', category: 'search_engine', role: 'search_index', rx: /DuckDuckBot/i },
  { name: 'CCBot', category: 'ai_training', role: 'ai_training', rx: /CCBot/i },
  { name: 'Bytespider', category: 'ai_training', role: 'ai_training', rx: /Bytespider/i },
  { name: 'PetalBot', category: 'ai_training', role: 'ai_training', rx: /PetalBot/i },
  { name: 'LinkedInBot', category: 'social_preview', role: 'social_preview', rx: /LinkedInBot/i },
  { name: 'Twitterbot', category: 'social_preview', role: 'social_preview', rx: /Twitterbot/i },
  { name: 'Slackbot', category: 'social_preview', role: 'social_preview', rx: /Slackbot/i },
  { name: 'WhatsApp', category: 'social_preview', role: 'social_preview', rx: /WhatsApp/i },
  { name: 'FacebookBot', category: 'social_preview', role: 'social_preview', rx: /facebookexternalhit|Facebot/i },
  { name: 'Instagram', category: 'social_preview', role: 'social_preview', rx: /Instagram/i },
  { name: 'TelegramBot', category: 'social_preview', role: 'social_preview', rx: /TelegramBot/i },
  { name: 'Discordbot', category: 'social_preview', role: 'social_preview', rx: /Discordbot/i },
]

function detectBotVerificationMethod(req: Request): string {
  const edgeHeader = String(req.get('x-zentaro-bot-verification') ?? '').trim()
  if (edgeHeader === 'rfc9421_signed' || edgeHeader === 'verified_ip') {
    return edgeHeader
  }
  const hasRfc9421 =
    Boolean(req.get('signature')) && Boolean(req.get('signature-input')) && Boolean(req.get('signature-agent'))
  if (hasRfc9421) return 'rfc9421_signed'
  return 'ua_claimed'
}

function recordCrawlerHit(req: Request, statusCode = 200, representation: 'html' | 'markdown' | 'feed' = 'html') {
  try {
    const ua = String(req.get('user-agent') ?? '')
    if (!ua) return
    const match = BOT_SIGNATURES.find((b) => b.rx.test(ua))
    if (!match) return
    const cleanPath = String(req.path || '/').slice(0, 180)
    const verificationMethod = detectBotVerificationMethod(req)
    db.prepare(
      `INSERT INTO crawler_activity_logs (bot_name, bot_category, bot_role, representation, verification_method, path, status_code)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(match.name, match.category, match.role, representation, verificationMethod, cleanPath, statusCode)
  } catch {
    // Never interrupt crawler responses
  }
}

function parseAcceptQuality(acceptHeader: string, mimeType: string): number {
  const parts = acceptHeader.toLowerCase().split(',')
  for (const part of parts) {
    const [rawMedia, ...params] = part.trim().split(';')
    if (rawMedia.trim() !== mimeType) continue
    const qParam = params.find((p) => p.trim().startsWith('q='))
    if (!qParam) return 1
    const qVal = Number(qParam.trim().slice(2))
    return Number.isFinite(qVal) ? Math.max(0, Math.min(1, qVal)) : 1
  }
  return -1
}

function wantsMarkdownRepresentation(req: Request): boolean {
  const accept = String(req.get('accept') ?? '')
  if (!accept) return false
  const mdQ = parseAcceptQuality(accept, 'text/markdown')
  if (mdQ <= 0) return false
  const htmlQ = parseAcceptQuality(accept, 'text/html')
  if (htmlQ > mdQ) return false
  return true
}

function buildCoreOrgAndWebSchemas(baseUrl: string, founderRows: Array<{ name: string; slug: string; designation: string; linkedin_url: string }>) {
  const orgId = `${baseUrl}/#organization`
  const webId = `${baseUrl}/#website`
  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': orgId,
    name: 'Zentaro Technologies',
    alternateName: ['Zentaro', 'ZENTARO Technologies'],
    url: `${baseUrl}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${baseUrl}/images/zentaro-mark.webp`,
    },
    description: STATIC_ROUTE_META['/'].description,
    email: 'arudkumaranv@gmail.com',
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'technical consultation',
        email: 'arudkumaranv@gmail.com',
        url: `${baseUrl}/#contact`,
        availableLanguage: ['English', 'Sinhala', 'Tamil'],
      },
    ],
    foundingLocation: { '@type': 'Place', name: 'Sri Lanka' },
    areaServed: 'Worldwide',
    knowsAbout: [
      'Artificial Intelligence',
      'Machine Learning',
      'Deep Learning',
      'Computer Vision',
      'Generative AI',
      'Retrieval-Augmented Generation',
      'AI Agents',
      'Custom Software Engineering',
      'Data Engineering and Analytics',
      'Cybersecurity',
      'Cloud and DevOps',
      'Technical SEO and Digital Growth',
      'Technology Consulting',
    ],
    ...(founderRows.length > 0
      ? {
          sameAs: founderRows.map((f) => f.linkedin_url).filter(Boolean),
          founder: founderRows.map((f) => ({
            '@type': 'Person',
            '@id': `${baseUrl}/leadership/${encodeURIComponent(f.slug)}#person`,
            name: f.name,
            jobTitle: f.designation,
            url: `${baseUrl}/leadership/${encodeURIComponent(f.slug)}`,
            worksFor: { '@id': orgId },
            ...(f.linkedin_url ? { sameAs: [f.linkedin_url] } : {}),
          })),
        }
      : {}),
  }

  const webSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': webId,
    name: 'Zentaro Technologies',
    alternateName: 'Zentaro',
    url: `${baseUrl}/`,
    publisher: { '@id': orgId },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/insights?search={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }

  return { orgId, webId, orgSchema, webSchema }
}

function resolveRouteSeo(req: Request, baseUrl: string): RouteResolution {
  const { locale, basePath, explicitLocale } = stripServerLocalePrefix(req.path)
  const localePrefix = locale === 'en' ? '' : explicitLocale ? `/${locale}` : ''
  const orgId = `${baseUrl}/#organization`
  const webId = `${baseUrl}/#website`

  if (STATIC_ROUTE_META[basePath]) {
    const m = STATIC_ROUTE_META[basePath]
    const canonicalPath = m.noindex
      ? basePath
      : basePath === '/'
        ? locale === 'en'
          ? '/'
          : `/${locale}/`
        : `${localePrefix}${basePath}`
    const canonicalUrl = `${baseUrl}${canonicalPath}`
    const nowIso = new Date().toISOString()

    const authorRows = m.noindex
      ? []
      : (db
          .prepare('SELECT name, slug, designation, expertise, linkedin_url, is_leadership FROM authors ORDER BY id ASC')
          .all() as Array<{ name: string; slug: string; designation: string; expertise: string; linkedin_url: string; is_leadership: number }>)

    const founderRows = authorRows.filter((a) =>
      ['arudkumaran-vengadeswaran', 'ravichandran-harini', 'shehani-lakshika-chandrakumar'].includes(a.slug),
    )

    const publishedSummaryRows =
      basePath === '/' || basePath === '/insights'
        ? (db
            .prepare(
              `SELECT a.title, a.slug, a.excerpt, a.author_name, a.author_role, au.slug as author_slug, c.name as category_name
               FROM articles a
               LEFT JOIN authors au ON au.id = a.author_id
               LEFT JOIN categories c ON c.id = a.category_id
               WHERE a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?)
               ORDER BY a.featured DESC, COALESCE(a.published_at, a.created_at) DESC
               LIMIT 20`,
            )
            .all(nowIso) as Array<{
            title: string
            slug: string
            excerpt: string
            author_name: string
            author_role: string
            author_slug: string | null
            category_name: string | null
          }>)
        : []

    const { orgSchema, webSchema } = buildCoreOrgAndWebSchemas(baseUrl, founderRows)

    const webPageSchema =
      basePath === '/insights'
        ? {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            '@id': `${canonicalUrl}#webpage`,
            url: canonicalUrl,
            name: m.title,
            description: m.description,
            isPartOf: { '@id': webId },
            about: { '@id': orgId },
            ...(publishedSummaryRows.length > 0
              ? {
                  mainEntity: {
                    '@type': 'ItemList',
                    itemListElement: publishedSummaryRows.map((art, idx) => ({
                      '@type': 'ListItem',
                      position: idx + 1,
                      name: art.title,
                      url: `${baseUrl}${localePrefix}/insights/${encodeURIComponent(art.slug)}`,
                    })),
                  },
                }
              : {}),
          }
        : basePath === '/services'
          ? {
              '@context': 'https://schema.org',
              '@type': 'CollectionPage',
              '@id': `${canonicalUrl}#webpage`,
              url: canonicalUrl,
              name: m.title,
              description: m.description,
              isPartOf: { '@id': webId },
              about: { '@id': orgId },
              mainEntity: {
                '@type': 'ItemList',
                itemListElement: SERVICE_META.map((s, idx) => ({
                  '@type': 'ListItem',
                  position: idx + 1,
                  name: s.title.split('|')[0].trim(),
                  url: `${baseUrl}${localePrefix}/services/${s.slug}`,
                })),
              },
            }
          : {
              '@context': 'https://schema.org',
              '@type': 'WebPage',
              '@id': `${canonicalUrl}#webpage`,
              url: canonicalUrl,
              name: m.title,
              description: m.description,
              isPartOf: { '@id': webId },
              about: { '@id': orgId },
            }

    const baseJsonLd: Array<Record<string, unknown>> = m.noindex ? [] : [orgSchema, webSchema, webPageSchema]

    let ssrExtraHtml: string | undefined
    if (basePath === '/') {
      ssrExtraHtml = `<section><h2>Core Capabilities</h2><ul>${SERVICE_META.map(
        (s) =>
          `<li><a href="${escapeHtmlAttr(`${localePrefix}/services/${s.slug}`)}">${escapeHtmlAttr(s.title)}</a>: ${escapeHtmlAttr(s.description)}</li>`,
      ).join('')}</ul><h2>Founding Leadership</h2><ul>${founderRows
        .map(
          (f) =>
            `<li><a href="${escapeHtmlAttr(`${localePrefix}/leadership/${encodeURIComponent(f.slug)}`)}">${escapeHtmlAttr(f.name)}</a> - ${escapeHtmlAttr(f.designation)}</li>`,
        )
        .join('')}</ul><h2>Recent Engineering Insights</h2><ul>${publishedSummaryRows
        .slice(0, 8)
        .map(
          (art) =>
            `<li><a href="${escapeHtmlAttr(`${localePrefix}/insights/${encodeURIComponent(art.slug)}`)}">${escapeHtmlAttr(art.title)}</a> by ${escapeHtmlAttr(art.author_name)}</li>`,
        )
        .join('')}</ul><p><a href="${escapeHtmlAttr(`${localePrefix}/insights`)}">Browse All Zentaro Insights</a> | <a href="${escapeHtmlAttr(`${localePrefix}/leadership`)}">Founding Leadership</a> | <a href="${escapeHtmlAttr(`${localePrefix}/authors`)}">Authors Directory</a></p></section>`
    } else if (basePath === '/insights') {
      ssrExtraHtml = `<section><h2>Published Engineering Guides &amp; Articles</h2><ul>${publishedSummaryRows
        .map(
          (art) =>
            `<li><article><h3><a href="${escapeHtmlAttr(`${localePrefix}/insights/${encodeURIComponent(art.slug)}`)}">${escapeHtmlAttr(art.title)}</a></h3><p>${escapeHtmlAttr(art.excerpt)}</p><p>By ${
              art.author_slug
                ? `<a href="${escapeHtmlAttr(`${localePrefix}/authors/${encodeURIComponent(art.author_slug)}`)}">${escapeHtmlAttr(art.author_name)}</a>`
                : escapeHtmlAttr(art.author_name)
            }${art.category_name ? ` · ${escapeHtmlAttr(art.category_name)}` : ''}</p></article></li>`,
        )
        .join('')}</ul></section>`
    } else if (basePath === '/services') {
      ssrExtraHtml = `<section><h2>Core Engineering Capabilities</h2><ul>${SERVICE_META.map(
        (s) =>
          `<li><a href="${escapeHtmlAttr(`${localePrefix}/services/${s.slug}`)}">${escapeHtmlAttr(s.title.split('|')[0].trim())}</a>: ${escapeHtmlAttr(s.description)}</li>`,
      ).join('')}</ul></section>`
    } else if (basePath === '/authors' || basePath === '/leadership') {
      const isLeadershipDir = basePath === '/leadership'
      const dirAuthors = isLeadershipDir ? founderRows : authorRows
      const list = dirAuthors.length > 0 ? dirAuthors : authorRows
      ssrExtraHtml = `<section><h2>${
        isLeadershipDir ? 'Founding Leadership Team' : 'Verified Contributors &amp; Founding Leadership'
      }</h2><ul>${list
        .map(
          (a) =>
            `<li><a href="${escapeHtmlAttr(`${localePrefix}/${a.is_leadership ? 'leadership' : 'authors'}/${encodeURIComponent(a.slug)}`)}">${escapeHtmlAttr(a.name)}</a> - ${escapeHtmlAttr(a.designation)} (${escapeHtmlAttr(a.expertise)})</li>`,
        )
        .join('')}</ul></section>`
    }

    return {
      status: 200,
      locale,
      basePath,
      title: m.title,
      description: m.description,
      canonicalUrl,
      ogType: 'website',
      ogImage: `${baseUrl}/images/zentaro-og-card.png`,
      noindex: Boolean(m.noindex),
      ssrHeading: m.title.split('|')[0].trim(),
      ssrSummary: m.description,
      ssrExtraHtml,
      jsonLd: baseJsonLd,
    }
  }

  if (basePath.startsWith('/services/')) {
    const slug = basePath.slice('/services/'.length)
    const service = SERVICE_META_MAP.get(slug)
    if (service) {
      const canonicalUrl = `${baseUrl}${localePrefix}/services/${service.slug}`
      return {
        status: 200,
        locale,
        basePath,
        title: service.title,
        description: service.description,
        canonicalUrl,
        ogType: 'website',
        ogImage: `${baseUrl}${service.image}`,
        noindex: false,
        ssrHeading: service.title.split('|')[0].trim(),
        ssrSummary: service.description,
        ssrExtraHtml: `<p>Service division of <a href="${escapeHtmlAttr(`${localePrefix}/`)}">Zentaro Technologies</a>. <a href="${escapeHtmlAttr(`${localePrefix}/insights`)}">Related Engineering Guides</a></p>`,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            '@id': `${canonicalUrl}#service`,
            name: service.title.split('|')[0].trim(),
            serviceType: service.title.split('|')[0].trim(),
            description: service.description,
            url: canonicalUrl,
            areaServed: 'Worldwide',
            provider: { '@type': 'Organization', '@id': orgId, name: 'Zentaro Technologies', url: `${baseUrl}/` },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}${localePrefix}/` },
              { '@type': 'ListItem', position: 2, name: 'Capabilities', item: `${baseUrl}${localePrefix}/services` },
              { '@type': 'ListItem', position: 3, name: service.title.split('|')[0].trim(), item: canonicalUrl },
            ],
          },
        ],
      }
    }
  }

  if (basePath === '/impact') {
    const canonicalUrl = `${baseUrl}${localePrefix}/impact`
    return {
      status: 200,
      locale,
      basePath,
      title: 'Zentaro Impact | Technology for Positive Change',
      description:
        'Discover Zentaro Impact, a planned social-impact initiative focused on digital education, youth empowerment, technology accessibility and community development.',
      canonicalUrl,
      ogType: 'website',
      ogImage: `${baseUrl}/images/impact/impact-hero.webp`,
      noindex: false,
      ssrHeading: 'Technology with Purpose. Progress for Everyone.',
      ssrSummary:
        'Beyond building technology, we envision using innovation, knowledge and collaboration to create opportunities, support communities and contribute to meaningful social progress.',
      ssrExtraHtml:
        '<p>Status: ZENTARO IMPACT IS COMING SOON. Initiatives and community programmes are currently in the planning stage and have not yet commenced.</p>',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Zentaro Impact | Technology for Positive Change',
          description:
            'Discover Zentaro Impact, a planned social-impact initiative focused on digital education, youth empowerment, technology accessibility and community development.',
          url: canonicalUrl,
          isPartOf: { '@type': 'WebSite', '@id': `${baseUrl}/#website`, name: 'Zentaro Technologies' },
          publisher: { '@type': 'Organization', '@id': orgId, name: 'Zentaro Technologies' },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}${localePrefix}/` },
            { '@type': 'ListItem', position: 2, name: 'Zentaro Impact', item: canonicalUrl },
          ],
        },
      ],
    }
  }

  if (basePath.startsWith('/academy/')) {
    const slug = decodeURIComponent(basePath.slice('/academy/'.length))
    const course = db
      .prepare(
        `SELECT c.slug, c.title, c.short_description, cat.name as category_name
         FROM academy_courses c
         JOIN academy_categories cat ON cat.id = c.category_id
         WHERE c.slug = ? AND c.is_visible = 1 AND cat.is_visible = 1 AND c.status = 'coming_soon'
         LIMIT 1`,
      )
      .get(slug) as { slug: string; title: string; short_description: string; category_name: string } | undefined

    if (course) {
      const canonicalUrl = `${baseUrl}${localePrefix}/academy/${encodeURIComponent(course.slug)}`
      return {
        status: 200,
        locale,
        basePath,
        title: `${course.title} (Coming Soon) | Zentaro Academy`,
        description: `${course.short_description} Planned programme at Zentaro Academy.`,
        canonicalUrl,
        ogType: 'website',
        ogImage: `${baseUrl}/images/zentaro-og-card.png`,
        noindex: false,
        ssrHeading: `${course.title} (Coming Soon)`,
        ssrSummary: course.short_description,
        ssrExtraHtml: `<p>Category: ${escapeHtmlAttr(course.category_name)} · Status: Coming Soon · Planned programme under curriculum preparation.</p>`,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: `${course.title} (Coming Soon) | Zentaro Academy`,
            description: course.short_description,
            url: canonicalUrl,
            isPartOf: { '@type': 'WebSite', '@id': `${baseUrl}/#website`, name: 'Zentaro Technologies' },
            publisher: { '@type': 'Organization', '@id': orgId, name: 'Zentaro Technologies' },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}${localePrefix}/` },
              { '@type': 'ListItem', position: 2, name: 'Zentaro Academy', item: `${baseUrl}${localePrefix}/academy` },
              { '@type': 'ListItem', position: 3, name: course.title, item: canonicalUrl },
            ],
          },
        ],
      }
    }
  }

  if (basePath.startsWith('/authors/') || basePath.startsWith('/leadership/')) {
    const isLeadershipPath = basePath.startsWith('/leadership/')
    const slug = decodeURIComponent(
      basePath.slice(isLeadershipPath ? '/leadership/'.length : '/authors/'.length),
    )
    const author = db
      .prepare('SELECT id, name, slug, designation, biography, expertise, avatar_url, linkedin_url, is_leadership FROM authors WHERE slug = ?')
      .get(slug) as
      | {
          id: number
          name: string
          slug: string
          designation: string
          biography: string
          expertise: string
          avatar_url: string
          linkedin_url: string
          is_leadership: number
        }
      | undefined
    if (author) {
      const profileSegment = author.is_leadership ? 'leadership' : 'authors'
      const canonicalUrl = `${baseUrl}${localePrefix}/${profileSegment}/${encodeURIComponent(author.slug)}`
      const nowIso = new Date().toISOString()
      const authorArticles = db
        .prepare(
          `SELECT title, slug, excerpt
           FROM articles
           WHERE (author_id = ? OR LOWER(author_name) = LOWER(?))
             AND (status = 'published' OR (status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?))
           ORDER BY COALESCE(published_at, created_at) DESC`,
        )
        .all(author.id, author.name, nowIso) as Array<{ title: string; slug: string; excerpt: string }>

      const knowsAbout = author.expertise
        ? author.expertise
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : []

      return {
        status: 200,
        locale,
        basePath,
        title: `${author.name}${author.designation ? ` - ${author.designation}` : ''} | Zentaro Technologies`,
        description: author.biography || `${author.name} contributor profile at Zentaro Technologies.`,
        canonicalUrl,
        ogType: 'website',
        ogImage: author.avatar_url ? `${baseUrl}${author.avatar_url}` : `${baseUrl}/images/zentaro-mark.webp`,
        author: author.name,
        noindex: false,
        ssrHeading: author.name,
        ssrSummary: author.biography || author.designation,
        ssrExtraHtml: `<section><p>${escapeHtmlAttr(author.designation)}</p>${
          authorArticles.length > 0
            ? `<h2>Published Insights by ${escapeHtmlAttr(author.name)}</h2><ul>${authorArticles
                .map(
                  (a) =>
                    `<li><a href="${escapeHtmlAttr(`${localePrefix}/insights/${encodeURIComponent(a.slug)}`)}">${escapeHtmlAttr(a.title)}</a> - ${escapeHtmlAttr(a.excerpt)}</li>`,
                )
                .join('')}</ul>`
            : ''
        }</section>`,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          '@id': `${canonicalUrl}#webpage`,
          url: canonicalUrl,
          inLanguage: locale,
          isPartOf: { '@id': webId },
          mainEntity: {
            '@type': 'Person',
            '@id': `${baseUrl}/${profileSegment}/${encodeURIComponent(author.slug)}#person`,
            name: author.name,
            jobTitle: author.designation,
            description: author.biography,
            image: author.avatar_url ? `${baseUrl}${author.avatar_url}` : `${baseUrl}/images/zentaro-mark.webp`,
            url: canonicalUrl,
            ...(knowsAbout.length > 0 ? { knowsAbout } : {}),
            ...(author.linkedin_url ? { sameAs: [author.linkedin_url] } : {}),
            worksFor: { '@id': orgId },
          },
        },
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
          ? `SELECT a.title, a.excerpt, a.content_html, a.author_name, a.author_role, a.published_at, a.updated_at, a.seo_title, a.seo_description, a.canonical_url, a.focus_keyword, a.secondary_keywords, a.og_title, a.og_description, a.featured_image_url, a.word_count, c.name as category_name, au.slug as author_slug, au.linkedin_url as author_linkedin
             FROM articles a
             LEFT JOIN categories c ON c.id = a.category_id
             LEFT JOIN authors au ON au.id = a.author_id
             WHERE a.slug = ?`
          : `SELECT a.title, a.excerpt, a.content_html, a.author_name, a.author_role, a.published_at, a.updated_at, a.seo_title, a.seo_description, a.canonical_url, a.focus_keyword, a.secondary_keywords, a.og_title, a.og_description, a.featured_image_url, a.word_count, c.name as category_name, au.slug as author_slug, au.linkedin_url as author_linkedin
             FROM articles a
             LEFT JOIN categories c ON c.id = a.category_id
             LEFT JOIN authors au ON au.id = a.author_id
             WHERE a.slug = ? AND (a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?))`,
      )
      .get(...(adminUser ? [slug] : [slug, nowIso])) as
      | {
          title: string
          excerpt: string
          content_html: string
          author_name: string
          author_role: string
          published_at: string | null
          updated_at: string | null
          seo_title: string
          seo_description: string
          canonical_url: string
          focus_keyword: string
          secondary_keywords: string
          og_title: string
          og_description: string
          featured_image_url: string
          word_count: number
          category_name: string | null
          author_slug: string | null
          author_linkedin: string | null
        }
      | undefined

    if (article) {
      const img = article.featured_image_url
        ? article.featured_image_url.startsWith('http')
          ? article.featured_image_url
          : `${baseUrl}${article.featured_image_url}`
        : `${baseUrl}/images/capabilities/ai-systems.webp`
      const canonicalUrl = article.canonical_url || `${baseUrl}${localePrefix}/insights/${encodeURIComponent(slug)}`
      const cleanParagraphs = article.content_html
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 3200)
      const kwList = Array.from(
        new Set(
          [article.focus_keyword, ...(article.secondary_keywords ? article.secondary_keywords.split(',') : [])]
            .map((k) => k.trim())
            .filter(Boolean),
        ),
      )
      const resolvedAuthorSlug =
        article.author_slug ||
        article.author_name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
      const leaderRow = db
        .prepare('SELECT is_leadership FROM authors WHERE slug = ? LIMIT 1')
        .get(resolvedAuthorSlug) as { is_leadership: number } | undefined
      const isLeaderAuthor = Boolean(leaderRow?.is_leadership) ||
        ['arudkumaran-vengadeswaran', 'ravichandran-harini', 'shehani-lakshika-chandrakumar'].includes(resolvedAuthorSlug)
      const authorSegment = isLeaderAuthor ? 'leadership' : 'authors'
      const authorUrl = `${baseUrl}${localePrefix}/${authorSegment}/${encodeURIComponent(resolvedAuthorSlug)}`
      return {
        status: 200,
        locale,
        basePath,
        title: `${article.seo_title || article.title} | Zentaro Insights`,
        description: article.seo_description || article.excerpt,
        canonicalUrl,
        ogType: 'article',
        ogImage: img,
        author: article.author_name,
        noindex: Boolean(adminUser && preview),
        ssrHeading: article.title,
        ssrSummary: article.excerpt,
        ssrExtraHtml: `<p>By <a href="${escapeHtmlAttr(authorUrl)}">${escapeHtmlAttr(article.author_name)}</a> (${escapeHtmlAttr(article.author_role)})</p><p>${escapeHtmlAttr(cleanParagraphs)}</p>`,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'TechArticle',
          '@id': `${canonicalUrl}#article`,
          headline: article.seo_title || article.title,
          description: article.seo_description || article.excerpt,
          inLanguage: locale,
          isAccessibleForFree: true,
          mainEntityOfPage: canonicalUrl,
          isPartOf: { '@id': webId },
          image: [img],
          ...(article.category_name ? { articleSection: article.category_name } : {}),
          ...(article.word_count > 0
            ? {
                wordCount: article.word_count,
                timeRequired: `PT${Math.max(1, Math.round(article.word_count / 200))}M`,
              }
            : {}),
          ...(kwList.length > 0
            ? {
                keywords: kwList.join(', '),
                about: kwList.slice(0, 4).map((name) => ({ '@type': 'Thing', name })),
              }
            : {}),
          speakable: {
            '@type': 'SpeakableSpecification',
            cssSelector: ['h1', '.article-lead', 'blockquote'],
          },
          ...(article.published_at ? { datePublished: article.published_at } : {}),
          ...(article.updated_at ? { dateModified: article.updated_at } : {}),
          author: {
            '@type': 'Person',
            '@id': `${baseUrl}/${authorSegment}/${encodeURIComponent(resolvedAuthorSlug)}#person`,
            name: article.author_name,
            ...(article.author_role ? { jobTitle: article.author_role } : {}),
            url: `${baseUrl}/${authorSegment}/${encodeURIComponent(resolvedAuthorSlug)}`,
            worksFor: { '@id': orgId },
            ...(article.author_linkedin ? { sameAs: [article.author_linkedin] } : {}),
          },
          publisher: { '@type': 'Organization', '@id': orgId, name: 'Zentaro Technologies' },
        },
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
    ssrHeading: 'Page Not Found',
    ssrSummary: 'The requested page could not be found on Zentaro Technologies.',
  }
}

function injectHtmlSeo(template: string, seo: RouteResolution, baseUrl: string): string {
  const safeTitle = escapeHtmlAttr(seo.title)
  const safeDesc = escapeHtmlAttr(seo.description)
  const safeUrl = escapeHtmlAttr(seo.canonicalUrl)
  const safeImg = escapeHtmlAttr(seo.ogImage)
  const robots = seo.noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'

  const imgLower = seo.ogImage.toLowerCase()
  const imgMime = imgLower.endsWith('.png')
    ? 'image/png'
    : imgLower.endsWith('.webp')
      ? 'image/webp'
      : 'image/jpeg'
  const isDefaultOgCard = imgLower.endsWith('/zentaro-og-card.png')

  let html = template
    .replace(/<html\s+lang="[^"]*"/i, `<html lang="${escapeHtmlAttr(seo.locale)}"`)
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(/<meta\s+name="description"[\s\S]*?\/>/i, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/>/i, `<meta name="robots" content="${robots}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i, `<meta property="og:title" content="${safeTitle}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/>/i, `<meta property="og:type" content="${seo.ogType}" />`)
    .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/i, `<meta property="og:image" content="${safeImg}" />`)
    .replace(/<meta\s+property="og:image:secure_url"\s+content="[^"]*"\s*\/>/i, `<meta property="og:image:secure_url" content="${safeImg}" />`)
    .replace(/<meta\s+property="og:image:type"\s+content="[^"]*"\s*\/>/i, `<meta property="og:image:type" content="${imgMime}" />`)
    .replace(/<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/>/i, `<meta property="og:image:alt" content="${safeTitle}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:title" content="${safeTitle}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:description" content="${safeDesc}" />`)
    .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:image" content="${safeImg}" />`)
    .replace(/<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/>/i, `<meta name="twitter:image:alt" content="${safeTitle}" />`)

  if (!isDefaultOgCard) {
    html = html
      .replace(/<meta\s+property="og:image:width"\s+content="[^"]*"\s*\/>\s*/i, '')
      .replace(/<meta\s+property="og:image:height"\s+content="[^"]*"\s*\/>\s*/i, '')
  }

  if (seo.author) {
    html = html.replace(/<\/head>/i, `  <meta name="author" content="${escapeHtmlAttr(seo.author)}" />\n  </head>`)
  }
  if (serverConfig.googleSiteVerification) {
    html = html.replace(
      /<\/head>/i,
      `  <meta name="google-site-verification" content="${escapeHtmlAttr(serverConfig.googleSiteVerification)}" />\n  </head>`,
    )
  }
  if (serverConfig.bingSiteVerification) {
    html = html.replace(
      /<\/head>/i,
      `  <meta name="msvalidate.01" content="${escapeHtmlAttr(serverConfig.bingSiteVerification)}" />\n  </head>`,
    )
  }

  if (/<link\s+rel="canonical"[^>]*>/i.test(html)) {
    html = html.replace(/<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${safeUrl}" />`)
  } else {
    html = html.replace(/<\/head>/i, `  <link rel="canonical" href="${safeUrl}" />\n  </head>`)
  }

  if (/<meta\s+property="og:url"[^>]*>/i.test(html)) {
    html = html.replace(/<meta\s+property="og:url"[^>]*>/i, `<meta property="og:url" content="${safeUrl}" />`)
  } else {
    html = html.replace(/<\/head>/i, `  <meta property="og:url" content="${safeUrl}" />\n  </head>`)
  }

  if (!seo.noindex) {
    const suffix = seo.basePath === '/' ? '/' : seo.basePath
    const altLinks = [
      ...LOCALE_PREFIXES.map((loc) => {
        const href = loc === 'en' ? `${baseUrl}${suffix}` : `${baseUrl}/${loc}${suffix}`
        return `  <link rel="alternate" hreflang="${loc}" href="${escapeHtmlAttr(href)}" data-zentaro-hreflang="1" />`
      }),
      `  <link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(`${baseUrl}${suffix}`)}" data-zentaro-hreflang="1" />`,
    ].join('\n')
    html = html.replace(/<\/head>/i, `${altLinks}\n  </head>`)

    if (seo.jsonLd) {
      const ldTag = `  <script type="application/ld+json" data-zentaro-ldjson="1">${JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c')}</script>\n`
      html = html.replace(/<\/head>/i, `${ldTag}  </head>`)
    }
  }

  // Provide clean semantic HTML inside #root so non-JS search and AI crawlers parse heading/summary immediately
  if (seo.ssrHeading && /<div id="root"><\/div>/i.test(html)) {
    const snapshot = `<main data-ssr-snapshot="1" style="font-family:system-ui,sans-serif;max-width:860px;margin:40px auto;padding:0 20px;color:#f8f9fa"><h1>${escapeHtmlAttr(
      seo.ssrHeading,
    )}</h1><p>${safeDesc}</p>${seo.ssrExtraHtml || ''}</main>`
    html = html.replace(/<div id="root"><\/div>/i, `<div id="root">${snapshot}</div>`)
  }

  return html
}

export function createApp() {
  const app = express()

  if (serverConfig.trustProxy) {
    app.set('trust proxy', 1)
  }

  app.disable('x-powered-by')

  // Production HTTPS + canonical apex domain enforcement (301 www. -> zentarotechs.com and http -> https)
  app.use((req, res, next) => {
    const rawHost = (req.get('host') || '').trim()
    const hostLower = rawHost.toLowerCase()
    const isLocalLoopback = hostLower.startsWith('localhost') || hostLower.startsWith('127.0.0.1')
    if (!isLocalLoopback && hostLower === 'www.zentarotechs.com') {
      res.redirect(301, `${serverConfig.canonicalDomain}${req.originalUrl}`)
      return
    }
    if (serverConfig.forceHttps) {
      const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0].trim()
      const isSecure = req.secure || forwardedProto === 'https'
      if (!isSecure && !isLocalLoopback && rawHost) {
        res.redirect(301, `https://${rawHost}${req.originalUrl}`)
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

  // Defense-in-depth CSRF check on browser state-changing authenticated API calls
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/auth') || req.path.startsWith('/api/admin')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private')
      res.setHeader('Pragma', 'no-cache')
    }
    const isMutating = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE'
    const isProtectedPath = req.path.startsWith('/api/admin') || req.path === '/api/auth/logout'
    if (isMutating && isProtectedPath) {
      const origin = req.get('origin')
      if (origin) {
        try {
          const parsed = new URL(origin)
          const reqHost = (req.get('host') || '').toLowerCase()
          const allowedOrigins = new Set<string>([
            serverConfig.canonicalDomain.toLowerCase(),
            ...(serverConfig.publicSiteUrl ? [serverConfig.publicSiteUrl.toLowerCase()] : []),
            ...(serverConfig.corsOrigin ? [serverConfig.corsOrigin.toLowerCase()] : []),
          ])
          const isSameHost = reqHost !== '' && parsed.host.toLowerCase() === reqHost
          const isAllowedConfig = allowedOrigins.has(parsed.origin.toLowerCase())
          const isLocalDev =
            !serverConfig.isProduction &&
            (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
          if (!isSameHost && !isAllowedConfig && !isLocalDev) {
            res.status(403).json({ error: 'Cross-origin mutation rejected' })
            return
          }
        } catch {
          res.status(403).json({ error: 'Invalid origin header' })
          return
        }
      }
    }
    next()
  })

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'zentaro-cms' })
  })

  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req)
    recordCrawlerHit(req, 200, 'feed')
    res.type('text/plain; charset=utf-8').send(
      [
        '# Zentaro Technologies - Search & AI Crawler Governance Policy',
        '# Search indexing and real-time answer retrieval crawlers allowed on public pages.',
        '# Model-training scrapers (GPTBot, Google-Extended, ClaudeBot, CCBot, Bytespider, PetalBot) restricted.',
        'User-agent: Googlebot',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        'User-agent: Bingbot',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        'User-agent: Applebot',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        'User-agent: OAI-SearchBot',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        'User-agent: ChatGPT-User',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        'User-agent: PerplexityBot',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        'User-agent: Perplexity-User',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        'User-agent: Claude-SearchBot',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        'User-agent: Claude-User',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        'User-agent: GPTBot',
        'Disallow: /',
        '',
        'User-agent: Google-Extended',
        'Disallow: /',
        '',
        'User-agent: ClaudeBot',
        'Disallow: /',
        '',
        'User-agent: CCBot',
        'Disallow: /',
        '',
        'User-agent: Bytespider',
        'Disallow: /',
        '',
        'User-agent: PetalBot',
        'Disallow: /',
        '',
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        '',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n'),
    )
  })

  app.get('/llms.txt', (req, res) => {
    const baseUrl = getBaseUrl(req)
    recordCrawlerHit(req, 200, 'markdown')
    const nowIso = new Date().toISOString()
    const authors = db.prepare('SELECT name, slug, designation, is_leadership FROM authors ORDER BY id ASC').all() as Array<{
      name: string
      slug: string
      designation: string
      is_leadership: number
    }>
    const articles = db
      .prepare(
        `SELECT title, slug, excerpt FROM articles
         WHERE status = 'published' OR (status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?)
         ORDER BY COALESCE(published_at, created_at) DESC`,
      )
      .all(nowIso) as Array<{ title: string; slug: string; excerpt: string }>

    const content = [
      '# Zentaro Technologies',
      '',
      `> Official discovery summary for AI search and answer engines. Official website: ${baseUrl}`,
      '> Positioning: Integrated technology and digital engineering partner connecting strategy, engineering, intelligence, and digital execution.',
      '> Delivery: Global Digital Engineering, serving organisations worldwide.',
      '',
      '## Core Engineering Capabilities',
      ...SERVICE_META.map((s) => `- [${s.title.split('|')[0].trim()}](${baseUrl}/services/${s.slug}): ${s.description}`),
      '',
      '## Verified Leadership & Author Profiles',
      ...authors.map(
        (a) =>
          `- [${a.name}](${baseUrl}/${a.is_leadership ? 'leadership' : 'authors'}/${encodeURIComponent(a.slug)})${a.designation ? ` - ${a.designation}` : ''}`,
      ),
      '',
      '## Insights & Engineering Guides',
      `- [Insights Hub](${baseUrl}/insights)`,
      ...articles.map((a) => `- [${a.title}](${baseUrl}/insights/${a.slug}): ${a.excerpt}`),
      '',
      '## Key URLs & Governance',
      `- [Home](${baseUrl}/)`,
      `- [Leadership Team](${baseUrl}/leadership)`,
      `- [Authors Directory](${baseUrl}/authors)`,
      `- [Careers & Partnerships](${baseUrl}/careers)`,
      `- [Project Enquiry & Contact](${baseUrl}/contact)`,
      `- [Zentaro Academy (Coming Soon)](${baseUrl}/academy)`,
      `- [Zentaro Impact (Coming Soon)](${baseUrl}/impact)`,
      `- [Privacy Policy](${baseUrl}/privacy-policy)`,
      `- [Cookie Policy](${baseUrl}/cookie-policy)`,
      `- [Website Terms of Use](${baseUrl}/terms-and-conditions)`,
      `- [XML Sitemap](${baseUrl}/sitemap.xml)`,
    ].join('\n')

    res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=300')
    res.send(content)
  })

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = getBaseUrl(req)
    recordCrawlerHit(req, 200, 'feed')
    const nowIso = new Date().toISOString()

    const authorRows = db.prepare('SELECT slug, updated_at, is_leadership FROM authors ORDER BY id ASC').all() as Array<{
      slug: string
      updated_at: string
      is_leadership: number
    }>

    const staticUrls: Array<{ loc: string; basePath: string; changefreq: string; priority: string; lastmod?: string }> = [
      { loc: `${baseUrl}/`, basePath: '/', changefreq: 'weekly', priority: '1.0' },
      ...LOCALE_PREFIXES.filter((loc) => loc !== 'en').map((loc) => ({
        loc: `${baseUrl}/${loc}/`,
        basePath: '/',
        changefreq: 'weekly',
        priority: '0.9',
      })),
      { loc: `${baseUrl}/insights`, basePath: '/insights', changefreq: 'weekly', priority: '0.9' },
      { loc: `${baseUrl}/leadership`, basePath: '/leadership', changefreq: 'monthly', priority: '0.85' },
      { loc: `${baseUrl}/authors`, basePath: '/authors', changefreq: 'monthly', priority: '0.8' },
      ...authorRows.map((a) => {
        const segment = a.is_leadership ? 'leadership' : 'authors'
        const bp = `/${segment}/${encodeURIComponent(a.slug)}`
        return {
          loc: `${baseUrl}${bp}`,
          basePath: bp,
          changefreq: 'monthly',
          priority: a.is_leadership ? '0.85' : '0.7',
          lastmod: a.updated_at ? new Date(a.updated_at).toISOString().split('T')[0] : undefined,
        }
      }),
      ...SERVICE_META.map((s) => ({
        loc: `${baseUrl}/services/${s.slug}`,
        basePath: `/services/${s.slug}`,
        changefreq: 'monthly',
        priority: '0.9',
      })),
      { loc: `${baseUrl}/careers`, basePath: '/careers', changefreq: 'monthly', priority: '0.6' },
      { loc: `${baseUrl}/contact`, basePath: '/contact', changefreq: 'monthly', priority: '0.7' },
      { loc: `${baseUrl}/academy`, basePath: '/academy', changefreq: 'weekly', priority: '0.8' },
      { loc: `${baseUrl}/impact`, basePath: '/impact', changefreq: 'monthly', priority: '0.75' },
      { loc: `${baseUrl}/privacy-policy`, basePath: '/privacy-policy', changefreq: 'yearly', priority: '0.4' },
      { loc: `${baseUrl}/cookie-policy`, basePath: '/cookie-policy', changefreq: 'yearly', priority: '0.4' },
      { loc: `${baseUrl}/terms-and-conditions`, basePath: '/terms-and-conditions', changefreq: 'yearly', priority: '0.4' },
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

    const articleUrls = publishedArticles.map((a) => {
      const bp = `/insights/${encodeURIComponent(a.slug)}`
      return {
        loc: `${baseUrl}${bp}`,
        basePath: bp,
        changefreq: 'monthly',
        priority: '0.7',
        lastmod: new Date(a.lastmod).toISOString().split('T')[0],
      }
    })

    const buildHreflangXml = (bp: string) => {
      const suffix = bp === '/' ? '/' : bp
      const links = [
        ...LOCALE_PREFIXES.map((loc) => {
          const href = loc === 'en' ? `${baseUrl}${suffix}` : `${baseUrl}/${loc}${suffix}`
          return `    <xhtml:link rel="alternate" hreflang="${loc}" href="${escapeXml(href)}" />`
        }),
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${baseUrl}${suffix}`)}" />`,
      ]
      return links.join('\n')
    }

    const xmlRows = [...staticUrls, ...articleUrls]
      .map(
        (u) =>
          `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n${u.lastmod ? `    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n` : ''}    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n${buildHreflangXml(u.basePath)}\n  </url>`,
      )
      .join('\n')

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${xmlRows}\n</urlset>\n`
    res.setHeader('Content-Type', 'application/xml; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=300')
    res.send(xml)
  })

  if (serverConfig.indexNowKey) {
    app.get(`/${serverConfig.indexNowKey}.txt`, (_req, res) => {
      res.type('text/plain; charset=utf-8').send(serverConfig.indexNowKey)
    })
  }

  app.get('/api/ai-markdown', (req, res) => {
    const rawPath = String(req.query.path ?? '/').split('?')[0].trim() || '/'
    const { basePath, explicitLocale, locale } = stripServerLocalePrefix(rawPath)
    if (basePath.startsWith('/admin') || basePath.startsWith('/api') || basePath.startsWith('/uploads')) {
      res.status(403).type('text/plain; charset=utf-8').send('Forbidden')
      return
    }
    const baseUrl = getBaseUrl(req)
    const localePrefix = locale === 'en' ? '' : explicitLocale ? `/${locale}` : ''
    const preview = req.query.preview === '1' || req.query.preview === 'true'
    const sessionUser = preview ? resolveSessionUser(req) : null
    const allowPreview = Boolean(sessionUser && isPrivilegedCmsRole(sessionUser.role))
    const mdResult = renderMarkdownForRoute(basePath, baseUrl, localePrefix, { allowPreview })
    recordCrawlerHit(req, mdResult.status, 'markdown')
    res.setHeader('Vary', 'Accept')
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
    res.setHeader('x-markdown-tokens', String(mdResult.tokenEstimate))
    res.setHeader('Link', `<${mdResult.canonicalUrl}>; rel="canonical"`)
    if (allowPreview || mdResult.status === 404) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow')
      res.setHeader('Cache-Control', 'private, no-store')
    } else {
      res.setHeader('Cache-Control', 'public, max-age=300')
    }
    res.status(mdResult.status).send(mdResult.markdown)
  })

  app.use('/api/auth', authRoutes)
  app.use('/api', publicRoutes)
  app.use('/api/admin', adminRoutes)

  // Permanent 301 redirects from legacy policy URLs & leadership /authors/:slug to canonical /leadership/:slug
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next()
      return
    }
    const leadershipMatch = req.path.match(/^\/(?:(en|si|ta|ja|zh|ko|es|no|it|de|nl|hi)\/)?authors\/([^/]+)\/?$/)
    if (leadershipMatch) {
      const localePrefix = leadershipMatch[1] ? `/${leadershipMatch[1]}` : ''
      const slug = decodeURIComponent(leadershipMatch[2])
      const leaderRow = db
        .prepare('SELECT slug FROM authors WHERE slug = ? AND is_leadership = 1 LIMIT 1')
        .get(slug) as { slug: string } | undefined
      if (leaderRow) {
        const qsIndex = req.originalUrl.indexOf('?')
        const querySuffix = qsIndex >= 0 ? req.originalUrl.slice(qsIndex) : ''
        res.redirect(301, `${localePrefix}/leadership/${encodeURIComponent(leaderRow.slug)}${querySuffix}`)
        return
      }
    }
    const match = req.path.match(/^\/(?:(en|si|ta|ja|zh|ko|es|no|it|de|nl|hi)\/)?(privacy|cookies|terms)\/?$/)
    if (!match) {
      next()
      return
    }
    const localePrefix = match[1] ? `/${match[1]}` : ''
    const targetSlug =
      match[2] === 'privacy'
        ? '/privacy-policy'
        : match[2] === 'cookies'
          ? '/cookie-policy'
          : '/terms-and-conditions'
    const qsIndex = req.originalUrl.indexOf('?')
    const querySuffix = qsIndex >= 0 ? req.originalUrl.slice(qsIndex) : ''
    res.redirect(301, `${localePrefix}${targetSlug}${querySuffix}`)
  })

  // HTTP Accept: text/markdown content negotiation on public canonical routes
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next()
      return
    }
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/uploads') ||
      req.path.startsWith('/assets') ||
      /\.(js|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|webmanifest|json|xml|txt)$/i.test(req.path)
    ) {
      next()
      return
    }
    const { basePath, explicitLocale, locale } = stripServerLocalePrefix(req.path)
    if (basePath === '/admin' || basePath.startsWith('/admin/')) {
      next()
      return
    }
    if (!wantsMarkdownRepresentation(req)) {
      next()
      return
    }
    const baseUrl = getBaseUrl(req)
    const localePrefix = locale === 'en' ? '' : explicitLocale ? `/${locale}` : ''
    const preview = req.query.preview === '1' || req.query.preview === 'true'
    const sessionUser = preview ? resolveSessionUser(req) : null
    const allowPreview = Boolean(sessionUser && isPrivilegedCmsRole(sessionUser.role))
    const mdResult = renderMarkdownForRoute(basePath, baseUrl, localePrefix, { allowPreview })
    recordCrawlerHit(req, mdResult.status, 'markdown')
    res.setHeader('Vary', 'Accept')
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
    res.setHeader('x-markdown-tokens', String(mdResult.tokenEstimate))
    res.setHeader('Link', `<${mdResult.canonicalUrl}>; rel="canonical"`)
    if (allowPreview || mdResult.status === 404) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow')
      res.setHeader('Cache-Control', 'private, no-store')
    } else {
      res.setHeader('Cache-Control', 'public, max-age=300')
    }
    res.status(mdResult.status).send(mdResult.markdown)
  })

  app.use('/uploads', (req, res, next) => {
    const cleanReqPath = req.path.toLowerCase()
    if (cleanReqPath === '/cvs' || cleanReqPath.startsWith('/cvs/')) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }
    const resolvedTarget = path.resolve(serverConfig.uploadDir, `.${req.path}`)
    const cvRoot = path.resolve(serverConfig.cvUploadDir)
    if (resolvedTarget === cvRoot || resolvedTarget.startsWith(`${cvRoot}${path.sep}`)) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }
    next()
  })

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
      recordCrawlerHit(req, seo.status, 'html')
      res.setHeader('Vary', 'Accept')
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
