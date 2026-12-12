import crypto from 'node:crypto'
import type { Request } from 'express'
import { serverConfig } from './config.ts'
import { db, getAnalyticsSettings } from './db.ts'

export const CAPABILITY_CATALOG = [
  { slug: 'ai-systems', name: 'AI & ML Intelligent Systems' },
  { slug: 'software-engineering', name: 'Software Engineering' },
  { slug: 'data-analytics', name: 'Data & Analytics' },
  { slug: 'cybersecurity', name: 'Cybersecurity' },
  { slug: 'cloud-devops', name: 'Cloud & DevOps' },
  { slug: 'digital-growth', name: 'Digital Growth' },
  { slug: 'design-consulting', name: 'Design & Consulting' },
] as const

const TIMEZONE_APPROX_GEO: Record<string, { country: string; region: string; city: string }> = {
  'Asia/Colombo': { country: 'LK', region: 'Western', city: 'Colombo' },
  'Asia/Singapore': { country: 'SG', region: 'Singapore', city: 'Singapore' },
  'Asia/Tokyo': { country: 'JP', region: 'Tokyo', city: 'Tokyo' },
  'Asia/Seoul': { country: 'KR', region: 'Seoul', city: 'Seoul' },
  'Asia/Shanghai': { country: 'CN', region: 'Shanghai', city: 'Shanghai' },
  'Asia/Hong_Kong': { country: 'HK', region: 'Hong Kong', city: 'Hong Kong' },
  'Asia/Kolkata': { country: 'IN', region: 'India', city: '' },
  'Asia/Calcutta': { country: 'IN', region: 'India', city: '' },
  'Asia/Dubai': { country: 'AE', region: 'Dubai', city: 'Dubai' },
  'Europe/London': { country: 'GB', region: 'England', city: 'London' },
  'Europe/Berlin': { country: 'DE', region: 'Germany', city: '' },
  'Europe/Amsterdam': { country: 'NL', region: 'North Holland', city: 'Amsterdam' },
  'Europe/Rome': { country: 'IT', region: 'Italy', city: '' },
  'Europe/Madrid': { country: 'ES', region: 'Madrid', city: 'Madrid' },
  'Europe/Oslo': { country: 'NO', region: 'Oslo', city: 'Oslo' },
  'Europe/Paris': { country: 'FR', region: 'Ile-de-France', city: 'Paris' },
  'Europe/Zurich': { country: 'CH', region: 'Zurich', city: 'Zurich' },
  'America/New_York': { country: 'US', region: 'East Coast', city: '' },
  'America/Chicago': { country: 'US', region: 'Central', city: '' },
  'America/Los_Angeles': { country: 'US', region: 'West Coast', city: '' },
  'America/Toronto': { country: 'CA', region: 'Ontario', city: 'Toronto' },
  'Australia/Sydney': { country: 'AU', region: 'NSW', city: 'Sydney' },
  'Australia/Melbourne': { country: 'AU', region: 'VIC', city: 'Melbourne' },
}

export function sanitizeText(input: unknown, maxLen = 160): string {
  return String(input ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

export function normalizePagePath(raw: string): string {
  const withoutQuery = String(raw || '/').split('?')[0].split('#')[0].trim()
  if (!withoutQuery || withoutQuery === '') return '/'
  return withoutQuery.startsWith('/') ? withoutQuery.slice(0, 180) : `/${withoutQuery.slice(0, 179)}`
}

export function stripLocalePrefix(pathname: string): string {
  const m = pathname.match(/^\/(?:en|si|ta|ja|zh|ko|es|no|it|de|nl|hi)(\/.*)?$/)
  if (!m) return pathname || '/'
  return m[1] || '/'
}

export function detectCapabilitySlugFromPath(pathname: string, explicitSlug?: string): string {
  const explicit = sanitizeText(explicitSlug, 60)
  if (explicit && CAPABILITY_CATALOG.some((c) => c.slug === explicit)) return explicit
  const base = stripLocalePrefix(pathname)
  const m = base.match(/^\/services\/([a-z0-9-]+)$/i)
  if (m && CAPABILITY_CATALOG.some((c) => c.slug === m[1])) return m[1]
  return ''
}

export function detectArticleSlugFromPath(pathname: string, explicitSlug?: string): string {
  const explicit = sanitizeText(explicitSlug, 120)
  if (explicit) return explicit
  const base = stripLocalePrefix(pathname)
  const m = base.match(/^\/insights\/([a-z0-9-]+)$/i)
  return m ? m[1] : ''
}

export function hashVisitorIp(req: Request): string {
  const cfIp = serverConfig.trustProxy ? req.get('cf-connecting-ip')?.trim() : ''
  const ip = String(cfIp || req.ip || req.socket?.remoteAddress || 'unknown')
  return crypto.createHmac('sha256', serverConfig.sessionSecret).update(ip).digest('hex').slice(0, 16)
}

export function parseUserAgent(uaRaw: string, screenWidth?: number) {
  const ua = uaRaw || ''
  let deviceType: 'mobile' | 'tablet' | 'desktop' = 'desktop'
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) {
    deviceType = 'tablet'
  } else if (/Mobile|iPhone|iPod|Android.*Mobile|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    deviceType = 'mobile'
  } else if (typeof screenWidth === 'number' && screenWidth > 0 && screenWidth < 640) {
    deviceType = 'mobile'
  } else if (typeof screenWidth === 'number' && screenWidth >= 640 && screenWidth <= 1024 && /Touch|Mobile|Tablet/i.test(ua)) {
    deviceType = 'tablet'
  }

  let browser = 'Other'
  let browserVersion = ''
  const browserPatterns: Array<[string, RegExp]> = [
    ['Edge', /Edg(?:e|A|iOS)?\/(\d+[\d.]*)/],
    ['Opera', /(?:OPR|Opera)\/(\d+[\d.]*)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+[\d.]*)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+[\d.]*)/],
    ['Safari', /Version\/(\d+[\d.]*).*Safari/],
  ]
  for (const [name, rx] of browserPatterns) {
    const m = ua.match(rx)
    if (m) {
      browser = name
      browserVersion = m[1].split('.')[0]
      break
    }
  }
  if (browser === 'Other' && /Safari\//i.test(ua) && !/Chrome|Chromium/i.test(ua)) {
    browser = 'Safari'
  }

  let os = 'Other'
  let osVersion = ''
  if (/Windows NT 10\.0/i.test(ua)) {
    os = 'Windows'
    osVersion = '10/11'
  } else if (/Windows NT/i.test(ua)) {
    os = 'Windows'
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    os = 'iOS'
    const m = ua.match(/OS (\d+[_.\d]*)/i)
    if (m) osVersion = m[1].replace(/_/g, '.').split('.')[0]
  } else if (/Android/i.test(ua)) {
    os = 'Android'
    const m = ua.match(/Android (\d+[\d.]*)/i)
    if (m) osVersion = m[1].split('.')[0]
  } else if (/Mac OS X/i.test(ua)) {
    os = 'macOS'
    const m = ua.match(/Mac OS X (\d+[_.\d]*)/i)
    if (m) osVersion = m[1].replace(/_/g, '.').split('.')[0]
  } else if (/Linux/i.test(ua)) {
    os = 'Linux'
  }

  return { deviceType, browser, browserVersion, os, osVersion }
}

export function resolveCoarseGeo(req: Request, timezone: string) {
  const headerCountry = sanitizeText(
    req.get('cf-ipcountry') ||
      req.get('x-vercel-ip-country') ||
      req.get('cloudfront-viewer-country') ||
      req.get('x-country-code') ||
      '',
    8,
  ).toUpperCase()
  const headerRegion = sanitizeText(
    req.get('x-vercel-ip-country-region') ||
      req.get('cloudfront-viewer-country-region') ||
      req.get('x-region') ||
      '',
    80,
  )
  const rawCity =
    req.get('x-vercel-ip-city') || req.get('cloudfront-viewer-city') || req.get('x-city') || ''
  let headerCity = ''
  try {
    headerCity = sanitizeText(decodeURIComponent(rawCity), 80)
  } catch {
    headerCity = sanitizeText(rawCity, 80)
  }

  if (headerCountry && headerCountry !== 'XX' && headerCountry !== 'T1') {
    return {
      countryCode: headerCountry,
      region: headerRegion,
      city: headerCity,
      geoSource: 'proxy_header' as const,
    }
  }

  const tzInfo = TIMEZONE_APPROX_GEO[sanitizeText(timezone, 80)]
  if (tzInfo) {
    return {
      countryCode: tzInfo.country,
      region: tzInfo.region,
      city: tzInfo.city,
      geoSource: 'timezone_approx' as const,
    }
  }

  const ip = String(req.ip || req.socket?.remoteAddress || '')
  if (ip === '127.0.0.1' || ip === '::1' || ip.startsWith('::ffff:127.')) {
    return { countryCode: 'LOCAL', region: '', city: '', geoSource: 'local_dev' as const }
  }

  return { countryCode: 'UNK', region: '', city: '', geoSource: 'unknown' as const }
}

export function resolveChannel(referrerDomain: string, utmSource: string, utmMedium: string): string {
  const med = utmMedium.toLowerCase()
  const src = utmSource.toLowerCase()
  const ref = referrerDomain.toLowerCase()
  if (
    /(chatgpt\.com|chat\.openai\.com|perplexity\.ai|labs\.perplexity\.ai|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|claude\.ai|you\.com|phind\.com)/.test(
      ref,
    ) ||
    /(chatgpt|openai|perplexity|gemini|copilot|claude|ai_search)/.test(src)
  ) {
    return 'ai_search'
  }
  if (med || src) {
    if (/(cpc|ppc|paid|adwords|meta_ads|linkedin_ads)/.test(med) || /(cpc|paid)/.test(src)) return 'paid'
    if (/(email|newsletter)/.test(med) || /(newsletter)/.test(src)) return 'email'
    if (/(social)/.test(med)) return 'social'
    return 'campaign'
  }
  if (!ref) return 'direct'
  if (/(google\.|bing\.|duckduckgo\.|yahoo\.|ecosia\.|search\.|yandex\.|baidu\.)/.test(ref)) {
    return 'organic_search'
  }
  if (/(linkedin\.|facebook\.|instagram\.|t\.co$|twitter\.|x\.com|reddit\.|youtube\.)/.test(ref)) {
    return 'social'
  }
  return 'referral'
}

export interface AnalyticsFilters {
  range?: string
  path?: string
  capability?: string
  device?: string
  country?: string
  channel?: string
}

export function buildAnalyticsWorkspaceData(filters: AnalyticsFilters = {}) {
  const range = ['today', '7d', '30d', '90d', 'all'].includes(String(filters.range))
    ? String(filters.range)
    : '30d'
  const pathFilter = filters.path && filters.path !== 'all' ? sanitizeText(filters.path, 180) : ''
  const capabilityFilter =
    filters.capability && filters.capability !== 'all' ? sanitizeText(filters.capability, 60) : ''
  const deviceFilter =
    filters.device && ['desktop', 'tablet', 'mobile'].includes(filters.device) ? filters.device : ''
  const countryFilter =
    filters.country && filters.country !== 'all' ? sanitizeText(filters.country, 16).toUpperCase() : ''
  const channelFilter =
    filters.channel && filters.channel !== 'all' ? sanitizeText(filters.channel, 40).toLowerCase() : ''

  const dateCondSql = (col: string) => {
    if (range === 'today') return `${col} >= date('now')`
    if (range === '7d') return `${col} >= datetime('now', '-7 days')`
    if (range === '30d') return `${col} >= datetime('now', '-30 days')`
    if (range === '90d') return `${col} >= datetime('now', '-90 days')`
    return '1=1'
  }

  // Build session WHERE clause
  const sConds: string[] = [dateCondSql('s.started_at')]
  const sParams: Array<string | number> = []
  if (deviceFilter) {
    sConds.push('s.device_type = ?')
    sParams.push(deviceFilter)
  }
  if (countryFilter) {
    sConds.push('s.country_code = ?')
    sParams.push(countryFilter)
  }
  if (channelFilter) {
    sConds.push('s.channel = ?')
    sParams.push(channelFilter)
  }
  if (pathFilter) {
    sConds.push(
      `(s.entry_path = ? OR s.exit_path = ? OR EXISTS (SELECT 1 FROM analytics_events ep WHERE ep.session_id = s.session_id AND ep.path = ?))`,
    )
    sParams.push(pathFilter, pathFilter, pathFilter)
  }
  if (capabilityFilter) {
    sConds.push(
      `EXISTS (SELECT 1 FROM analytics_events ec WHERE ec.session_id = s.session_id AND ec.capability_slug = ?)`,
    )
    sParams.push(capabilityFilter)
  }
  const sWhere = sConds.join(' AND ')

  // Build event WHERE clause (respecting session dimension filters via EXISTS/JOIN when set)
  const eConds: string[] = [dateCondSql('e.created_at')]
  const eParams: Array<string | number> = []
  if (pathFilter) {
    eConds.push('e.path = ?')
    eParams.push(pathFilter)
  }
  if (capabilityFilter) {
    eConds.push('e.capability_slug = ?')
    eParams.push(capabilityFilter)
  }
  if (deviceFilter || countryFilter || channelFilter) {
    const subConds: string[] = ['s.session_id = e.session_id']
    if (deviceFilter) {
      subConds.push('s.device_type = ?')
      eParams.push(deviceFilter)
    }
    if (countryFilter) {
      subConds.push('s.country_code = ?')
      eParams.push(countryFilter)
    }
    if (channelFilter) {
      subConds.push('s.channel = ?')
      eParams.push(channelFilter)
    }
    eConds.push(`EXISTS (SELECT 1 FROM analytics_sessions s WHERE ${subConds.join(' AND ')})`)
  }
  const eWhere = eConds.join(' AND ')

  // A. Overview KPIs
  const totalEvents = (db.prepare('SELECT COUNT(*) as c FROM analytics_events').get() as { c: number }).c
  const last30DaysEvents = (
    db
      .prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE created_at >= datetime('now', '-30 days')`)
      .get() as { c: number }
  ).c
  const filteredEventsCount = (
    db.prepare(`SELECT COUNT(*) as c FROM analytics_events e WHERE ${eWhere}`).get(...eParams) as { c: number }
  ).c
  const enquiryCount = (db.prepare('SELECT COUNT(*) as c FROM enquiries').get() as { c: number }).c

  const sessionAgg = db
    .prepare(
      `SELECT
         COUNT(*) as totalSessions,
         COUNT(DISTINCT s.visitor_id) as uniqueVisitors,
         SUM(CASE WHEN s.is_returning = 1 THEN 1 ELSE 0 END) as returningSessions,
         SUM(CASE WHEN s.is_returning = 0 THEN 1 ELSE 0 END) as newSessions,
         SUM(CASE WHEN s.engaged_ms >= 10000 OR s.page_count >= 2 OR s.converted = 1 THEN 1 ELSE 0 END) as engagedSessions,
         COALESCE(AVG(s.engaged_ms), 0) as avgEngagedMs,
         COALESCE(AVG(s.max_scroll_pct), 0) as avgScrollPct,
         SUM(CASE WHEN s.converted = 1 THEN 1 ELSE 0 END) as convertedSessions,
         SUM(CASE WHEN s.abandoned_enquiry = 1 AND s.converted = 0 THEN 1 ELSE 0 END) as abandonedSessions
       FROM analytics_sessions s
       WHERE ${sWhere}`,
    )
    .get(...sParams) as {
    totalSessions: number
    uniqueVisitors: number
    returningSessions: number
    newSessions: number
    engagedSessions: number
    avgEngagedMs: number
    avgScrollPct: number
    convertedSessions: number
    abandonedSessions: number
  }

  const liveActive5m = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT visitor_id) as c FROM analytics_sessions WHERE last_seen_at >= datetime('now', '-5 minutes')`,
      )
      .get() as { c: number }
  ).c

  const todayStats = db
    .prepare(
      `SELECT COUNT(*) as sessionsToday, COUNT(DISTINCT visitor_id) as visitorsToday
       FROM analytics_sessions WHERE started_at >= date('now')`,
    )
    .get() as { sessionsToday: number; visitorsToday: number }

  const totalSessions = Number(sessionAgg.totalSessions || 0)
  const uniqueVisitors = Number(sessionAgg.uniqueVisitors || 0)
  const engagementRate = totalSessions > 0 ? Math.round((Number(sessionAgg.engagedSessions || 0) / totalSessions) * 1000) / 10 : 0
  const conversionRate = totalSessions > 0 ? Math.round((Number(sessionAgg.convertedSessions || 0) / totalSessions) * 1000) / 10 : 0

  const trendsDaily = db
    .prepare(
      `SELECT
         date(s.started_at) as day,
         COUNT(*) as sessions,
         COUNT(DISTINCT s.visitor_id) as visitors,
         SUM(CASE WHEN s.converted = 1 THEN 1 ELSE 0 END) as conversions
       FROM analytics_sessions s
       WHERE ${sWhere}
       GROUP BY date(s.started_at)
       ORDER BY day ASC
       LIMIT 90`,
    )
    .all(...sParams) as Array<{ day: string; sessions: number; visitors: number; conversions: number }>

  const byEvent = db
    .prepare(
      `SELECT e.event, COUNT(*) as count
       FROM analytics_events e
       WHERE ${eWhere}
       GROUP BY e.event
       ORDER BY count DESC`,
    )
    .all(...eParams) as Array<{ event: string; count: number }>

  const topPaths = db
    .prepare(
      `SELECT
         e.path,
         COUNT(*) as count,
         COUNT(DISTINCT e.session_id) as sessions,
         ROUND(AVG(NULLIF(e.duration_ms, 0)) / 1000.0, 1) as avgSeconds
       FROM analytics_events e
       WHERE e.event IN ('page_view', 'page_leave') AND ${eWhere}
       GROUP BY e.path
       ORDER BY count DESC
       LIMIT 15`,
    )
    .all(...eParams) as Array<{ path: string; count: number; sessions: number; avgSeconds: number | null }>

  const pageViewsOnly = db
    .prepare(
      `SELECT
         e.path,
         COUNT(*) as count,
         COUNT(DISTINCT e.session_id) as uniqueSessions
       FROM analytics_events e
       WHERE e.event = 'page_view' AND ${eWhere}
       GROUP BY e.path
       ORDER BY count DESC
       LIMIT 15`,
    )
    .all(...eParams) as Array<{ path: string; count: number; uniqueSessions: number }>

  const entryPages = db
    .prepare(
      `SELECT s.entry_path as path, COUNT(*) as count
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY s.entry_path ORDER BY count DESC LIMIT 10`,
    )
    .all(...sParams) as Array<{ path: string; count: number }>

  const exitPages = db
    .prepare(
      `SELECT s.exit_path as path, COUNT(*) as count
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY s.exit_path ORDER BY count DESC LIMIT 10`,
    )
    .all(...sParams) as Array<{ path: string; count: number }>

  // B. Visitor Intelligence
  const countries = db
    .prepare(
      `SELECT s.country_code as country, s.region, s.city, s.geo_source as geoSource, COUNT(*) as sessions, COUNT(DISTINCT s.visitor_id) as visitors
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY s.country_code, s.region, s.city, s.geo_source
       ORDER BY sessions DESC LIMIT 25`,
    )
    .all(...sParams) as Array<{
    country: string
    region: string
    city: string
    geoSource: string
    sessions: number
    visitors: number
  }>

  const devices = db
    .prepare(
      `SELECT s.device_type as label, COUNT(*) as count, ROUND(AVG(s.engaged_ms) / 1000.0, 1) as avgSeconds,
              SUM(CASE WHEN s.converted = 1 THEN 1 ELSE 0 END) as conversions
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY s.device_type ORDER BY count DESC`,
    )
    .all(...sParams) as Array<{ label: string; count: number; avgSeconds: number | null; conversions: number }>

  const browsers = db
    .prepare(
      `SELECT COALESCE(NULLIF(s.browser || CASE WHEN s.browser_version != '' THEN ' ' || s.browser_version ELSE '' END, ''), 'Unknown') as label,
              COUNT(*) as count
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY label ORDER BY count DESC LIMIT 12`,
    )
    .all(...sParams) as Array<{ label: string; count: number }>

  const operatingSystems = db
    .prepare(
      `SELECT COALESCE(NULLIF(s.os || CASE WHEN s.os_version != '' THEN ' ' || s.os_version ELSE '' END, ''), 'Unknown') as label,
              COUNT(*) as count
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY label ORDER BY count DESC LIMIT 12`,
    )
    .all(...sParams) as Array<{ label: string; count: number }>

  const screens = db
    .prepare(
      `SELECT COALESCE(NULLIF(s.screen_res, ''), 'Unknown') as label, COUNT(*) as count
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY label ORDER BY count DESC LIMIT 10`,
    )
    .all(...sParams) as Array<{ label: string; count: number }>

  const languages = db
    .prepare(
      `SELECT COALESCE(NULLIF(s.language, ''), 'Unknown') as label, COUNT(*) as count
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY label ORDER BY count DESC LIMIT 10`,
    )
    .all(...sParams) as Array<{ label: string; count: number }>

  const networks = db
    .prepare(
      `SELECT COALESCE(NULLIF(s.connection_type, ''), 'Undisclosed') as label, COUNT(*) as count
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY label ORDER BY count DESC LIMIT 8`,
    )
    .all(...sParams) as Array<{ label: string; count: number }>

  const channels = db
    .prepare(
      `SELECT s.channel as label, COUNT(*) as sessions, COUNT(DISTINCT s.visitor_id) as visitors,
              SUM(CASE WHEN s.converted = 1 THEN 1 ELSE 0 END) as conversions
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY s.channel ORDER BY sessions DESC`,
    )
    .all(...sParams) as Array<{ label: string; sessions: number; visitors: number; conversions: number }>

  const referrers = db
    .prepare(
      `SELECT COALESCE(NULLIF(s.referrer_domain, ''), 'Direct / None') as domain, COUNT(*) as sessions
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY domain ORDER BY sessions DESC LIMIT 12`,
    )
    .all(...sParams) as Array<{ domain: string; sessions: number }>

  const campaigns = db
    .prepare(
      `SELECT s.utm_source as source, s.utm_medium as medium, s.utm_campaign as campaign, COUNT(*) as sessions,
              SUM(CASE WHEN s.converted = 1 THEN 1 ELSE 0 END) as conversions
       FROM analytics_sessions s
       WHERE ${sWhere} AND (s.utm_source != '' OR s.utm_campaign != '')
       GROUP BY s.utm_source, s.utm_medium, s.utm_campaign
       ORDER BY sessions DESC LIMIT 12`,
    )
    .all(...sParams) as Array<{ source: string; medium: string; campaign: string; sessions: number; conversions: number }>

  // C. Behaviour Analytics
  const scrollDepthDistribution = db
    .prepare(
      `SELECT
         CASE
           WHEN s.max_scroll_pct >= 90 THEN '90-100%'
           WHEN s.max_scroll_pct >= 75 THEN '75-89%'
           WHEN s.max_scroll_pct >= 50 THEN '50-74%'
           WHEN s.max_scroll_pct >= 25 THEN '25-49%'
           ELSE '0-24%'
         END as bucket,
         COUNT(*) as count
       FROM analytics_sessions s WHERE ${sWhere}
       GROUP BY bucket`,
    )
    .all(...sParams) as Array<{ bucket: string; count: number }>

  const topSections = db
    .prepare(
      `SELECT COALESCE(NULLIF(e.section, ''), e.label) as section,
              COUNT(*) as views,
              ROUND(COALESCE(SUM(e.duration_ms), 0) / 1000.0, 1) as totalSeconds,
              ROUND(COALESCE(AVG(NULLIF(e.duration_ms, 0)), 0) / 1000.0, 1) as avgSeconds
       FROM analytics_events e
       WHERE e.event IN ('section_view', 'section_engage') AND COALESCE(NULLIF(e.section, ''), e.label) != '' AND ${eWhere}
       GROUP BY section
       ORDER BY totalSeconds DESC, views DESC
       LIMIT 15`,
    )
    .all(...eParams) as Array<{ section: string; views: number; totalSeconds: number; avgSeconds: number }>

  const clickedElements = db
    .prepare(
      `SELECT COALESCE(NULLIF(e.target_text, ''), NULLIF(e.label, ''), e.target_selector, 'element') as element,
              e.path,
              COUNT(*) as clicks,
              SUM(e.is_dead_click) as deadClicks,
              SUM(e.is_rage_click) as rageClicks
       FROM analytics_events e
       WHERE e.event IN ('ui_click', 'cta_click', 'dead_click', 'rage_click') AND ${eWhere}
       GROUP BY element, e.path
       ORDER BY clicks DESC
       LIMIT 20`,
    )
    .all(...eParams) as Array<{ element: string; path: string; clicks: number; deadClicks: number; rageClicks: number }>

  const frictionElements = db
    .prepare(
      `SELECT COALESCE(NULLIF(e.target_text, ''), e.target_selector, e.label, 'unknown') as element,
              e.path,
              SUM(e.is_dead_click) as deadClicks,
              SUM(e.is_rage_click) as rageClicks
       FROM analytics_events e
       WHERE (e.is_dead_click = 1 OR e.is_rage_click = 1 OR e.event IN ('dead_click', 'rage_click')) AND ${eWhere}
       GROUP BY element, e.path
       ORDER BY (deadClicks + rageClicks) DESC
       LIMIT 15`,
    )
    .all(...eParams) as Array<{ element: string; path: string; deadClicks: number; rageClicks: number }>

  const hesitantCtas = db
    .prepare(
      `SELECT COALESCE(NULLIF(e.label, ''), e.target_text, 'CTA') as element, e.path,
              COUNT(*) as count, ROUND(AVG(NULLIF(e.duration_ms, 0)) / 1000.0, 2) as avgHoverSec
       FROM analytics_events e
       WHERE e.event = 'cta_hesitation' AND ${eWhere}
       GROUP BY element, e.path
       ORDER BY count DESC LIMIT 10`,
    )
    .all(...eParams) as Array<{ element: string; path: string; count: number; avgHoverSec: number | null }>

  const searchQueries = db
    .prepare(
      `SELECT COALESCE(NULLIF(e.search_query, ''), e.label) as query, COUNT(*) as count
       FROM analytics_events e
       WHERE e.event = 'search_query' AND COALESCE(NULLIF(e.search_query, ''), e.label) != '' AND ${eWhere}
       GROUP BY query
       ORDER BY count DESC LIMIT 15`,
    )
    .all(...eParams) as Array<{ query: string; count: number }>

  const externalAndDownloads = db
    .prepare(
      `SELECT e.event, COALESCE(NULLIF(e.label, ''), e.target_text) as target, e.path, COUNT(*) as count
       FROM analytics_events e
       WHERE e.event IN ('external_click', 'file_download', 'language_change') AND ${eWhere}
       GROUP BY e.event, target, e.path
       ORDER BY count DESC LIMIT 15`,
    )
    .all(...eParams) as Array<{ event: string; target: string; path: string; count: number }>

  // Navigation transitions within same session
  const sessionNavRows = db
    .prepare(
      `SELECT e.session_id, e.path
       FROM analytics_events e
       WHERE e.event = 'page_view' AND e.session_id != '' AND ${eWhere}
       ORDER BY e.session_id ASC, e.id ASC
       LIMIT 4000`,
    )
    .all(...eParams) as Array<{ session_id: string; path: string }>

  const transitionCounts = new Map<string, number>()
  let prevSid = ''
  let prevPath = ''
  for (const r of sessionNavRows) {
    if (r.session_id === prevSid && prevPath && prevPath !== r.path) {
      const key = `${prevPath} -> ${r.path}`
      transitionCounts.set(key, (transitionCounts.get(key) ?? 0) + 1)
    }
    prevSid = r.session_id
    prevPath = r.path
  }
  const navTransitions = Array.from(transitionCounts.entries())
    .map(([transition, count]) => ({ transition, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12)

  // Heatmap spatial buckets (filtered by path if selected, or top active path)
  const heatmapDateCond = dateCondSql('bucket_date').replace("datetime('now'", "date('now'")
  const heatmapVp = deviceFilter === 'mobile' ? 'mobile' : 'desktop'
  const heatmapTargetPath = pathFilter || pageViewsOnly[0]?.path || '/'
  const heatmapCells = db
    .prepare(
      `SELECT gx, gy, kind, SUM(hits) as hits
       FROM analytics_heatmaps
       WHERE path = ? AND viewport_bucket = ? AND ${heatmapDateCond}
       GROUP BY gx, gy, kind`,
    )
    .all(heatmapTargetPath, heatmapVp) as Array<{ gx: number; gy: number; kind: string; hits: number }>

  const heatmapPages = db
    .prepare(
      `SELECT path, SUM(hits) as totalHits
       FROM analytics_heatmaps
       WHERE ${heatmapDateCond}
       GROUP BY path
       ORDER BY totalHits DESC LIMIT 12`,
    )
    .all() as Array<{ path: string; totalHits: number }>

  // D. Capability Intelligence (all 7 disciplines)
  const capEventRows = db
    .prepare(
      `SELECT
         e.capability_slug as slug,
         SUM(CASE WHEN e.event = 'page_view' THEN 1 ELSE 0 END) as pageViews,
         SUM(CASE WHEN e.event = 'service_explore' THEN 1 ELSE 0 END) as explorations,
         SUM(CASE WHEN e.event = 'cta_click' THEN 1 ELSE 0 END) as ctaClicks,
         COUNT(DISTINCT NULLIF(e.session_id, '')) as sessions,
         ROUND(COALESCE(AVG(CASE WHEN e.event = 'page_leave' AND e.duration_ms > 0 THEN e.duration_ms END), 0) / 1000.0, 1) as avgDwellSec
       FROM analytics_events e
       WHERE e.capability_slug != '' AND ${eWhere}
       GROUP BY e.capability_slug`,
    )
    .all(...eParams) as Array<{
    slug: string
    pageViews: number
    explorations: number
    ctaClicks: number
    sessions: number
    avgDwellSec: number
  }>

  const capRepeatRows = db
    .prepare(
      `SELECT capability_slug as slug, COUNT(*) as repeatVisitors
       FROM (
         SELECT e.capability_slug, s.visitor_id
         FROM analytics_events e
         JOIN analytics_sessions s ON s.session_id = e.session_id
         WHERE e.capability_slug != '' AND ${eWhere}
         GROUP BY e.capability_slug, s.visitor_id
         HAVING COUNT(DISTINCT e.session_id) >= 2
       )
       GROUP BY capability_slug`,
    )
    .all(...eParams) as Array<{ slug: string; repeatVisitors: number }>

  const capToContactRows = db
    .prepare(
      `SELECT e.capability_slug as slug,
              COUNT(DISTINCT CASE WHEN s.converted = 1 THEN s.session_id END) as convertedSessions,
              COUNT(DISTINCT CASE WHEN EXISTS (
                SELECT 1 FROM analytics_events ec WHERE ec.session_id = s.session_id AND (ec.event = 'form_start' OR ec.section = 'contact' OR ec.label LIKE '%contact%')
              ) THEN s.session_id END) as contactReached
       FROM analytics_events e
       JOIN analytics_sessions s ON s.session_id = e.session_id
       WHERE e.capability_slug != '' AND ${eWhere}
       GROUP BY e.capability_slug`,
    )
    .all(...eParams) as Array<{ slug: string; convertedSessions: number; contactReached: number }>

  const enquiryServiceRows = db
    .prepare(`SELECT service, COUNT(*) as count FROM enquiries GROUP BY service ORDER BY count DESC`)
    .all() as Array<{ service: string; count: number }>

  const capEventMap = new Map(capEventRows.map((r) => [r.slug, r]))
  const capRepeatMap = new Map(capRepeatRows.map((r) => [r.slug, r.repeatVisitors]))
  const capContactMap = new Map(capToContactRows.map((r) => [r.slug, r]))

  const capabilities = CAPABILITY_CATALOG.map((cap) => {
    const ev = capEventMap.get(cap.slug)
    const ct = capContactMap.get(cap.slug)
    const enquiriesForCap = enquiryServiceRows
      .filter((r) => r.service.toLowerCase().includes(cap.name.split(' ')[0].toLowerCase()) || r.service.toLowerCase().includes(cap.slug.split('-')[0]))
      .reduce((acc, r) => acc + r.count, 0)
    return {
      slug: cap.slug,
      name: cap.name,
      pageViews: ev?.pageViews ?? 0,
      explorations: ev?.explorations ?? 0,
      ctaClicks: ev?.ctaClicks ?? 0,
      sessions: ev?.sessions ?? 0,
      avgDwellSec: ev?.avgDwellSec ?? 0,
      repeatVisitors: capRepeatMap.get(cap.slug) ?? 0,
      contactReached: ct?.contactReached ?? 0,
      enquiriesCount: enquiriesForCap,
    }
  }).sort((a, b) => (b.pageViews + b.explorations + b.ctaClicks) - (a.pageViews + a.explorations + a.ctaClicks))

  // E. Insights & Content Performance Analytics
  const articlePerfRows = db
    .prepare(
      `SELECT
         a.id, a.slug, a.title, a.author_name as authorName, COALESCE(c.name, 'Uncategorised') as categoryName,
         COALESCE(SUM(CASE WHEN e.event IN ('article_view', 'page_view') THEN 1 ELSE 0 END), 0) as views,
         COALESCE(SUM(CASE WHEN e.event = 'article_complete' THEN 1 ELSE 0 END), 0) as completions,
         COALESCE(SUM(CASE WHEN e.event = 'article_related_click' THEN 1 ELSE 0 END), 0) as relatedClicks,
         ROUND(COALESCE(AVG(CASE WHEN e.event = 'page_leave' AND e.duration_ms > 0 THEN e.duration_ms END), 0) / 1000.0, 1) as avgReadSec,
         COALESCE(MAX(e.scroll_pct), 0) as peakScrollPct
       FROM articles a
       LEFT JOIN categories c ON c.id = a.category_id
       LEFT JOIN analytics_events e ON (e.article_slug = a.slug OR e.path LIKE '%/insights/' || a.slug) AND ${eWhere}
       WHERE a.status = 'published'
       GROUP BY a.id
       ORDER BY views DESC, completions DESC, a.id DESC`,
    )
    .all(...eParams) as Array<{
    id: number
    slug: string
    title: string
    authorName: string
    categoryName: string
    views: number
    completions: number
    relatedClicks: number
    avgReadSec: number
    peakScrollPct: number
  }>

  const authorPerfMap = new Map<string, { author: string; articles: number; views: number; completions: number }>()
  const categoryPerfMap = new Map<string, { category: string; articles: number; views: number; completions: number }>()
  for (const a of articlePerfRows) {
    const au = authorPerfMap.get(a.authorName) ?? { author: a.authorName, articles: 0, views: 0, completions: 0 }
    au.articles += 1
    au.views += a.views
    au.completions += a.completions
    authorPerfMap.set(a.authorName, au)

    const cat = categoryPerfMap.get(a.categoryName) ?? { category: a.categoryName, articles: 0, views: 0, completions: 0 }
    cat.articles += 1
    cat.views += a.views
    cat.completions += a.completions
    categoryPerfMap.set(a.categoryName, cat)
  }

  // F. Conversion Analytics
  const funnelRow = db
    .prepare(
      `SELECT
         SUM(CASE WHEN e.event = 'cta_click' THEN 1 ELSE 0 END) as ctaClicks,
         SUM(CASE WHEN e.event = 'form_start' THEN 1 ELSE 0 END) as formStarts,
         SUM(CASE WHEN e.event = 'form_validation_error' THEN 1 ELSE 0 END) as validationErrors,
         SUM(CASE WHEN e.event = 'form_abandon' THEN 1 ELSE 0 END) as formAbandons,
         SUM(CASE WHEN e.event = 'enquiry_submit' THEN 1 ELSE 0 END) as formSubmissions
       FROM analytics_events e
       WHERE ${eWhere}`,
    )
    .get(...eParams) as {
    ctaClicks: number
    formStarts: number
    validationErrors: number
    formAbandons: number
    formSubmissions: number
  }

  const validationByField = db
    .prepare(
      `SELECT COALESCE(NULLIF(e.label, ''), 'unknown') as field, COUNT(*) as count
       FROM analytics_events e
       WHERE e.event = 'form_validation_error' AND ${eWhere}
       GROUP BY field ORDER BY count DESC LIMIT 10`,
    )
    .all(...eParams) as Array<{ field: string; count: number }>

  const convertedSessionPaths = db
    .prepare(
      `SELECT s.session_id, s.channel, s.country_code as country
       FROM analytics_sessions s
       WHERE s.converted = 1 AND ${sWhere}
       ORDER BY s.started_at DESC LIMIT 30`,
    )
    .all(...sParams) as Array<{ session_id: string; channel: string; country: string }>

  const conversionPaths: Array<{ journey: string; channel: string; country: string }> = []
  const getSessPathsStmt = db.prepare(
    `SELECT path FROM analytics_events WHERE session_id = ? AND event = 'page_view' ORDER BY id ASC LIMIT 8`,
  )
  for (const cs of convertedSessionPaths) {
    const seq = (getSessPathsStmt.all(cs.session_id) as Array<{ path: string }>).map((p) => p.path)
    if (seq.length > 0) {
      conversionPaths.push({
        journey: seq.join(' -> '),
        channel: cs.channel,
        country: cs.country,
      })
    }
  }

  // G. Session Replays (metadata list)
  const replayList = db
    .prepare(
      `SELECT r.session_id as sessionId, r.frame_count as frameCount, r.updated_at as updatedAt,
              s.entry_path as entryPath, s.exit_path as exitPath, s.device_type as deviceType,
              s.browser, s.country_code as country, s.geo_source as geoSource, s.channel,
              s.engaged_ms as engagedMs, s.max_scroll_pct as maxScrollPct,
              s.converted, s.abandoned_enquiry as abandonedEnquiry, s.started_at as startedAt
       FROM analytics_replays r
       JOIN analytics_sessions s ON s.session_id = r.session_id
       WHERE ${sWhere} AND r.frame_count > 0
       ORDER BY r.updated_at DESC
       LIMIT 40`,
    )
    .all(...sParams)

  // Filter option lists
  const distinctPaths = (
    db
      .prepare(`SELECT DISTINCT path FROM analytics_events WHERE path != '' ORDER BY path ASC LIMIT 60`)
      .all() as Array<{ path: string }>
  ).map((r) => r.path)
  const distinctCountries = (
    db
      .prepare(`SELECT DISTINCT country_code FROM analytics_sessions WHERE country_code != '' ORDER BY country_code ASC`)
      .all() as Array<{ country_code: string }>
  ).map((r) => r.country_code)
  const distinctChannels = (
    db
      .prepare(`SELECT DISTINCT channel FROM analytics_sessions WHERE channel != '' ORDER BY channel ASC`)
      .all() as Array<{ channel: string }>
  ).map((r) => r.channel)

  // Automated Intelligence & Evidence-Based Recommendations
  const recommendations = generateIntelligenceInsights({
    totalSessions,
    engagementRate,
    conversionRate,
    abandonedSessions: Number(sessionAgg.abandonedSessions || 0),
    capabilities,
    frictionElements,
    validationByField,
    devices,
    countries,
    articles: articlePerfRows,
  })

  return {
    // Legacy compatibility fields
    totalEvents,
    last30DaysEvents,
    enquiryCount,
    byEvent,
    topPaths,
    // Comprehensive Workspace payload
    filters: {
      range,
      path: pathFilter || 'all',
      capability: capabilityFilter || 'all',
      device: deviceFilter || 'all',
      country: countryFilter || 'all',
      channel: channelFilter || 'all',
    },
    filterOptions: {
      paths: distinctPaths,
      countries: distinctCountries,
      channels: distinctChannels,
    },
    overview: {
      liveActive5m,
      visitorsToday: Number(todayStats.visitorsToday || 0),
      sessionsToday: Number(todayStats.sessionsToday || 0),
      totalSessions,
      uniqueVisitors,
      newVisitors: Number(sessionAgg.newSessions || 0),
      returningVisitors: Number(sessionAgg.returningSessions || 0),
      engagementRate,
      avgEngagedSeconds: Math.round(Number(sessionAgg.avgEngagedMs || 0) / 100) / 10,
      avgScrollPct: Math.round(Number(sessionAgg.avgScrollPct || 0)),
      convertedSessions: Number(sessionAgg.convertedSessions || 0),
      abandonedSessions: Number(sessionAgg.abandonedSessions || 0),
      conversionRate,
      filteredEventsCount,
      trendsDaily,
      pageViewsOnly,
      entryPages,
      exitPages,
    },
    visitors: {
      countries,
      devices,
      browsers,
      operatingSystems,
      screens,
      languages,
      networks,
      channels,
      referrers,
      campaigns,
    },
    behaviour: {
      scrollDepthDistribution,
      topSections,
      clickedElements,
      frictionElements,
      hesitantCtas,
      searchQueries,
      externalAndDownloads,
      navTransitions,
      heatmap: {
        path: heatmapTargetPath,
        viewport: heatmapVp,
        cells: heatmapCells,
        availablePages: heatmapPages,
      },
    },
    capabilities,
    insightsContent: {
      articles: articlePerfRows,
      authors: Array.from(authorPerfMap.values()).sort((a, b) => b.views - a.views),
      categories: Array.from(categoryPerfMap.values()).sort((a, b) => b.views - a.views),
    },
    conversions: {
      ctaClicks: Number(funnelRow.ctaClicks || 0),
      formStarts: Number(funnelRow.formStarts || 0),
      validationErrors: Number(funnelRow.validationErrors || 0),
      formAbandons: Number(funnelRow.formAbandons || 0),
      formSubmissions: Number(funnelRow.formSubmissions || 0),
      validationByField,
      conversionPaths,
      enquiryByService: enquiryServiceRows,
    },
    replays: replayList,
    intelligence: recommendations,
    settings: getAnalyticsSettings(),
  }
}

export interface IntelligenceItem {
  id: string
  category: 'capability' | 'usability' | 'conversion' | 'content' | 'device' | 'geography'
  severity: 'positive' | 'attention' | 'info'
  basis: 'measured' | 'pattern'
  title: string
  finding: string
  recommendation: string
}

function generateIntelligenceInsights(input: {
  totalSessions: number
  engagementRate: number
  conversionRate: number
  abandonedSessions: number
  capabilities: Array<{
    name: string
    pageViews: number
    explorations: number
    avgDwellSec: number
    contactReached: number
    enquiriesCount: number
  }>
  frictionElements: Array<{ element: string; path: string; deadClicks: number; rageClicks: number }>
  validationByField: Array<{ field: string; count: number }>
  devices: Array<{ label: string; count: number; avgSeconds: number | null; conversions: number }>
  countries: Array<{ country: string; sessions: number }>
  articles: Array<{ title: string; views: number; completions: number; avgReadSec: number }>
}): IntelligenceItem[] {
  const items: IntelligenceItem[] = []

  if (input.totalSessions === 0) {
    items.push({
      id: 'insufficient-data',
      category: 'conversion',
      severity: 'info',
      basis: 'measured',
      title: 'Awaiting Opted-In Visitor Sample',
      finding:
        'Measured zero consented visitor sessions in the selected filter window. All charts and counts strictly reflect real collected traffic with zero synthetic data.',
      recommendation:
        'Use verified interactions on public pages after accepting Analytics cookies in the preference centre to accumulate baseline conversion and engagement evidence.',
    })
    return items
  }

  // Top capability demand vs conversion gap
  const topCap = input.capabilities[0]
  if (topCap && topCap.pageViews + topCap.explorations > 0) {
    const attention = topCap.pageViews + topCap.explorations
    items.push({
      id: 'top-capability',
      category: 'capability',
      severity: topCap.contactReached === 0 && attention >= 5 ? 'attention' : 'positive',
      basis: 'measured',
      title: `Highest Capability Attention: ${topCap.name}`,
      finding: `Measured ${attention} page views/explorations (avg dwell ${topCap.avgDwellSec}s) with ${topCap.contactReached} sessions progressing toward contact controls.`,
      recommendation:
        topCap.contactReached === 0
          ? `Visitors inspect ${topCap.name} but rarely continue to the enquiry flow; test placing an inline discovery prompt or clearer scope expectation near mid-page.`
          : `Maintain ${topCap.name} prominence in hero and primary navigation while reviewing which technical deliverables drive contact clicks.`,
    })
  }

  // Friction: Rage or dead clicks
  const topFriction = input.frictionElements[0]
  if (topFriction && topFriction.deadClicks + topFriction.rageClicks >= 2) {
    items.push({
      id: 'ux-friction',
      category: 'usability',
      severity: 'attention',
      basis: 'pattern',
      title: `Repeated Non-Interactive Clicks on ${topFriction.path}`,
      finding: `Recorded ${topFriction.deadClicks} dead clicks and ${topFriction.rageClicks} rage clicks on "${topFriction.element}".`,
      recommendation:
        'Inspect whether visual card borders, badges, or headings look clickable without carrying a link target, or add a clearer hover/focus state.',
    })
  }

  // Form validation & abandonment pattern
  if (input.abandonedSessions > 0 || input.validationByField.length > 0) {
    const topField = input.validationByField[0]
    items.push({
      id: 'form-abandon',
      category: 'conversion',
      severity: 'attention',
      basis: 'measured',
      title: 'Enquiry Form Friction & Abandonment Signals',
      finding: `${input.abandonedSessions} opted-in sessions started the project enquiry form and exited without submitting.${topField ? ` Most frequent validation error: "${topField.field}" (${topField.count} occurrences).` : ''}`,
      recommendation: topField
        ? `Clarify inline helper text and formatting guidance on "${topField.field}" so prospects can resolve validation requirements before leaving.`
        : 'Review form field length and optional labels on mobile and desktop viewports to reduce drop-off after starting an enquiry.',
    })
  }

  // Article reading engagement
  const bestArticle = input.articles.find((a) => a.views > 0)
  if (bestArticle) {
    const compRate = bestArticle.views > 0 ? Math.round((bestArticle.completions / bestArticle.views) * 100) : 0
    items.push({
      id: 'top-article',
      category: 'content',
      severity: compRate >= 50 ? 'positive' : 'info',
      basis: 'measured',
      title: `Most Read Insight: ${bestArticle.title.slice(0, 56)}`,
      finding: `Measured ${bestArticle.views} views, ${bestArticle.completions} completions (${compRate}% completion), avg read time ${bestArticle.avgReadSec}s.`,
      recommendation:
        compRate < 40
          ? 'Visitors open this article but exit before full completion; review opening summary structure and cross-links to related capabilities.'
          : 'Pair this high-completion article with subtle capability CTAs relevant to its topic.',
    })
  }

  // Device engagement comparison
  const mobile = input.devices.find((d) => d.label === 'mobile')
  const desktop = input.devices.find((d) => d.label === 'desktop')
  if (mobile && desktop && mobile.count >= 3 && desktop.count >= 3) {
    const mSec = mobile.avgSeconds ?? 0
    const dSec = desktop.avgSeconds ?? 0
    if (dSec > 0 && mSec < dSec * 0.55) {
      items.push({
        id: 'mobile-dwell-gap',
        category: 'device',
        severity: 'attention',
        basis: 'pattern',
        title: 'Lower Engagement Time on Mobile vs Desktop',
        finding: `Mobile sessions averaged ${mSec}s engaged time across ${mobile.count} sessions vs ${dSec}s on desktop (${desktop.count} sessions).`,
        recommendation:
          'Verify vertical pacing, accordion heights, and CTA reachability on 360px-390px phone screens.',
      })
    }
  }

  // Geography distribution summary
  const realCountries = input.countries.filter((c) => c.country !== 'UNK' && c.country !== 'LOCAL')
  if (realCountries.length > 0) {
    const topGeo = realCountries[0]
    items.push({
      id: 'geo-market',
      category: 'geography',
      severity: 'info',
      basis: 'measured',
      title: `Primary Approximate Geography: ${topGeo.country}`,
      finding: `Observed ${topGeo.sessions} sessions attributed via approximate geo metadata (not verified GPS) led by ${topGeo.country}.`,
      recommendation:
        'Evaluate regional language support and timezone/regulatory messaging aligned with the highest-interest markets.',
    })
  }

  return items
}

export interface AiVisibilityData {
  generatedAt: string
  windowDays: number
  overview: {
    aiReferralSessions: number
    aiConvertedSessions: number
    crawlerHits: number
    markdownCrawlerHits: number
    htmlCrawlerHits: number
    crawlerErrorHits: number
    indexedPublicUrls: number
    publishedArticlesCount: number
    authorProfilesCount: number
    sampledChecksCount: number
    sampledMentionRatePct: number
    sampledCitationRatePct: number
    gscImpressions: number
    gscClicks: number
    gscBrandedClicks: number
    gscNonBrandedClicks: number
  }
  aiReferrers: Array<{
    referrerDomain: string
    sessions: number
    enquiries: number
    avgEngagedSec: number
  }>
  aiLandingPages: Array<{
    entryPath: string
    sessions: number
    enquiries: number
  }>
  crawlerSummary: Array<{
    botName: string
    botCategory: string
    botRole: string
    hits: number
    markdownHits: number
    lastSeenAt: string
  }>
  topCrawledUrls: Array<{
    path: string
    hits: number
    markdownHits: number
    htmlHits: number
  }>
  recentCrawlers: Array<{
    id: number
    botName: string
    botCategory: string
    botRole: string
    representation: string
    verificationMethod: string
    path: string
    statusCode: number
    createdAt: string
  }>
  checks: Array<{
    id: number
    platform: string
    question: string
    checkedAt: string
    mentioned: boolean
    websiteCited: boolean
    competitors: string
    descriptionAccuracy: string
    sourceUrls: string
    notes: string
    recordedBy: string
    createdAt: string
  }>
  platformSummary: Array<{
    platform: string
    checks: number
    mentions: number
    citations: number
  }>
  searchMetrics: Array<{
    id: number
    snapshotDate: string
    query: string
    queryType: string
    pagePath: string
    impressions: number
    clicks: number
    avgPosition: number
    source: string
    createdAt: string
  }>
  searchTotals: {
    brandedImpressions: number
    brandedClicks: number
    nonBrandedImpressions: number
    nonBrandedClicks: number
  }
}

export function buildAiVisibilityData(days = 30): AiVisibilityData {
  const safeDays = Math.min(365, Math.max(1, Math.round(days)))
  const windowModifier = `-${safeDays} days`

  const aiSessionRow = db
    .prepare(
      `SELECT
         COUNT(*) AS sessions,
         COALESCE(SUM(CASE WHEN converted = 1 THEN 1 ELSE 0 END), 0) AS converted
       FROM analytics_sessions
       WHERE channel = 'ai_search'
         AND started_at >= datetime('now', ?)`,
    )
    .get(windowModifier) as { sessions?: number; converted?: number } | undefined

  const aiReferrersRaw = db
    .prepare(
      `SELECT
         CASE WHEN COALESCE(referrer_domain, '') = '' THEN '(AI Referral / UTM)' ELSE referrer_domain END AS referrer_domain,
         COUNT(*) AS sessions,
         COALESCE(SUM(CASE WHEN converted = 1 THEN 1 ELSE 0 END), 0) AS enquiries,
         ROUND(AVG(COALESCE(engaged_ms, 0)) / 1000.0) AS avg_engaged_sec
       FROM analytics_sessions
       WHERE channel = 'ai_search'
         AND started_at >= datetime('now', ?)
       GROUP BY 1
       ORDER BY sessions DESC
       LIMIT 20`,
    )
    .all(windowModifier) as Array<{
      referrer_domain: string
      sessions: number
      enquiries: number
      avg_engaged_sec: number | null
    }>

  const aiLandingRaw = db
    .prepare(
      `SELECT
         COALESCE(NULLIF(entry_path, ''), '/') AS entry_path,
         COUNT(*) AS sessions,
         COALESCE(SUM(CASE WHEN converted = 1 THEN 1 ELSE 0 END), 0) AS enquiries
       FROM analytics_sessions
       WHERE channel = 'ai_search'
         AND started_at >= datetime('now', ?)
       GROUP BY 1
       ORDER BY sessions DESC
       LIMIT 15`,
    )
    .all(windowModifier) as Array<{
      entry_path: string
      sessions: number
      enquiries: number
    }>

  const crawlerHitsRow = db
    .prepare(
      `SELECT
         COUNT(*) AS hits,
         COALESCE(SUM(CASE WHEN representation = 'markdown' THEN 1 ELSE 0 END), 0) AS markdown_hits,
         COALESCE(SUM(CASE WHEN representation = 'html' THEN 1 ELSE 0 END), 0) AS html_hits,
         COALESCE(SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END), 0) AS error_hits
       FROM crawler_activity_logs
       WHERE created_at >= datetime('now', ?)`,
    )
    .get(windowModifier) as { hits?: number; markdown_hits?: number; html_hits?: number; error_hits?: number } | undefined

  const crawlerSummaryRaw = db
    .prepare(
      `SELECT
         bot_name,
         bot_category,
         COALESCE(NULLIF(bot_role, ''), 'search_index') AS bot_role,
         COUNT(*) AS hits,
         COALESCE(SUM(CASE WHEN representation = 'markdown' THEN 1 ELSE 0 END), 0) AS markdown_hits,
         MAX(created_at) AS last_seen_at
       FROM crawler_activity_logs
       WHERE created_at >= datetime('now', ?)
       GROUP BY bot_name, bot_category, bot_role
       ORDER BY hits DESC, last_seen_at DESC
       LIMIT 30`,
    )
    .all(windowModifier) as Array<{
      bot_name: string
      bot_category: string
      bot_role: string
      hits: number
      markdown_hits: number
      last_seen_at: string
    }>

  const topCrawledUrlsRaw = db
    .prepare(
      `SELECT
         path,
         COUNT(*) AS hits,
         COALESCE(SUM(CASE WHEN representation = 'markdown' THEN 1 ELSE 0 END), 0) AS markdown_hits,
         COALESCE(SUM(CASE WHEN representation = 'html' THEN 1 ELSE 0 END), 0) AS html_hits
       FROM crawler_activity_logs
       WHERE created_at >= datetime('now', ?)
       GROUP BY path
       ORDER BY hits DESC
       LIMIT 15`,
    )
    .all(windowModifier) as Array<{
      path: string
      hits: number
      markdown_hits: number
      html_hits: number
    }>

  const recentCrawlersRaw = db
    .prepare(
      `SELECT id, bot_name, bot_category, bot_role, representation, verification_method, path, status_code, created_at
       FROM crawler_activity_logs
       ORDER BY id DESC
       LIMIT 40`,
    )
    .all() as Array<{
      id: number
      bot_name: string
      bot_category: string
      bot_role: string
      representation: string
      verification_method: string
      path: string
      status_code: number
      created_at: string
    }>

  const pubCountRow = db
    .prepare(`SELECT COUNT(*) AS count FROM articles WHERE status = 'published'`)
    .get() as { count?: number } | undefined
  const authorCountRow = db
    .prepare(`SELECT COUNT(*) AS count FROM authors`)
    .get() as { count?: number } | undefined

  const publishedArticlesCount = Number(pubCountRow?.count ?? 0)
  const authorProfilesCount = Number(authorCountRow?.count ?? 0)
  const indexedPublicUrls = 8 + CAPABILITY_CATALOG.length + publishedArticlesCount + authorProfilesCount

  const checksRaw = db
    .prepare(
      `SELECT id, platform, question, checked_at, mentioned, website_cited, competitors,
              description_accuracy, source_urls, notes, recorded_by, created_at
       FROM ai_visibility_checks
       ORDER BY checked_at DESC, id DESC
       LIMIT 100`,
    )
    .all() as Array<{
      id: number
      platform: string
      question: string
      checked_at: string
      mentioned: number
      website_cited: number
      competitors: string
      description_accuracy: string
      source_urls: string
      notes: string
      recorded_by: string
      created_at: string
    }>

  const platformSummaryRaw = db
    .prepare(
      `SELECT
         platform,
         COUNT(*) AS checks,
         COALESCE(SUM(CASE WHEN mentioned = 1 THEN 1 ELSE 0 END), 0) AS mentions,
         COALESCE(SUM(CASE WHEN website_cited = 1 THEN 1 ELSE 0 END), 0) AS citations
       FROM ai_visibility_checks
       GROUP BY platform
       ORDER BY checks DESC, platform ASC`,
    )
    .all() as Array<{
      platform: string
      checks: number
      mentions: number
      citations: number
    }>

  const sampledChecksCount = checksRaw.length
  const totalMentions = checksRaw.filter((c) => Number(c.mentioned) === 1).length
  const totalCitations = checksRaw.filter((c) => Number(c.website_cited) === 1).length
  const sampledMentionRatePct = sampledChecksCount > 0 ? Math.round((totalMentions / sampledChecksCount) * 100) : 0
  const sampledCitationRatePct = sampledChecksCount > 0 ? Math.round((totalCitations / sampledChecksCount) * 100) : 0

  const searchMetricsRaw = db
    .prepare(
      `SELECT id, snapshot_date, query, query_type, page_path, impressions, clicks, avg_position, source, created_at
       FROM search_console_metrics
       ORDER BY snapshot_date DESC, clicks DESC, impressions DESC, id DESC
       LIMIT 100`,
    )
    .all() as Array<{
      id: number
      snapshot_date: string
      query: string
      query_type: string
      page_path: string
      impressions: number
      clicks: number
      avg_position: number
      source: string
      created_at: string
    }>

  const searchAggRaw = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN query_type = 'branded' THEN impressions ELSE 0 END), 0) AS branded_imp,
         COALESCE(SUM(CASE WHEN query_type = 'branded' THEN clicks ELSE 0 END), 0) AS branded_clicks,
         COALESCE(SUM(CASE WHEN query_type != 'branded' THEN impressions ELSE 0 END), 0) AS non_branded_imp,
         COALESCE(SUM(CASE WHEN query_type != 'branded' THEN clicks ELSE 0 END), 0) AS non_branded_clicks
       FROM search_console_metrics`,
    )
    .get() as {
      branded_imp?: number
      branded_clicks?: number
      non_branded_imp?: number
      non_branded_clicks?: number
    } | undefined

  const brandedImpressions = Number(searchAggRaw?.branded_imp ?? 0)
  const brandedClicks = Number(searchAggRaw?.branded_clicks ?? 0)
  const nonBrandedImpressions = Number(searchAggRaw?.non_branded_imp ?? 0)
  const nonBrandedClicks = Number(searchAggRaw?.non_branded_clicks ?? 0)

  return {
    generatedAt: new Date().toISOString(),
    windowDays: safeDays,
    overview: {
      aiReferralSessions: Number(aiSessionRow?.sessions ?? 0),
      aiConvertedSessions: Number(aiSessionRow?.converted ?? 0),
      crawlerHits: Number(crawlerHitsRow?.hits ?? 0),
      markdownCrawlerHits: Number(crawlerHitsRow?.markdown_hits ?? 0),
      htmlCrawlerHits: Number(crawlerHitsRow?.html_hits ?? 0),
      crawlerErrorHits: Number(crawlerHitsRow?.error_hits ?? 0),
      indexedPublicUrls,
      publishedArticlesCount,
      authorProfilesCount,
      sampledChecksCount,
      sampledMentionRatePct,
      sampledCitationRatePct,
      gscImpressions: brandedImpressions + nonBrandedImpressions,
      gscClicks: brandedClicks + nonBrandedClicks,
      gscBrandedClicks: brandedClicks,
      gscNonBrandedClicks: nonBrandedClicks,
    },
    aiReferrers: aiReferrersRaw.map((row) => ({
      referrerDomain: row.referrer_domain,
      sessions: Number(row.sessions ?? 0),
      enquiries: Number(row.enquiries ?? 0),
      avgEngagedSec: Number(row.avg_engaged_sec ?? 0),
    })),
    aiLandingPages: aiLandingRaw.map((row) => ({
      entryPath: row.entry_path,
      sessions: Number(row.sessions ?? 0),
      enquiries: Number(row.enquiries ?? 0),
    })),
    crawlerSummary: crawlerSummaryRaw.map((row) => ({
      botName: row.bot_name,
      botCategory: row.bot_category,
      botRole: row.bot_role || 'search_index',
      hits: Number(row.hits ?? 0),
      markdownHits: Number(row.markdown_hits ?? 0),
      lastSeenAt: row.last_seen_at,
    })),
    topCrawledUrls: topCrawledUrlsRaw.map((row) => ({
      path: row.path,
      hits: Number(row.hits ?? 0),
      markdownHits: Number(row.markdown_hits ?? 0),
      htmlHits: Number(row.html_hits ?? 0),
    })),
    recentCrawlers: recentCrawlersRaw.map((row) => ({
      id: row.id,
      botName: row.bot_name,
      botCategory: row.bot_category,
      botRole: row.bot_role || 'search_index',
      representation: row.representation || 'html',
      verificationMethod: row.verification_method || 'ua_claimed',
      path: row.path,
      statusCode: Number(row.status_code ?? 200),
      createdAt: row.created_at,
    })),
    checks: checksRaw.map((row) => ({
      id: row.id,
      platform: row.platform,
      question: row.question,
      checkedAt: row.checked_at,
      mentioned: Boolean(row.mentioned),
      websiteCited: Boolean(row.website_cited),
      competitors: row.competitors,
      descriptionAccuracy: row.description_accuracy,
      sourceUrls: row.source_urls,
      notes: row.notes,
      recordedBy: row.recorded_by,
      createdAt: row.created_at,
    })),
    platformSummary: platformSummaryRaw.map((row) => ({
      platform: row.platform,
      checks: Number(row.checks ?? 0),
      mentions: Number(row.mentions ?? 0),
      citations: Number(row.citations ?? 0),
    })),
    searchMetrics: searchMetricsRaw.map((row) => ({
      id: row.id,
      snapshotDate: row.snapshot_date,
      query: row.query,
      queryType: row.query_type,
      pagePath: row.page_path,
      impressions: Number(row.impressions ?? 0),
      clicks: Number(row.clicks ?? 0),
      avgPosition: Number(row.avg_position ?? 0),
      source: row.source,
      createdAt: row.created_at,
    })),
    searchTotals: {
      brandedImpressions,
      brandedClicks,
      nonBrandedImpressions,
      nonBrandedClicks,
    },
  }
}
