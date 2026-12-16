import {
  getConsentState,
  hasAnalyticsConsent,
  subscribeConsent,
  type ConsentState,
} from './consent'

export type AnalyticsEventName =
  | 'page_view'
  | 'page_leave'
  | 'section_view'
  | 'section_engage'
  | 'scroll_depth'
  | 'service_explore'
  | 'cta_click'
  | 'cta_hesitation'
  | 'ui_click'
  | 'dead_click'
  | 'rage_click'
  | 'nav_engagement'
  | 'search_query'
  | 'language_change'
  | 'file_download'
  | 'external_click'
  | 'article_view'
  | 'article_complete'
  | 'article_related_click'
  | 'contact_interaction'
  | 'form_start'
  | 'form_validation_error'
  | 'form_abandon'
  | 'enquiry_submit'

export interface TrackEventOptions {
  path?: string
  label?: string
  category?: string
  section?: string
  targetSelector?: string
  targetText?: string
  capabilitySlug?: string
  articleSlug?: string
  searchQuery?: string
  locale?: string
  scrollPct?: number
  durationMs?: number
  xPct?: number | null
  yPct?: number | null
  isDeadClick?: boolean
  isRageClick?: boolean
  metadata?: Record<string, string | number | boolean>
}

interface QueuedEvent extends TrackEventOptions {
  event: AnalyticsEventName
  path: string
}

interface ReplayFramePayload {
  t: number
  type: 'nav' | 'scroll' | 'click' | 'rage_click' | 'dead_click' | 'hover' | 'section' | 'form_stage' | 'resize' | 'error'
  path: string
  section?: string
  label?: string
  scrollY?: number
  maxScrollY?: number
  viewportW?: number
  viewportH?: number
  xPct?: number | null
  yPct?: number | null
  durationMs?: number
}

const PLAUSIBLE_DOMAIN = import.meta.env.VITE_PLAUSIBLE_DOMAIN?.trim() || ''
const GA_MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim() || ''
const GTM_CONTAINER_ID = /^GTM-[A-Z0-9]{4,16}$/i.test(import.meta.env.VITE_GTM_ID?.trim() || '')
  ? (import.meta.env.VITE_GTM_ID?.trim() || '')
  : ''
const CLARITY_PROJECT_ID = import.meta.env.VITE_CLARITY_PROJECT_ID?.trim() || ''

const VISITOR_STORAGE_KEY = 'zentaro_vid_v1'
const SESSION_STORAGE_KEY = 'zentaro_sid_v1'
const SESSION_START_KEY = 'zentaro_sstart_v1'

let analyticsInitialised = false
let externalLoaded = false
let collectorsStarted = false
let serverReplayEnabled = true
let serverHeatmapsEnabled = true
let batchEndpointSupported: boolean | null = null

let visitorIdentity: { id: string; isReturning: boolean } | null = null
let activeSessionId = ''
let sessionStartMs = Date.now()
let entryPath = '/'
let currentPath = '/'
let pageEnteredAt = Date.now()
let lastActiveAt = Date.now()
let activePageDwellMs = 0
let sessionEngagedDeltaMs = 0
let maxPageScrollPct = 0
let maxSessionScrollPct = 0
const firedScrollMilestones = new Set<number>()
const recentNavSent = new Map<string, number>()

let articleTrackContext: { slug: string; minWords: number; completed: boolean } | null = null
let eventQueue: QueuedEvent[] = []
let replayQueue: ReplayFramePayload[] = []
let flushTimer: number | null = null
let dwellTickTimer: number | null = null
let cleanupDomListeners: Array<() => void> = []
let sectionObserver: IntersectionObserver | null = null
const activeSectionEnters = new Map<string, number>()
const seenSectionsOnPage = new Set<string>()
const recentClicks: Array<{ x: number; y: number; ts: number }> = []
let lastScrollFrameAt = 0
let lastScrollFrameY = 0
let initialAttribution: { referrerDomain: string; utmSource: string; utmMedium: string; utmCampaign: string } | null = null
let lastObservedRoutePath = '/'
let pendingContextOnConsent: {
  event: 'service_explore' | 'article_view'
  path: string
  options?: TrackEventOptions
} | null = null

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    clarity?: (...args: unknown[]) => void
    [key: `ga-disable-${string}`]: boolean | undefined
  }
}

function makeUuidLike(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `z-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function isInternalAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}

function cleanPathName(raw?: string): string {
  const path = (raw || (typeof window !== 'undefined' ? window.location.pathname : '/') || '/')
    .split('?')[0]
    .split('#')[0]
    .slice(0, 180)
  return path || '/'
}

function ensureIdentities(): { sessionId: string; visitorId: string; isReturning: boolean } {
  if (!visitorIdentity) {
    let vid = ''
    let isReturning = false
    try {
      const raw = window.localStorage.getItem(VISITOR_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { id?: string; firstSeen?: number; lastSessionId?: string }
        if (parsed.id && /^[a-zA-Z0-9_-]{8,80}$/.test(parsed.id)) {
          vid = parsed.id
          const currentSid = window.sessionStorage.getItem(SESSION_STORAGE_KEY) || ''
          isReturning = Boolean(parsed.lastSessionId && parsed.lastSessionId !== currentSid)
        }
      }
      if (!vid) {
        vid = makeUuidLike()
      }
      let sid = window.sessionStorage.getItem(SESSION_STORAGE_KEY) || ''
      if (!sid || !/^[a-zA-Z0-9_-]{8,80}$/.test(sid)) {
        sid = makeUuidLike()
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, sid)
        window.sessionStorage.setItem(SESSION_START_KEY, String(Date.now()))
      }
      const startStored = Number(window.sessionStorage.getItem(SESSION_START_KEY) || Date.now())
      sessionStartMs = Number.isFinite(startStored) ? startStored : Date.now()
      activeSessionId = sid
      window.localStorage.setItem(
        VISITOR_STORAGE_KEY,
        JSON.stringify({ id: vid, firstSeen: Date.now(), lastSessionId: sid }),
      )
      visitorIdentity = { id: vid, isReturning }
    } catch {
      const fallback = makeUuidLike()
      activeSessionId = activeSessionId || makeUuidLike()
      visitorIdentity = { id: fallback, isReturning: false }
    }
  }
  return {
    sessionId: activeSessionId || makeUuidLike(),
    visitorId: visitorIdentity.id,
    isReturning: visitorIdentity.isReturning,
  }
}

function captureInitialAttribution() {
  if (initialAttribution || typeof window === 'undefined') return
  let referrerDomain = ''
  try {
    if (document.referrer) {
      const u = new URL(document.referrer)
      if (u.hostname !== window.location.hostname) {
        referrerDomain = u.hostname.slice(0, 120)
      }
    }
  } catch {
    referrerDomain = ''
  }
  let utmSource = ''
  let utmMedium = ''
  let utmCampaign = ''
  try {
    const sp = new URLSearchParams(window.location.search)
    utmSource = (sp.get('utm_source') || '').slice(0, 80)
    utmMedium = (sp.get('utm_medium') || '').slice(0, 80)
    utmCampaign = (sp.get('utm_campaign') || '').slice(0, 100)
  } catch {
    // Ignore URL parse error
  }
  initialAttribution = { referrerDomain, utmSource, utmMedium, utmCampaign }
}

function ensureGtagShim() {
  if (typeof window === 'undefined') return
  window.dataLayer = window.dataLayer || []
  if (typeof window.gtag !== 'function') {
    window.gtag = (...args: unknown[]) => {
      window.dataLayer?.push(args)
    }
  }
}

function buildConsentModePayload(state: ConsentState) {
  return {
    ad_storage: state.decided && state.advertising ? 'granted' : 'denied',
    ad_user_data: state.decided && state.advertising ? 'granted' : 'denied',
    ad_personalization: state.decided && state.advertising ? 'granted' : 'denied',
    analytics_storage: state.decided && state.analytics ? 'granted' : 'denied',
    functionality_storage: state.decided && state.functional ? 'granted' : 'denied',
    personalization_storage: state.decided && state.functional ? 'granted' : 'denied',
    security_storage: 'granted',
  }
}

export function syncGoogleConsentMode(state: ConsentState, isDefaultCall = false) {
  if (typeof window === 'undefined') return
  if (!GA_MEASUREMENT_ID && typeof window.gtag !== 'function' && !window.dataLayer) return

  ensureGtagShim()
  const payload = buildConsentModePayload(state)
  if (isDefaultCall) {
    window.gtag?.('consent', 'default', {
      ...payload,
      wait_for_update: 500,
    })
  } else {
    window.gtag?.('consent', 'update', payload)
  }
}

function expireClientAnalyticsCookies() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  const cookieNames = document.cookie
    .split(';')
    .map((entry) => entry.trim().split('=')[0])
    .filter(
      (name) =>
        name === '_ga' ||
        name.startsWith('_ga_') ||
        name === '_gid' ||
        name.startsWith('_gat') ||
        name === '_clck' ||
        name === '_clsk',
    )

  if (cookieNames.length === 0) return

  const hostParts = window.location.hostname.split('.')
  const domainCandidates = ['']
  if (hostParts.length >= 2) {
    domainCandidates.push(`; domain=.${hostParts.slice(-2).join('.')}`)
    domainCandidates.push(`; domain=${window.location.hostname}`)
  }

  for (const name of cookieNames) {
    for (const domainAttr of domainCandidates) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}; SameSite=Lax`
    }
  }
}

function teardownAnalyticsOnWithdrawal() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  stopPassiveCollectors()
  eventQueue = []
  replayQueue = []
  visitorIdentity = null
  activeSessionId = ''
  activePageDwellMs = 0
  sessionEngagedDeltaMs = 0
  maxPageScrollPct = 0
  maxSessionScrollPct = 0
  initialAttribution = null
  pendingContextOnConsent = null
  firedScrollMilestones.clear()
  recentNavSent.clear()
  activeSectionEnters.clear()
  seenSectionsOnPage.clear()
  recentClicks.length = 0

  try {
    window.localStorage.removeItem(VISITOR_STORAGE_KEY)
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
    window.sessionStorage.removeItem(SESSION_START_KEY)
  } catch {
    // Ignore storage removal failures
  }

  if (GA_MEASUREMENT_ID) {
    window[`ga-disable-${GA_MEASUREMENT_ID}`] = true
  }

  if (typeof window.clarity === 'function') {
    try {
      window.clarity('consent', false)
      window.clarity('stop')
    } catch {
      // Ignore Clarity shutdown error
    }
  }

  const injectedScripts = document.querySelectorAll('script[data-zentaro-analytics="true"]')
  injectedScripts.forEach((node) => node.remove())
  externalLoaded = false

  expireClientAnalyticsCookies()
}

function ensureExternalAnalyticsLoaded() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  if (!hasAnalyticsConsent()) return
  if (isInternalAdminPath(window.location.pathname)) return

  if (GA_MEASUREMENT_ID) {
    window[`ga-disable-${GA_MEASUREMENT_ID}`] = false
  }

  if (typeof window.clarity === 'function') {
    try {
      window.clarity('consent', true)
    } catch {
      // Ignore clarity consent update
    }
  }

  if (externalLoaded) return
  if (!PLAUSIBLE_DOMAIN && !GA_MEASUREMENT_ID && !GTM_CONTAINER_ID && !CLARITY_PROJECT_ID) return
  externalLoaded = true

  if (PLAUSIBLE_DOMAIN) {
    const script = document.createElement('script')
    script.defer = true
    script.dataset.zentaroAnalytics = 'true'
    script.setAttribute('data-domain', PLAUSIBLE_DOMAIN)
    script.src = 'https://plausible.io/js/script.js'
    document.head.appendChild(script)
  }

  if (GA_MEASUREMENT_ID) {
    syncGoogleConsentMode(getConsentState(), false)
    const gaScript = document.createElement('script')
    gaScript.async = true
    gaScript.dataset.zentaroAnalytics = 'true'
    gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`
    document.head.appendChild(gaScript)

    window.gtag?.('js', new Date())
    window.gtag?.('config', GA_MEASUREMENT_ID, {
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    })
  }

  if (GTM_CONTAINER_ID) {
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
    const gtmScript = document.createElement('script')
    gtmScript.async = true
    gtmScript.dataset.zentaroAnalytics = 'true'
    gtmScript.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_CONTAINER_ID)}`
    document.head.appendChild(gtmScript)
  }

  if (CLARITY_PROJECT_ID) {
    if (typeof window.clarity !== 'function') {
      const cQueue = function (...args: unknown[]) {
        ;(cQueue as unknown as { q: unknown[][] }).q = (cQueue as unknown as { q?: unknown[][] }).q || []
        ;(cQueue as unknown as { q: unknown[][] }).q.push(args)
      }
      window.clarity = cQueue
    }
    window.clarity?.('consent', true)
    const clarityScript = document.createElement('script')
    clarityScript.async = true
    clarityScript.dataset.zentaroAnalytics = 'true'
    clarityScript.src = `https://www.clarity.ms/tag/${encodeURIComponent(CLARITY_PROJECT_ID)}`
    document.head.appendChild(clarityScript)
  }
}

function getSafeSelector(el: Element): string {
  const tag = el.tagName.toLowerCase()
  const id = el.id ? `#${el.id.slice(0, 40)}` : ''
  const cls =
    typeof el.className === 'string' && el.className.trim()
      ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.').slice(0, 60)}`
      : ''
  return `${tag}${id}${cls}`.slice(0, 120)
}

function getSafeTargetText(el: Element): string {
  // Privacy barrier: never read text/value from form fields or explicit masked nodes
  if (el.closest('input, textarea, select, [contenteditable="true"], [data-clarity-mask="true"], [data-analytics-mask="true"]')) {
    return ''
  }
  const aria = el.getAttribute('aria-label')
  if (aria) return aria.trim().slice(0, 80)
  const txt = (el as HTMLElement).innerText || el.textContent || ''
  return txt.replace(/\s+/g, ' ').trim().slice(0, 80)
}

function getEnclosingSection(el: Element): string {
  const sec = el.closest('section[id], div[id][class*="band"], footer')
  if (!sec) return ''
  if (sec.tagName.toLowerCase() === 'footer') return 'footer'
  return (sec.id || '').slice(0, 60)
}

function addReplayFrame(frame: Omit<ReplayFramePayload, 't'>) {
  if (!serverReplayEnabled || !hasAnalyticsConsent() || isInternalAdminPath(frame.path)) return
  if (replayQueue.length >= 55) return
  replayQueue.push({
    ...frame,
    t: Math.max(0, Date.now() - sessionStartMs),
  })
}

export function recordReplayFormStage(section: string, label: string) {
  addReplayFrame({
    type: 'form_stage',
    path: currentPath,
    section,
    label: label.slice(0, 100),
    viewportW: typeof window !== 'undefined' ? window.innerWidth : 0,
    viewportH: typeof window !== 'undefined' ? window.innerHeight : 0,
  })
}

function toSingleEventBody(ev: QueuedEvent) {
  return {
    event: ev.event,
    path: ev.path,
    label: (ev.label || '').slice(0, 120),
    category: (ev.category || '').slice(0, 60),
    section: (ev.section || '').slice(0, 80),
    targetSelector: (ev.targetSelector || '').slice(0, 120),
    targetText: (ev.targetText || '').slice(0, 100),
    capabilitySlug: (ev.capabilitySlug || '').slice(0, 60),
    articleSlug: (ev.articleSlug || '').slice(0, 120),
    searchQuery: (ev.searchQuery || '').slice(0, 120),
    locale: (ev.locale || '').slice(0, 16),
    scrollPct: Math.min(100, Math.max(0, Math.round(ev.scrollPct ?? 0))),
    durationMs: Math.min(3_600_000, Math.max(0, Math.round(ev.durationMs ?? 0))),
    xPct: typeof ev.xPct === 'number' ? ev.xPct : null,
    yPct: typeof ev.yPct === 'number' ? ev.yPct : null,
    isDeadClick: Boolean(ev.isDeadClick),
    isRageClick: Boolean(ev.isRageClick),
    ...(ev.metadata ? { metadata: ev.metadata } : {}),
  }
}

function sendSingleEventsFallback(events: QueuedEvent[], useBeacon = false) {
  for (const ev of events) {
    const json = JSON.stringify(toSingleEventBody(ev))
    if (useBeacon && typeof navigator.sendBeacon === 'function') {
      try {
        if (navigator.sendBeacon('/api/analytics', new Blob([json], { type: 'application/json' }))) {
          continue
        }
      } catch {
        // Fall through to keepalive fetch
      }
    }
    try {
      void fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: json,
        keepalive: true,
      }).catch(() => {})
    } catch {
      // Ignore network errors
    }
  }
}

export function flushAnalyticsBatch(useBeacon = false) {
  if (typeof window === 'undefined' || !hasAnalyticsConsent()) return
  if (isInternalAdminPath(window.location.pathname)) return
  if (eventQueue.length === 0 && replayQueue.length === 0 && sessionEngagedDeltaMs === 0) return

  const eventsToSend = eventQueue.splice(0, 40)
  const framesToSend = replayQueue.splice(0, 60)

  if (batchEndpointSupported === false) {
    sessionEngagedDeltaMs = 0
    if (eventsToSend.length > 0) {
      sendSingleEventsFallback(eventsToSend, useBeacon)
    }
    return
  }

  const ids = ensureIdentities()
  captureInitialAttribution()
  const nav = navigator as Navigator & { connection?: { effectiveType?: string } }
  const payload = {
    sessionId: ids.sessionId,
    visitorId: ids.visitorId,
    isReturning: ids.isReturning,
    sessionMeta: {
      entryPath: entryPath || currentPath || '/',
      currentPath: currentPath || cleanPathName(),
      screenWidth: window.screen?.width || 0,
      screenHeight: window.screen?.height || 0,
      viewportWidth: window.innerWidth || 0,
      viewportHeight: window.innerHeight || 0,
      language: (navigator.language || '').slice(0, 32),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
      connectionType: nav.connection?.effectiveType || '',
      referrerDomain: initialAttribution?.referrerDomain || '',
      utmSource: initialAttribution?.utmSource || '',
      utmMedium: initialAttribution?.utmMedium || '',
      utmCampaign: initialAttribution?.utmCampaign || '',
      engagedDeltaMs: Math.round(sessionEngagedDeltaMs),
      maxScrollPct: Math.round(maxSessionScrollPct),
    },
    events: eventsToSend,
    replayFrames: framesToSend,
  }
  sessionEngagedDeltaMs = 0

  const jsonBody = JSON.stringify(payload)
  if (useBeacon && batchEndpointSupported === true && typeof navigator.sendBeacon === 'function') {
    try {
      const ok = navigator.sendBeacon('/api/analytics/batch', new Blob([jsonBody], { type: 'application/json' }))
      if (ok) return
    } catch {
      // Fall back to keepalive fetch
    }
  }

  try {
    void fetch('/api/analytics/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: jsonBody,
      keepalive: true,
    })
      .then((res) => {
        if (res.status === 404 || res.status === 405) {
          batchEndpointSupported = false
          if (eventsToSend.length > 0) {
            sendSingleEventsFallback(eventsToSend, useBeacon)
          }
        } else if (res.ok) {
          batchEndpointSupported = true
        }
      })
      .catch(() => {
        // Silently ignore network issues for telemetry
      })
  } catch {
    // Ignore sync errors
  }
}

function getCurrentScrollPct(): number {
  if (typeof document === 'undefined' || typeof window === 'undefined') return 0
  const docEl = document.documentElement
  const scrollTop = window.scrollY || docEl.scrollTop || 0
  const scrollHeight = Math.max(docEl.scrollHeight || 0, document.body?.scrollHeight || 0)
  const viewH = window.innerHeight || docEl.clientHeight || 0
  if (scrollHeight <= viewH + 10) return 100
  return Math.min(100, Math.max(0, Math.round(((scrollTop + viewH) / scrollHeight) * 100)))
}

function checkArticleCompletion() {
  if (!articleTrackContext || articleTrackContext.completed) return
  const requiredMs = Math.min(45_000, Math.max(12_000, articleTrackContext.minWords * 70))
  if (maxPageScrollPct >= 80 && activePageDwellMs >= requiredMs) {
    articleTrackContext.completed = true
    trackEvent('article_complete', {
      path: currentPath,
      articleSlug: articleTrackContext.slug,
      label: articleTrackContext.slug,
      category: 'insights',
      scrollPct: maxPageScrollPct,
      durationMs: activePageDwellMs,
    })
  }
}

export function registerArticleContext(slug: string, wordCount: number) {
  articleTrackContext = { slug, minWords: wordCount || 300, completed: false }
}

export function observePageSections() {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return
  if (!hasAnalyticsConsent() || isInternalAdminPath(window.location.pathname)) return

  sectionObserver?.disconnect()
  activeSectionEnters.clear()
  seenSectionsOnPage.clear()

  sectionObserver = new IntersectionObserver(
    (entries) => {
      const now = Date.now()
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).id || ''
        if (!id) continue
        if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
          if (!activeSectionEnters.has(id)) {
            activeSectionEnters.set(id, now)
          }
          if (!seenSectionsOnPage.has(id)) {
            seenSectionsOnPage.add(id)
            trackEvent('section_view', {
              path: currentPath,
              section: id,
              label: id,
              category: 'section',
            })
            addReplayFrame({ type: 'section', path: currentPath, section: id, label: id })
          }
        } else if (activeSectionEnters.has(id)) {
          const enteredAt = activeSectionEnters.get(id)!
          activeSectionEnters.delete(id)
          const dwell = now - enteredAt
          if (dwell >= 1200) {
            trackEvent('section_engage', {
              path: currentPath,
              section: id,
              label: id,
              category: 'section',
              durationMs: dwell,
            })
          }
        }
      }
    },
    { threshold: [0.25, 0.55] },
  )

  const candidates = document.querySelectorAll('main section[id], main div[id].ent-serves-band, main div[id].ent-why-band, main div[id].ent-tech-wrap')
  candidates.forEach((el) => sectionObserver?.observe(el))
}

function flushActiveSections() {
  const now = Date.now()
  for (const [id, enteredAt] of activeSectionEnters.entries()) {
    const dwell = now - enteredAt
    if (dwell >= 1200) {
      queueEvent({
        event: 'section_engage',
        path: currentPath,
        section: id,
        label: id,
        category: 'section',
        durationMs: dwell,
      })
    }
  }
  activeSectionEnters.clear()
}

function queueEvent(ev: QueuedEvent) {
  eventQueue.push(ev)
  if (eventQueue.length >= 8) {
    flushAnalyticsBatch(false)
  }
}

function stopPassiveCollectors() {
  if (!collectorsStarted) return
  collectorsStarted = false
  if (flushTimer !== null) {
    window.clearInterval(flushTimer)
    flushTimer = null
  }
  if (dwellTickTimer !== null) {
    window.clearInterval(dwellTickTimer)
    dwellTickTimer = null
  }
  sectionObserver?.disconnect()
  sectionObserver = null
  for (const fn of cleanupDomListeners) fn()
  cleanupDomListeners = []
}

function startPassiveCollectors() {
  if (collectorsStarted || typeof window === 'undefined' || !hasAnalyticsConsent()) return
  if (isInternalAdminPath(window.location.pathname)) return
  collectorsStarted = true

  entryPath = cleanPathName()
  currentPath = entryPath
  pageEnteredAt = Date.now()
  lastActiveAt = Date.now()
  ensureIdentities()
  captureInitialAttribution()

  fetch('/api/analytics/config')
    .then((r) => {
      if (r.status === 404 || r.status === 405) {
        batchEndpointSupported = false
        return null
      }
      if (r.ok) {
        batchEndpointSupported = true
        return r.json()
      }
      return null
    })
    .then((cfg: { sessionReplayEnabled?: boolean; collectHeatmaps?: boolean } | null) => {
      if (cfg) {
        if (typeof cfg.sessionReplayEnabled === 'boolean') serverReplayEnabled = cfg.sessionReplayEnabled
        if (typeof cfg.collectHeatmaps === 'boolean') serverHeatmapsEnabled = cfg.collectHeatmaps
      }
    })
    .catch(() => {})

  dwellTickTimer = window.setInterval(() => {
    const now = Date.now()
    if (document.visibilityState === 'visible' && now - lastActiveAt <= 30_000) {
      activePageDwellMs += 1000
      sessionEngagedDeltaMs += 1000
      checkArticleCompletion()
    }
  }, 1000)

  flushTimer = window.setInterval(() => {
    flushAnalyticsBatch(false)
  }, 4500)

  const touchActivity = () => {
    lastActiveAt = Date.now()
  }

  let scrollRaf = 0
  const onScroll = () => {
    touchActivity()
    if (scrollRaf) return
    scrollRaf = window.requestAnimationFrame(() => {
      scrollRaf = 0
      const pct = getCurrentScrollPct()
      if (pct > maxPageScrollPct) maxPageScrollPct = pct
      if (pct > maxSessionScrollPct) maxSessionScrollPct = pct

      for (const m of [25, 50, 75, 90, 100]) {
        if (pct >= m && !firedScrollMilestones.has(m)) {
          firedScrollMilestones.add(m)
          queueEvent({
            event: 'scroll_depth',
            path: currentPath,
            label: `${m}%`,
            category: 'engagement',
            scrollPct: m,
          })
        }
      }
      checkArticleCompletion()

      const now = Date.now()
      const sy = Math.round(window.scrollY || 0)
      if (now - lastScrollFrameAt >= 480 || Math.abs(sy - lastScrollFrameY) >= 160) {
        lastScrollFrameAt = now
        lastScrollFrameY = sy
        const maxSy = Math.max(0, (document.documentElement.scrollHeight || 0) - (window.innerHeight || 0))
        addReplayFrame({
          type: 'scroll',
          path: currentPath,
          scrollY: sy,
          maxScrollY: maxSy,
          viewportW: window.innerWidth,
          viewportH: window.innerHeight,
        })
      }
    })
  }

  const onClick = (e: MouseEvent) => {
    touchActivity()
    if (!hasAnalyticsConsent() || isInternalAdminPath(window.location.pathname)) return
    const target = e.target as Element | null
    if (!target) return

    const viewW = Math.max(1, window.innerWidth || 1)
    const viewH = Math.max(1, window.innerHeight || 1)
    const docH = Math.max(viewH, document.documentElement.scrollHeight || viewH)
    const xPct = Math.min(100, Math.max(0, (e.clientX / viewW) * 100))
    const yPct = Math.min(100, Math.max(0, (((e.clientY + (window.scrollY || 0)) / docH) * 100)))
    const section = getEnclosingSection(target)
    const selector = getSafeSelector(target)
    const interactive = target.closest('a, button, summary, [role="button"], input, select, textarea, label, [tabindex="0"]')
    const targetText = getSafeTargetText(interactive || target)

    // External link & file download checks
    const anchor = target.closest('a') as HTMLAnchorElement | null
    if (anchor && anchor.href) {
      try {
        const url = new URL(anchor.href, window.location.href)
        const lowerPath = url.pathname.toLowerCase()
        if (/\.(pdf|zip|csv|docx?|xlsx?|pptx?)$/.test(lowerPath)) {
          queueEvent({
            event: 'file_download',
            path: currentPath,
            section,
            label: url.pathname.slice(-100),
            category: 'download',
            targetSelector: selector,
            targetText,
          })
        } else if (url.hostname && url.hostname !== window.location.hostname && url.protocol.startsWith('http')) {
          queueEvent({
            event: 'external_click',
            path: currentPath,
            section,
            label: `${url.hostname}${url.pathname}`.slice(0, 110),
            category: 'outbound',
            targetSelector: selector,
            targetText,
          })
        }
      } catch {
        // Ignore malformed anchor href
      }
    }

    // Rage click detection (3+ clicks within 42px inside 1200ms)
    const now = Date.now()
    while (recentClicks.length > 0 && now - recentClicks[0].ts > 1200) {
      recentClicks.shift()
    }
    recentClicks.push({ x: e.clientX, y: e.clientY, ts: now })
    const cluster = recentClicks.filter((c) => Math.hypot(c.x - e.clientX, c.y - e.clientY) <= 42)
    const isRageClick = cluster.length >= 3
    const isDeadClick = !interactive && window.getComputedStyle(target).cursor !== 'pointer'

    if (serverHeatmapsEnabled || isRageClick || isDeadClick || interactive) {
      queueEvent({
        event: isRageClick ? 'rage_click' : isDeadClick ? 'dead_click' : 'ui_click',
        path: currentPath,
        section,
        label: targetText || selector,
        category: 'interaction',
        targetSelector: selector,
        targetText,
        xPct,
        yPct,
        isDeadClick,
        isRageClick,
      })
    }

    addReplayFrame({
      type: isRageClick ? 'rage_click' : isDeadClick ? 'dead_click' : 'click',
      path: currentPath,
      section,
      label: targetText || selector,
      xPct,
      yPct: Math.min(100, Math.max(0, (e.clientY / viewH) * 100)),
      viewportW: viewW,
      viewportH: viewH,
      scrollY: Math.round(window.scrollY || 0),
    })
  }

  // CTA Hesitation detection
  let ctaHoverTimer: number | null = null
  let ctaHoverEl: Element | null = null
  let ctaHoverStart = 0

  const onPointerOver = (e: PointerEvent) => {
    touchActivity()
    const target = (e.target as Element | null)?.closest('.ent-pill-primary, .hero-primary-cta, .ent-channel-card, .ent-form-submit')
    if (!target || target === ctaHoverEl) return
    ctaHoverEl = target
    ctaHoverStart = Date.now()
    if (ctaHoverTimer) window.clearTimeout(ctaHoverTimer)
    ctaHoverTimer = window.setTimeout(() => {
      if (ctaHoverEl === target && hasAnalyticsConsent()) {
        const hoverLabel = getSafeTargetText(target) || getSafeSelector(target)
        queueEvent({
          event: 'cta_hesitation',
          path: currentPath,
          section: getEnclosingSection(target),
          label: hoverLabel,
          category: 'cta',
          targetSelector: getSafeSelector(target),
          targetText: hoverLabel,
          durationMs: Date.now() - ctaHoverStart,
        })
      }
    }, 950)
  }

  const onPointerOut = (e: PointerEvent) => {
    if (!ctaHoverEl) return
    const left = (e.target as Element | null)?.closest('.ent-pill-primary, .hero-primary-cta, .ent-channel-card, .ent-form-submit')
    if (left === ctaHoverEl) {
      if (ctaHoverTimer) window.clearTimeout(ctaHoverTimer)
      ctaHoverTimer = null
      ctaHoverEl = null
    }
  }

  const onVisibilityOrHide = () => {
    if (document.visibilityState === 'hidden') {
      flushActiveSections()
      if (activePageDwellMs >= 500) {
        queueEvent({
          event: 'page_leave',
          path: currentPath,
          durationMs: activePageDwellMs,
          scrollPct: maxPageScrollPct,
          category: 'navigation',
        })
        activePageDwellMs = 0
      }
      flushAnalyticsBatch(true)
    }
  }

  const onResize = () => {
    addReplayFrame({
      type: 'resize',
      path: currentPath,
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
    })
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('click', onClick, { capture: true })
  document.addEventListener('pointerover', onPointerOver, { passive: true })
  document.addEventListener('pointerout', onPointerOut, { passive: true })
  document.addEventListener('pointermove', touchActivity, { passive: true })
  document.addEventListener('keydown', touchActivity, { passive: true })
  document.addEventListener('visibilitychange', onVisibilityOrHide)
  window.addEventListener('pagehide', onVisibilityOrHide)
  window.addEventListener('resize', onResize, { passive: true })

  cleanupDomListeners = [
    () => window.removeEventListener('scroll', onScroll),
    () => document.removeEventListener('click', onClick, { capture: true }),
    () => document.removeEventListener('pointerover', onPointerOver),
    () => document.removeEventListener('pointerout', onPointerOut),
    () => document.removeEventListener('pointermove', touchActivity),
    () => document.removeEventListener('keydown', touchActivity),
    () => document.removeEventListener('visibilitychange', onVisibilityOrHide),
    () => window.removeEventListener('pagehide', onVisibilityOrHide),
    () => window.removeEventListener('resize', onResize),
    () => {
      if (ctaHoverTimer) window.clearTimeout(ctaHoverTimer)
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf)
    },
  ]

  window.setTimeout(() => observePageSections(), 250)
}

export function initConsentAwareAnalytics() {
  if (analyticsInitialised || typeof window === 'undefined') return
  analyticsInitialised = true

  const initialState = getConsentState()
  if (GA_MEASUREMENT_ID) {
    syncGoogleConsentMode(initialState, true)
    if (!initialState.decided || !initialState.analytics) {
      window[`ga-disable-${GA_MEASUREMENT_ID}`] = true
    }
  }

  if (hasAnalyticsConsent()) {
    ensureExternalAnalyticsLoaded()
    startPassiveCollectors()
  }

  subscribeConsent((nextState) => {
    syncGoogleConsentMode(nextState, false)
    if (nextState.decided && nextState.analytics) {
      const wasStarted = collectorsStarted
      ensureExternalAnalyticsLoaded()
      startPassiveCollectors()
      if (!wasStarted && !isInternalAdminPath(window.location.pathname)) {
        const landingPath = lastObservedRoutePath || cleanPathName()
        currentPath = landingPath
        pageEnteredAt = Date.now()
        maxPageScrollPct = getCurrentScrollPct()
        maxSessionScrollPct = Math.max(maxSessionScrollPct, maxPageScrollPct)
        trackEvent('page_view', { path: landingPath })
        addReplayFrame({
          type: 'nav',
          path: landingPath,
          viewportW: window.innerWidth,
          viewportH: window.innerHeight,
        })
        if (pendingContextOnConsent && pendingContextOnConsent.path === landingPath) {
          const ctx = pendingContextOnConsent
          pendingContextOnConsent = null
          trackEvent(ctx.event, ctx.options)
        }
        window.setTimeout(() => flushAnalyticsBatch(false), 350)
      }
    } else {
      teardownAnalyticsOnWithdrawal()
    }
  })
}

export function trackRouteTransition(nextPathname: string) {
  if (typeof window === 'undefined') return
  const nextClean = cleanPathName(nextPathname)
  lastObservedRoutePath = nextClean
  if (pendingContextOnConsent && pendingContextOnConsent.path !== nextClean) {
    pendingContextOnConsent = null
  }
  if (!hasAnalyticsConsent()) return
  if (isInternalAdminPath(nextClean)) {
    stopPassiveCollectors()
    return
  }

  startPassiveCollectors()

  // Close previous route's dwell & section observations cleanly
  if (currentPath && currentPath !== nextClean && activePageDwellMs >= 400) {
    flushActiveSections()
    queueEvent({
      event: 'page_leave',
      path: currentPath,
      durationMs: activePageDwellMs,
      scrollPct: maxPageScrollPct,
      category: 'navigation',
    })
  }

  currentPath = nextClean
  pageEnteredAt = Date.now()
  activePageDwellMs = 0
  maxPageScrollPct = getCurrentScrollPct()
  firedScrollMilestones.clear()
  articleTrackContext = null

  trackEvent('page_view', { path: nextClean })
  addReplayFrame({
    type: 'nav',
    path: nextClean,
    viewportW: window.innerWidth,
    viewportH: window.innerHeight,
  })
  window.setTimeout(() => observePageSections(), 350)
}

export function getAnalyticsRuntimeStatus() {
  return {
    firstPartyEnabled: true,
    plausibleConfigured: Boolean(PLAUSIBLE_DOMAIN),
    gaConfigured: Boolean(GA_MEASUREMENT_ID),
    clarityConfigured: Boolean(CLARITY_PROJECT_ID),
  }
}

export function trackEvent(event: AnalyticsEventName, options?: TrackEventOptions) {
  if (typeof window === 'undefined') return
  const path = cleanPathName(options?.path || window.location.pathname)
  if (isInternalAdminPath(path)) return

  if (!hasAnalyticsConsent()) {
    if (event === 'service_explore' || event === 'article_view') {
      pendingContextOnConsent = { event, path, options }
    }
    return
  }

  ensureExternalAnalyticsLoaded()
  startPassiveCollectors()

  // Client-side deduplication for rapid duplicate views
  if (event === 'page_view' || event === 'article_view') {
    const dedupKey = `${event}:${path}:${options?.articleSlug || ''}`
    const prevTs = recentNavSent.get(dedupKey) || 0
    const now = Date.now()
    if (now - prevTs < 1500) return
    recentNavSent.set(dedupKey, now)
  }

  const label = (options?.label || '').slice(0, 120)
  const category = (options?.category || '').slice(0, 60)

  queueEvent({
    event,
    path,
    label,
    category,
    section: options?.section || '',
    targetSelector: options?.targetSelector || '',
    targetText: options?.targetText || '',
    capabilitySlug: options?.capabilitySlug || '',
    articleSlug: options?.articleSlug || '',
    searchQuery: options?.searchQuery || '',
    locale: options?.locale || '',
    scrollPct: options?.scrollPct ?? maxPageScrollPct,
    durationMs: options?.durationMs ?? (event === 'page_leave' ? Date.now() - pageEnteredAt : 0),
    xPct: options?.xPct ?? null,
    yPct: options?.yPct ?? null,
    isDeadClick: options?.isDeadClick,
    isRageClick: options?.isRageClick,
    metadata: options?.metadata,
  })

  if (
    event === 'enquiry_submit' ||
    event === 'form_abandon' ||
    event === 'file_download' ||
    event === 'external_click' ||
    event === 'language_change'
  ) {
    flushAnalyticsBatch(true)
  }

  const plausible = (window as unknown as { plausible?: (ev: string, opts?: unknown) => void }).plausible
  if (typeof plausible === 'function') {
    plausible(event, { props: { label, category } })
  }

  if (GA_MEASUREMENT_ID && typeof window.gtag === 'function') {
    window.gtag('event', event, {
      event_category: category || undefined,
      event_label: label || undefined,
      page_path: path,
    })
  }
}
