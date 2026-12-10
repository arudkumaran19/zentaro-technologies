export const CONSENT_STORAGE_KEY = 'zentaro_consent_v1'
export const LEGACY_ANALYTICS_KEY = 'zentaro_cookie_analytics'
export const CONSENT_VERSION = 3
export const POLICY_VERSION = '2026-12-10'
export const CONSENT_RENEWAL_DAYS = 180

export type ConsentAction =
  | 'accept_all'
  | 'reject_non_essential'
  | 'save_custom'
  | 'withdraw'

export interface ConsentCategories {
  necessary: true
  functional: boolean
  analytics: boolean
  advertising: boolean
}

export interface ConsentState extends ConsentCategories {
  decided: boolean
  needsRenewal: boolean
  consentId: string
  updatedAt: string | null
  expiresAt: string | null
  version: number
  policyVersion: string
}

const DEFAULT_CONSENT: ConsentState = {
  decided: false,
  needsRenewal: false,
  consentId: '',
  necessary: true,
  functional: false,
  analytics: false,
  advertising: false,
  updatedAt: null,
  expiresAt: null,
  version: CONSENT_VERSION,
  policyVersion: POLICY_VERSION,
}

let activeExpectedPolicyVersion = POLICY_VERSION

function computeExpiryIso(fromIso: string): string {
  const baseMs = Date.parse(fromIso)
  const validStart = Number.isFinite(baseMs) ? baseMs : Date.now()
  return new Date(validStart + CONSENT_RENEWAL_DAYS * 24 * 60 * 60 * 1000).toISOString()
}

type ConsentListener = (state: ConsentState) => void
type ModalListener = () => void

const consentListeners = new Set<ConsentListener>()
const modalListeners = new Set<ModalListener>()

let memoryConsent: ConsentState = { ...DEFAULT_CONSENT }

function createNonIdentifyingConsentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return `consent-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function readRawStoredConsent(): ConsentState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ConsentState>
      const storedVersion = typeof parsed.version === 'number' ? parsed.version : 1
      const storedPolicyVersion = typeof parsed.policyVersion === 'string' ? parsed.policyVersion : ''
      const consentId =
        typeof parsed.consentId === 'string' && parsed.consentId.length >= 8
          ? parsed.consentId
          : createNonIdentifyingConsentId()

      // Material change or expiration check: if stored version/policy is older or expired, require fresh confirmation
      const rawUpdatedAt = typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null
      const rawExpiresAt = typeof parsed.expiresAt === 'string'
        ? parsed.expiresAt
        : rawUpdatedAt
          ? computeExpiryIso(rawUpdatedAt)
          : null
      const isExpired = rawExpiresAt ? Date.parse(rawExpiresAt) <= Date.now() : false

      if (storedVersion < CONSENT_VERSION || storedPolicyVersion !== activeExpectedPolicyVersion || isExpired) {
        return {
          decided: false,
          needsRenewal: Boolean(parsed.decided),
          consentId,
          necessary: true,
          functional: false,
          analytics: false,
          advertising: false,
          updatedAt: rawUpdatedAt,
          expiresAt: rawExpiresAt,
          version: storedVersion,
          policyVersion: storedPolicyVersion || 'legacy',
        }
      }

      return {
        decided: Boolean(parsed.decided),
        needsRenewal: false,
        consentId,
        necessary: true,
        functional: Boolean(parsed.functional),
        analytics: Boolean(parsed.analytics),
        advertising: Boolean(parsed.advertising),
        updatedAt: rawUpdatedAt,
        expiresAt: rawExpiresAt,
        version: CONSENT_VERSION,
        policyVersion: activeExpectedPolicyVersion,
      }
    }

    // Legacy boolean key migration: treat old analytics preference as needing v2 confirmation
    const legacy = window.localStorage.getItem(LEGACY_ANALYTICS_KEY)
    if (legacy === 'true' || legacy === 'false') {
      return {
        ...DEFAULT_CONSENT,
        needsRenewal: true,
        consentId: createNonIdentifyingConsentId(),
        version: 1,
        policyVersion: 'legacy',
      }
    }
  } catch {
    // Ignore storage access errors (private mode / locked storage)
  }
  return null
}

function notifyConsentListeners(state: ConsentState) {
  for (const listener of consentListeners) {
    listener(state)
  }
}

function postConsentAudit(state: ConsentState, action: ConsentAction) {
  if (typeof window === 'undefined' || !state.consentId) return
  try {
    void fetch('/api/consent-audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        consentId: state.consentId,
        policyVersion: state.policyVersion,
        functional: state.functional,
        analytics: state.analytics,
        advertising: state.advertising,
        action,
      }),
      keepalive: true,
    }).catch(() => {
      // Silently ignore audit network failure (e.g. static preview without backend)
    })
  } catch {
    // Ignore sync errors
  }
}

export function getConsentState(): ConsentState {
  const stored = readRawStoredConsent()
  if (stored) {
    memoryConsent = stored
    return stored
  }
  return memoryConsent
}

export function hasFunctionalConsent(): boolean {
  const state = getConsentState()
  return state.decided && state.functional
}

export function hasAnalyticsConsent(): boolean {
  const state = getConsentState()
  return state.decided && state.analytics
}

export function hasAdvertisingConsent(): boolean {
  const state = getConsentState()
  return state.decided && state.advertising
}

export function shouldShowConsentBanner(): boolean {
  const state = getConsentState()
  return !state.decided
}

export function syncExpectedPolicyVersion(serverPolicyVersion: string) {
  const clean = serverPolicyVersion.trim()
  if (!clean || clean === activeExpectedPolicyVersion) return
  activeExpectedPolicyVersion = clean
  const current = readRawStoredConsent()
  if (current) {
    memoryConsent = current
    notifyConsentListeners(current)
  }
}

export function saveConsentPreferences(
  prefs: {
    functional: boolean
    analytics: boolean
    advertising: boolean
  },
  action: ConsentAction = 'save_custom',
): ConsentState {
  const prev = getConsentState()
  const nowIso = new Date().toISOString()
  const next: ConsentState = {
    decided: true,
    needsRenewal: false,
    consentId: prev.consentId || createNonIdentifyingConsentId(),
    necessary: true,
    functional: Boolean(prefs.functional),
    analytics: Boolean(prefs.analytics),
    advertising: Boolean(prefs.advertising),
    updatedAt: nowIso,
    expiresAt: computeExpiryIso(nowIso),
    version: CONSENT_VERSION,
    policyVersion: activeExpectedPolicyVersion,
  }
  memoryConsent = next

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next))
      window.localStorage.removeItem(LEGACY_ANALYTICS_KEY)
    } catch {
      // Ignore storage write errors
    }
  }

  postConsentAudit(next, action)
  notifyConsentListeners(next)
  return next
}

export function acceptAllConsent(): ConsentState {
  return saveConsentPreferences(
    { functional: true, analytics: true, advertising: true },
    'accept_all',
  )
}

export function rejectNonEssentialConsent(): ConsentState {
  return saveConsentPreferences(
    { functional: false, analytics: false, advertising: false },
    'reject_non_essential',
  )
}

export function withdrawNonEssentialConsent(): ConsentState {
  return saveConsentPreferences(
    { functional: false, analytics: false, advertising: false },
    'withdraw',
  )
}

export function subscribeConsent(listener: ConsentListener): () => void {
  consentListeners.add(listener)
  return () => {
    consentListeners.delete(listener)
  }
}

export function openConsentPreferences() {
  for (const listener of modalListeners) {
    listener()
  }
}

export function subscribeConsentModal(listener: ModalListener): () => void {
  modalListeners.add(listener)
  return () => {
    modalListeners.delete(listener)
  }
}
