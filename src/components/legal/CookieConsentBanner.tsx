import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Shield, SlidersHorizontal, X } from 'lucide-react'
import { useI18n } from '../../i18n/I18nContext'
import { enBundle } from '../../i18n/bundles/en'
import {
  acceptAllConsent,
  getConsentState,
  POLICY_VERSION,
  rejectNonEssentialConsent,
  saveConsentPreferences,
  subscribeConsent,
  subscribeConsentModal,
} from '../../lib/consent'
import { EASE_UI, pauseSmoothScroll } from '../../lib/motion'

export default function CookieConsentBanner() {
  const reducedMotion = Boolean(useReducedMotion())
  const { bundle, localizePath } = useI18n()
  const fallbackCookie = enBundle.ui.cookie
  const c = { ...fallbackCookie, ...bundle.ui.cookie }
  const modalTitleId = useId()
  const modalDescId = useId()
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  const [consent, setConsent] = useState(() => getConsentState())
  const [modalOpen, setModalOpen] = useState(false)
  const [functionalDraft, setFunctionalDraft] = useState(() => getConsentState().functional)
  const [analyticsDraft, setAnalyticsDraft] = useState(() => getConsentState().analytics)
  const [advertisingDraft, setAdvertisingDraft] = useState(() => getConsentState().advertising)
  const [savedNotice, setSavedNotice] = useState('')

  useEffect(() => {
    const unsubState = subscribeConsent((next) => {
      setConsent(next)
      setFunctionalDraft(next.functional)
      setAnalyticsDraft(next.analytics)
      setAdvertisingDraft(next.advertising)
    })
    const unsubModal = subscribeConsentModal(() => {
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
    }
  }, [modalOpen])

  const openCustomise = () => {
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
              <div className="ent-consent-title">
                <Shield size={16} aria-hidden="true" />
                <strong>{bannerTitle}</strong>
              </div>
              <p>{bannerDescription}</p>
              <div className="ent-consent-links">
                <Link to={localizePath('/privacy')}>{c.privacyPolicy}</Link>
                <span aria-hidden="true">·</span>
                <Link to={localizePath('/cookies')}>{c.cookiePolicy}</Link>
              </div>
            </div>
            <div className="ent-consent-actions">
              <button
                type="button"
                className="ent-consent-btn subtle"
                onClick={openCustomise}
              >
                <SlidersHorizontal size={14} aria-hidden="true" /> {c.customise}
              </button>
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
                    {c.policyVersionLabel}: {POLICY_VERSION}
                    {consent.updatedAt ? ` · Saved ${new Date(consent.updatedAt).toLocaleDateString()}` : ''}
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

              <p id={modalDescId} className="ent-modal-desc">
                {c.modalDesc}
              </p>

              <div className="ent-consent-categories">
                <div className="ent-consent-option locked">
                  <div>
                    <strong>A. {c.strictTitle}</strong>
                    <p>{c.strictDesc}</p>
                  </div>
                  <span className="ent-always-on mono-text">{c.alwaysActive}</span>
                </div>

                <label className="ent-consent-option toggle" htmlFor="consent-toggle-functional">
                  <div>
                    <strong>B. {c.functionalTitle}</strong>
                    <p>{c.functionalDesc}</p>
                  </div>
                  <span className="ent-toggle-wrap">
                    <input
                      id="consent-toggle-functional"
                      type="checkbox"
                      checked={functionalDraft}
                      onChange={(e) => setFunctionalDraft(e.target.checked)}
                    />
                    <span className="mono-text ent-toggle-state">
                      {functionalDraft ? c.statusEnabled : c.statusDisabled}
                    </span>
                  </span>
                </label>

                <label className="ent-consent-option toggle" htmlFor="consent-toggle-analytics">
                  <div>
                    <strong>C. {c.analyticsTitle}</strong>
                    <p>{c.analyticsDesc}</p>
                  </div>
                  <span className="ent-toggle-wrap">
                    <input
                      id="consent-toggle-analytics"
                      type="checkbox"
                      checked={analyticsDraft}
                      onChange={(e) => setAnalyticsDraft(e.target.checked)}
                    />
                    <span className="mono-text ent-toggle-state">
                      {analyticsDraft ? c.statusEnabled : c.statusDisabled}
                    </span>
                  </span>
                </label>

                <label className="ent-consent-option toggle" htmlFor="consent-toggle-advertising">
                  <div>
                    <strong>D. {c.advertisingTitle}</strong>
                    <p>{c.advertisingDesc}</p>
                    <p className="ent-consent-none-note">{c.advertisingNoneNote}</p>
                  </div>
                  <span className="ent-toggle-wrap">
                    <input
                      id="consent-toggle-advertising"
                      type="checkbox"
                      checked={advertisingDraft}
                      onChange={(e) => setAdvertisingDraft(e.target.checked)}
                    />
                    <span className="mono-text ent-toggle-state">
                      {advertisingDraft ? c.statusEnabled : c.statusDisabled}
                    </span>
                  </span>
                </label>
              </div>

              <div className="ent-consent-modal-links">
                <Link to={localizePath('/cookies')} onClick={() => setModalOpen(false)}>
                  {c.cookiePolicy}
                </Link>
                <span aria-hidden="true">·</span>
                <Link to={localizePath('/privacy')} onClick={() => setModalOpen(false)}>
                  {c.privacyPolicy}
                </Link>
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
