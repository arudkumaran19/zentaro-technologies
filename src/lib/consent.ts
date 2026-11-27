export interface ConsentState {
  decided: boolean
  necessary: true
  analytics: boolean
  updatedAt: string
  version: number
}

const CONSENT_STORAGE_KEY = 'zentaro_consent_v1'
const LEGACY_ANALYTICS_KEY = 'zentaro_cookie_analytics'
const CONSENT_VERSION = 1

type Listener = (state: ConsentState) => void
const listeners = new Set<Listener>()
const modalListeners = new Set<() => void>()

export function getConsentState(): ConsentState {
  if (typeof window === 'undefined') {
    return { decided: false, necessary: true, analytics: false, updatedAt: '', version: CONSENT_VERSION }
  }
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ConsentState>
      return {
        decided: Boolean(parsed.decided),
        necessary: true,
        analytics: Boolean(parsed.analytics),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
        version: Number(parsed.version ?? CONSENT_VERSION),
      }
    }
    const legacy = localStorage.getItem(LEGACY_ANALYTICS_KEY)
    if (legacy === 'true' || legacy === 'false') {
      return {
        decided: true,
        necessary: true,
        analytics: legacy === 'true',
        updatedAt: '',
        version: CONSENT_VERSION,
      }
    }
  } catch {
    // Storage restricted (e.g. private mode)
  }
  return { decided: false, necessary: true, analytics: false, updatedAt: '', version: CONSENT_VERSION }
}

export function saveConsentState(analytics: boolean): ConsentState {
  const next: ConsentState = {
    decided: true,
    necessary: true,
    analytics,
    updatedAt: new Date().toISOString(),
    version: CONSENT_VERSION,
  }
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next))
    localStorage.setItem(LEGACY_ANALYTICS_KEY, String(analytics))
  } catch {
    // Storage restricted
  }
  listeners.forEach((fn) => fn(next))
  return next
}

export function hasAnalyticsConsent(): boolean {
  const state = getConsentState()
  return state.decided && state.analytics
}

export function subscribeConsent(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function openConsentPreferences() {
  modalListeners.forEach((fn) => fn())
}

export function subscribeConsentModal(fn: () => void): () => void {
  modalListeners.add(fn)
  return () => modalListeners.delete(fn)
}

