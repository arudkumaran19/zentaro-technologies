import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, Shield, SlidersHorizontal, X } from 'lucide-react'
import { useI18n } from '../../i18n/I18nContext'
import { enBundle } from '../../i18n/bundles/en'
import { COOKIE_INVENTORY, type CookieInventoryRow } from '../../data/legalCompliance'
import { cmsApi } from '../../lib/api'
import {
  acceptAllConsent,
  getConsentState,
  POLICY_VERSION,
  rejectNonEssentialConsent,
  saveConsentPreferences,
  subscribeConsent,
  subscribeConsentModal,
  syncExpectedPolicyVersion,
} from '../../lib/consent'
import { EASE_UI, pauseSmoothScroll } from '../../lib/motion'

type CategoryKey = CookieInventoryRow['category']

const CATEGORY_ORDER: CategoryKey[] = [
  'Strictly Necessary',
  'Functional',
  'Analytics & Performance',
  'Advertising & Targeting',
]

export default function CookieConsentBanner() {
  const reducedMotion = Boolean(useReducedMotion())
  const { bundle, localizePath } = useI18n()
  const fallbackCookie = enBundle.ui.cookie
  const c = { ...fallbackCookie, ...bundle.ui.cookie }
  const modalTitleId = useId()
  const modalDescId = useId()
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const [consent, setConsent] = useState(() => getConsentState())
  const [modalOpen, setModalOpen] = useState(false)
  const [functionalDraft, setFunctionalDraft] = useState(() => getConsentState().functional)
  const [analyticsDraft, setAnalyticsDraft] = useState(() => getConsentState().analytics)
  const [advertisingDraft, setAdvertisingDraft] = useState(() => getConsentState().advertising)
  const [savedNotice, setSavedNotice] = useState('')
  const [expandedInspect, setExpandedInspect] = useState<Set<CategoryKey>>(() => new Set())
  const [cookieItems, setCookieItems] = useState<CookieInventoryRow[]>(COOKIE_INVENTORY)
  const [activePolicyVer, setActivePolicyVer] = useState<string>(POLICY_VERSION)

  useEffect(() => {
    cmsApi
      .getConsentConfig?.()
      .then((res) => {
        if (res?.policyVersion) {
          setActivePolicyVer(res.policyVersion)
          syncExpectedPolicyVersion(res.policyVersion)
        }
        if (Array.isArray(res?.cookieInventory) && res.cookieInventory.length > 0) {
          setCookieItems(
            res.cookieInventory.map((item) => ({
              name: item.name,
              provider: item.provider,
              purpose: item.purpose,
              category: item.category,
              storageType: item.storage_type,
              duration: item.duration,
              domain: item.domain,
              consentRequirement: item.consent_requirement,
            })),
          )
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const unsubState = subscribeConsent((next) => {
      setConsent(next)
      setFunctionalDraft(next.functional)
      setAnalyticsDraft(next.analytics)
      setAdvertisingDraft(next.advertising)
    })
    const unsubModal = subscribeConsentModal(() => {
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        previousFocusRef.current = document.activeElement
      }
      const latest = getConsentState()
      setFunctionalDraft(latest.decided ? latest.functional : false)
      setAnalyticsDraft(latest.decided ? latest.analytics : false)
      setAdvertisingDraft(latest.decided ? latest.advertising : false)
      setSavedNotice('')
      setModalOpen(true)
    })
    return () => {
      unsubState()
      unsubModal()
    }
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const bannerVisible = (!consent.decided || consent.needsRenewal) && !modalOpen
    document.documentElement.dataset.consentBanner = bannerVisible ? 'open' : 'closed'
    return () => {
      document.documentElement.dataset.consentBanner = 'closed'
    }
  }, [consent.decided, consent.needsRenewal, modalOpen])

  useEffect(() => {
    if (!modalOpen || typeof document === 'undefined') return

    const htmlEl = document.documentElement
    const bodyEl = document.body
    const prevHtmlOverflow = htmlEl.style.overflow
    const prevBodyOverflow = bodyEl.style.overflow
    const prevBodyPaddingRight = bodyEl.style.paddingRight
    const scrollbarWidth = Math.max(0, window.innerWidth - htmlEl.clientWidth)

    pauseSmoothScroll(true)
    htmlEl.style.overflow = 'hidden'
    bodyEl.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      bodyEl.style.paddingRight = `${scrollbarWidth}px`
    }

    const timer = window.setTimeout(() => closeButtonRef.current?.focus({ preventScroll: true }), 40)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setModalOpen(false)
        return
      }
      if (event.key === 'Tab' && modalRef.current) {
        const focusables = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null || el === document.activeElement)
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
      htmlEl.style.overflow = prevHtmlOverflow
      bodyEl.style.overflow = prevBodyOverflow
      bodyEl.style.paddingRight = prevBodyPaddingRight
      pauseSmoothScroll(false)
      window.setTimeout(() => previousFocusRef.current?.focus?.({ preventScroll: true }), 10)
    }
  }, [modalOpen])

  const groupedCookies = useMemo(() => {
    const map = new Map<CategoryKey, CookieInventoryRow[]>()
    for (const cat of CATEGORY_ORDER) map.set(cat, [])
    for (const row of cookieItems) {
      const list = map.get(row.category) ?? []
      list.push(row)
      map.set(row.category, list)
    }
    return map
  }, [cookieItems])

  const toggleInspectCategory = (cat: CategoryKey) => {
    setExpandedInspect((prev) => {
      const next = new Set(prev)
      if (next.has(cat)) next.delete(cat)
      else next.add(cat)
      return next
    })
  }

  const openPreferencesModal = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement
    }
    const latest = getConsentState()
    setFunctionalDraft(latest.decided ? latest.functional : false)
    setAnalyticsDraft(latest.decided ? latest.analytics : false)
    setAdvertisingDraft(latest.decided ? latest.advertising : false)
    setSavedNotice('')
    setModalOpen(true)
  }

  const handleAcceptAll = () => {
    acceptAllConsent()
    setModalOpen(false)
  }

  const handleRejectNonEssential = () => {
    rejectNonEssentialConsent()
    setModalOpen(false)
  }

  const handleSaveCustom = () => {
    saveConsentPreferences(
      {
        functional: functionalDraft,
        analytics: analyticsDraft,
        advertising: advertisingDraft,
      },
      'save_custom',
    )
    setSavedNotice(c.savedNotice)
    window.setTimeout(() => {
      setSavedNotice('')
      setModalOpen(false)
    }, 550)
  }

  const bannerTitle = consent.needsRenewal && c.renewalTitle ? c.renewalTitle : c.title
  const bannerDescription = consent.needsRenewal && c.renewalDesc ? c.renewalDesc : c.bannerDesc

  const renderCategoryInspector = (cat: CategoryKey) => {
    const rows = groupedCookies.get(cat) ?? []
    const isExpanded = expandedInspect.has(cat)
    if (rows.length === 0) return null
    return (
      <div className="ent-consent-inspect-wrap">
        <button
          type="button"
          className="ent-consent-inspect-trigger"
          aria-expanded={isExpanded}
          onClick={() => toggleInspectCategory(cat)}
        >
          <span>Inspect {rows.length} declared item(s)</span>
          <ChevronDown size={13} className={isExpanded ? 'open' : ''} aria-hidden="true" />
        </button>
        {isExpanded && (
          <ul className="ent-consent-inspect-list">
            {rows.map((item) => (
              <li key={item.name}>
                <div className="ent-consent-inspect-top">
                  <code>{item.name}</code>
                  <span className="mono-text">{item.storageType}</span>
                </div>
                <p>{item.purpose}</p>
                <small>
                  <strong>Provider:</strong> {item.provider} · <strong>Duration:</strong> {item.duration}
                </small>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <>
      <AnimatePresence>
        {!consent.decided && !modalOpen && (
          <motion.aside
            className="ent-consent-banner"
            data-lenis-prevent="true"
            role="region"
            aria-label={c.regionAria}
            initial={reducedMotion ? false : { opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.24, ease: EASE_UI }}
          >
            <div className="ent-consent-copy">
              <div className="ent-consent-head">
                <div className="ent-consent-title">
                  <Shield size={13} aria-hidden="true" />
                  <strong>{bannerTitle}</strong>
                </div>
                <div className="ent-consent-links">
                  <Link to={localizePath('/privacy-policy')}>{c.privacyPolicy}</Link>
                  <span aria-hidden="true">·</span>
                  <Link to={localizePath('/cookie-policy')}>{c.cookiePolicy}</Link>
                </div>
              </div>
              <p>{bannerDescription}</p>
            </div>
            <div className="ent-consent-actions">
              <button
                type="button"
                className="ent-consent-btn equal-choice secondary"
                onClick={handleRejectNonEssential}
              >
                {c.rejectNonEssential}
              </button>
              <button
                type="button"
                className="ent-consent-btn equal-choice primary"
                onClick={handleAcceptAll}
              >
                {c.acceptAll}
              </button>
              <button
                type="button"
                className="ent-consent-btn subtle ent-consent-customise-btn"
                onClick={openPreferencesModal}
              >
                <SlidersHorizontal size={12} aria-hidden="true" />
                {c.customise}
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {modalOpen && (
          <motion.div
            className="ent-modal-backdrop"
            data-lenis-prevent="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
            aria-describedby={modalDescId}
            onClick={() => setModalOpen(false)}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_UI }}
          >
            <motion.div
              ref={modalRef}
              className="ent-consent-modal"
              data-lenis-prevent="true"
              onClick={(e) => e.stopPropagation()}
              initial={reducedMotion ? false : { opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, scale: 0.98, y: 8 }}
              transition={{ duration: 0.22, ease: EASE_UI }}
            >
              <div className="ent-modal-header">
                <div>
                  <h2 id={modalTitleId}>{c.modalTitle}</h2>
                  <p className="mono-text ent-consent-version-tag">
                    {c.policyVersionLabel}: {activePolicyVer}
                    {consent.updatedAt ? ` · Saved ${new Date(consent.updatedAt).toLocaleDateString()}` : ''}
                    {consent.expiresAt ? ` · Renews ${new Date(consent.expiresAt).toLocaleDateString()}` : ''}
                  </p>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label={c.closeAria}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <div className="ent-modal-scroll-body" data-lenis-prevent="true">
                <p id={modalDescId} className="ent-modal-desc">
                  {c.modalDesc}
                </p>

                <div className="ent-consent-categories">
                  <div className="ent-consent-option locked">
                    <div className="ent-consent-option-main">
                      <strong>A. {c.strictTitle}</strong>
                      <p>{c.strictDesc}</p>
                      {renderCategoryInspector('Strictly Necessary')}
                    </div>
                    <span className="ent-always-on mono-text">{c.alwaysActive}</span>
                  </div>

                  <div className="ent-consent-option toggle">
                    <div className="ent-consent-option-main">
                      <label htmlFor="consent-toggle-functional" className="ent-consent-option-label">
                        <strong>B. {c.functionalTitle}</strong>
                      </label>
                      <p>{c.functionalDesc}</p>
                      {renderCategoryInspector('Functional')}
                    </div>
                    <label className="ent-toggle-wrap" htmlFor="consent-toggle-functional">
                      <input
                        id="consent-toggle-functional"
                        type="checkbox"
                        checked={functionalDraft}
                        onChange={(e) => setFunctionalDraft(e.target.checked)}
                        aria-label={c.functionalTitle}
                      />
                      <span className="mono-text ent-toggle-state">
                        {functionalDraft ? c.statusEnabled : c.statusDisabled}
                      </span>
                    </label>
                  </div>

                  <div className="ent-consent-option toggle">
                    <div className="ent-consent-option-main">
                      <label htmlFor="consent-toggle-analytics" className="ent-consent-option-label">
                        <strong>C. {c.analyticsTitle}</strong>
                      </label>
                      <p>{c.analyticsDesc}</p>
                      {renderCategoryInspector('Analytics & Performance')}
                    </div>
                    <label className="ent-toggle-wrap" htmlFor="consent-toggle-analytics">
                      <input
                        id="consent-toggle-analytics"
                        type="checkbox"
                        checked={analyticsDraft}
                        onChange={(e) => setAnalyticsDraft(e.target.checked)}
                        aria-label={c.analyticsTitle}
                      />
                      <span className="mono-text ent-toggle-state">
                        {analyticsDraft ? c.statusEnabled : c.statusDisabled}
                      </span>
                    </label>
                  </div>

                  <div className="ent-consent-option toggle">
                    <div className="ent-consent-option-main">
                      <label htmlFor="consent-toggle-advertising" className="ent-consent-option-label">
                        <strong>D. {c.advertisingTitle}</strong>
                      </label>
                      <p>{c.advertisingDesc}</p>
                      <p className="ent-consent-none-note">{c.advertisingNoneNote}</p>
                    </div>
                    <label className="ent-toggle-wrap" htmlFor="consent-toggle-advertising">
                      <input
                        id="consent-toggle-advertising"
                        type="checkbox"
                        checked={advertisingDraft}
                        onChange={(e) => setAdvertisingDraft(e.target.checked)}
                        aria-label={c.advertisingTitle}
                      />
                      <span className="mono-text ent-toggle-state">
                        {advertisingDraft ? c.statusEnabled : c.statusDisabled}
                      </span>
                    </label>
                  </div>
                </div>

                <div className="ent-consent-modal-links">
                  <Link to={localizePath('/cookie-policy')} onClick={() => setModalOpen(false)}>
                    {c.cookiePolicy}
                  </Link>
                  <span aria-hidden="true">·</span>
                  <Link to={localizePath('/privacy-policy')} onClick={() => setModalOpen(false)}>
                    {c.privacyPolicy}
                  </Link>
                </div>
              </div>

              {savedNotice && (
                <p className="ent-saved-notice" role="status">
                  {savedNotice}
                </p>
              )}

              <div className="ent-modal-footer">
                <button
                  type="button"
                  className="ent-consent-btn equal-choice secondary"
                  onClick={handleRejectNonEssential}
                >
                  {c.rejectNonEssential}
                </button>
                <button
                  type="button"
                  className="ent-consent-btn equal-choice secondary"
                  onClick={handleSaveCustom}
                >
                  {c.savePreferences}
                </button>
                <button
                  type="button"
                  className="ent-consent-btn equal-choice primary"
                  onClick={handleAcceptAll}
                >
                  {c.acceptAll}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
