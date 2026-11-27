import {
  getConsentState,
  hasAnalyticsConsent,
  subscribeConsent,
  type ConsentState,
} from './consent'

export type AnalyticsEventName =
  | 'page_view'
  | 'service_explore'
  | 'cta_click'
  | 'enquiry_submit'
  | 'contact_interaction'
  | 'article_view'
  | 'nav_engagement'

const PLAUSIBLE_DOMAIN = import.meta.env.VITE_PLAUSIBLE_DOMAIN?.trim() || ''
const GA_MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim() || ''

let analyticsInitialised = false
let externalLoaded = false

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    [key: `ga-disable-${string}`]: boolean | undefined
  }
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
    .filter((name) => name === '_ga' || name.startsWith('_ga_') || name === '_gid' || name.startsWith('_gat'))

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

  if (GA_MEASUREMENT_ID) {
    window[`ga-disable-${GA_MEASUREMENT_ID}`] = true
  }

  const injectedScripts = document.querySelectorAll('script[data-zentaro-analytics="true"]')
  injectedScripts.forEach((node) => node.remove())
  externalLoaded = false

  expireClientAnalyticsCookies()
}

function ensureExternalAnalyticsLoaded() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  if (!hasAnalyticsConsent()) return

  if (GA_MEASUREMENT_ID) {
    window[`ga-disable-${GA_MEASUREMENT_ID}`] = false
  }

  if (externalLoaded) return
  if (!PLAUSIBLE_DOMAIN && !GA_MEASUREMENT_ID) return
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
  }

  subscribeConsent((nextState) => {
    syncGoogleConsentMode(nextState, false)
    if (nextState.decided && nextState.analytics) {
      ensureExternalAnalyticsLoaded()
    } else {
      teardownAnalyticsOnWithdrawal()
    }
  })
}

export function getAnalyticsRuntimeStatus() {
  return {
    firstPartyEnabled: true,
    plausibleConfigured: Boolean(PLAUSIBLE_DOMAIN),
    gaConfigured: Boolean(GA_MEASUREMENT_ID),
  }
}

export function trackEvent(
  event: AnalyticsEventName,
  options?: { path?: string; label?: string; category?: string },
) {
  if (typeof window === 'undefined') return
  if (!hasAnalyticsConsent()) return

  ensureExternalAnalyticsLoaded()

  const path = (options?.path || window.location.pathname || '/').split('?')[0].slice(0, 180)
  const label = (options?.label || '').slice(0, 100)
  const category = (options?.category || '').slice(0, 60)

  try {
    void fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, path, label, category }),
      keepalive: true,
    }).catch(() => {
      // Silently ignore network issues for telemetry
    })
  } catch {
    // Ignore sync errors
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
