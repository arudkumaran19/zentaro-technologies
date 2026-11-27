import { siteConfig } from '../config/site'
import { hasAnalyticsConsent, subscribeConsent } from './consent'

export type AnalyticsEventName =
  | 'page_view'
  | 'service_explore'
  | 'cta_click'
  | 'enquiry_submit'
  | 'contact_interaction'
  | 'article_view'
  | 'nav_engagement'

export interface AnalyticsPayload {
  event: AnalyticsEventName
  path: string
  label?: string
  category?: string
}

let externalInitialized = false

function loadExternalProviderIfConfigured() {
  if (externalInitialized || !hasAnalyticsConsent() || typeof document === 'undefined') return
  const plausibleDomain = siteConfig.analytics.plausibleDomain.trim()
  if (plausibleDomain && !document.querySelector('script[data-zentaro-analytics="plausible"]')) {
    const script = document.createElement('script')
    script.defer = true
    script.dataset.domain = plausibleDomain
    script.dataset.zentaroAnalytics = 'plausible'
    script.src = 'https://plausible.io/js/script.js'
    document.head.appendChild(script)
  }

  const gaId = siteConfig.analytics.gaMeasurementId.trim()
  if (/^G-[A-Z0-9]+$/i.test(gaId) && !document.querySelector('script[data-zentaro-analytics="ga"]')) {
    const script = document.createElement('script')
    script.async = true
    script.dataset.zentaroAnalytics = 'ga'
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`
    document.head.appendChild(script)
    const win = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
    win.dataLayer = win.dataLayer || []
    win.gtag = function gtag(...args: unknown[]) {
      win.dataLayer!.push(args)
    }
    win.gtag('js', new Date())
    win.gtag('config', gaId, { anonymize_ip: true })
  }
  externalInitialized = true
}

if (typeof window !== 'undefined') {
  subscribeConsent((state) => {
    if (state.decided && state.analytics) {
      loadExternalProviderIfConfigured()
    }
  })
}

export function trackEvent(event: AnalyticsEventName, details?: { path?: string; label?: string; category?: string }) {
  if (typeof window === 'undefined' || !hasAnalyticsConsent()) return
  loadExternalProviderIfConfigured()

  // Strip query parameters and personal identifiers before recording telemetry
  const cleanPath = (details?.path ?? window.location.pathname).split('?')[0].slice(0, 180)
  const cleanLabel = (details?.label ?? '').slice(0, 100)
  const cleanCategory = (details?.category ?? '').slice(0, 60)

  const body = JSON.stringify({
    event,
    path: cleanPath || '/',
    label: cleanLabel,
    category: cleanCategory,
  })

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' })
      navigator.sendBeacon('/api/analytics', blob)
    } else {
      void fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      })
    }
  } catch {
    // Telemetry must never interrupt user interactions
  }

  const win = window as unknown as {
    plausible?: (name: string, opts?: { props?: Record<string, string> }) => void
    gtag?: (...args: unknown[]) => void
  }
  win.plausible?.(event, { props: { path: cleanPath, label: cleanLabel, category: cleanCategory } })
  if (siteConfig.analytics.gaMeasurementId && win.gtag) {
    win.gtag('event', event, {
      page_path: cleanPath,
      event_category: cleanCategory || 'engagement',
      event_label: cleanLabel || undefined,
    })
  }
}

