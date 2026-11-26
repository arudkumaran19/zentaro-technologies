import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Shield, SlidersHorizontal, X } from 'lucide-react'
import { useI18n } from '../../i18n/I18nContext'
import {
  getConsentState,
  saveConsentState,
  subscribeConsent,
  subscribeConsentModal,
} from '../../lib/consent'

export default function CookieConsentBanner() {
  const { bundle, localizePath } = useI18n()
  const c = bundle.ui.cookie

  const [consent, setConsent] = useState(() => getConsentState())
  const [modalOpen, setModalOpen] = useState(false)
  const [analyticsDraft, setAnalyticsDraft] = useState(() => getConsentState().analytics)
  const [savedNotice, setSavedNotice] = useState('')

  useEffect(() => {
    const unsubState = subscribeConsent((next) => {
      setConsent(next)
      setAnalyticsDraft(next.analytics)
    })
    const unsubModal = subscribeConsentModal(() => {
      const latest = getConsentState()
      setAnalyticsDraft(latest.analytics)
      setSavedNotice('')
      setModalOpen(true)
    })
    return () => {
      unsubState()
      unsubModal()
    }
  }, [])

  const handleAcceptAll = () => {
    saveConsentState(true)
    setModalOpen(false)
  }

  const handleRejectOptional = () => {
    saveConsentState(false)
    setModalOpen(false)
  }

  const handleSaveCustom = () => {
    saveConsentState(analyticsDraft)
    setSavedNotice(c.savedNotice)
    window.setTimeout(() => {
      setSavedNotice('')
      setModalOpen(false)
    }, 600)
  }

  return (
    <>
      {!consent.decided && !modalOpen && (
        <aside className="ent-consent-banner" role="region" aria-label={c.regionAria}>
          <div className="ent-consent-copy">
            <div className="ent-consent-title">
              <Shield size={16} aria-hidden="true" />
              <strong>{c.title}</strong>
            </div>
            <p>
              {c.bannerDesc} <Link to={localizePath('/privacy')}>{c.privacyPolicy}</Link>
            </p>
          </div>
          <div className="ent-consent-actions">
            <button
              type="button"
              className="ent-consent-btn subtle"
              onClick={() => {
                setAnalyticsDraft(false)
                setModalOpen(true)
              }}
            >
              <SlidersHorizontal size={14} aria-hidden="true" /> {c.customise}
            </button>
            <button type="button" className="ent-consent-btn secondary" onClick={handleRejectOptional}>
              {c.rejectNonEssential}
            </button>
            <button type="button" className="ent-consent-btn primary" onClick={handleAcceptAll}>
              {c.acceptAll}
            </button>
          </div>
        </aside>
      )}

      {modalOpen && (
        <div className="ent-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cookie-title">
          <div className="ent-modal-card">
            <div className="ent-modal-head">
              <div className="ent-modal-title-group">
                <Shield size={18} aria-hidden="true" />
                <h3 id="cookie-title">{c.modalTitle}</h3>
              </div>
              <button type="button" className="ent-modal-close" onClick={() => setModalOpen(false)} aria-label={c.closeAria}>
                <X size={18} />
              </button>
            </div>
            <p className="ent-modal-desc">{c.modalDesc}</p>
            <div className="ent-cookie-row">
              <div>
                <strong>{c.strictTitle}</strong>
                <small>{c.strictDesc}</small>
              </div>
              <span className="mono-badge">{c.alwaysActive}</span>
            </div>
            <label className="ent-cookie-row clickable">
              <div>
                <strong>{c.analyticsTitle}</strong>
                <small>{c.analyticsDesc}</small>
              </div>
              <input
                type="checkbox"
                checked={analyticsDraft}
                onChange={(e) => setAnalyticsDraft(e.target.checked)}
              />
            </label>
            <div className="ent-modal-actions">
              {savedNotice && <span className="ent-cookie-saved">{savedNotice}</span>}
              <button type="button" className="ent-pill-outline-dark" onClick={handleRejectOptional}>
                {c.rejectNonEssential}
              </button>
              <button type="button" className="ent-pill-primary" onClick={handleSaveCustom}>
                {c.savePreferences}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
