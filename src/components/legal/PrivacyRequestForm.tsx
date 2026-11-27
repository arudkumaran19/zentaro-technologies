import { useRef, useState, type FormEvent } from 'react'
import { AlertCircle, CheckCircle2, Lock, Send } from 'lucide-react'
import { siteConfig } from '../../config/site'
import { cmsApi } from '../../lib/api'
import { withdrawNonEssentialConsent } from '../../lib/consent'

type PrivacyRequestType =
  | 'access'
  | 'correction'
  | 'deletion'
  | 'consent_withdrawal'
  | 'complaint'
  | 'general_enquiry'

const REQUEST_OPTIONS: Array<{ value: PrivacyRequestType; label: string }> = [
  { value: 'access', label: 'Access to Personal Data' },
  { value: 'correction', label: 'Correction of Personal Data' },
  { value: 'deletion', label: 'Deletion / Erasure Request' },
  { value: 'consent_withdrawal', label: 'Consent Withdrawal' },
  { value: 'complaint', label: 'Privacy Complaint' },
  { value: 'general_enquiry', label: 'General Privacy Enquiry' },
]

export default function PrivacyRequestForm() {
  const formLoadedAtRef = useRef<number>(Date.now())
  const [requestType, setRequestType] = useState<PrivacyRequestType>('access')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('')
  const [jurisdiction, setJurisdiction] = useState('')
  const [details, setDetails] = useState('')
  const [hpReference, setHpReference] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [confirmation, setConfirmation] = useState<{ reference: string; message: string } | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setConfirmation(null)

    const trimmedName = name.trim()
    const trimmedEmail = email.trim()
    const trimmedDetails = details.trim()

    if (trimmedName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address so we can respond securely.')
      return
    }
    if (trimmedDetails.length < 15) {
      setErrorMsg('Please include at least 15 characters describing your privacy request.')
      return
    }

    setSubmitting(true)
    try {
      const elapsed = Math.max(1200, Date.now() - formLoadedAtRef.current)
      const res = await cmsApi.submitPrivacyRequest({
        requestType,
        name: trimmedName,
        email: trimmedEmail,
        company: company.trim(),
        jurisdiction: jurisdiction.trim(),
        details: trimmedDetails,
        hp_reference: hpReference,
        submittedAfterMs: elapsed,
      })

      if (requestType === 'consent_withdrawal') {
        withdrawNonEssentialConsent()
      }

      setConfirmation({
        reference: res.reference,
        message: res.message,
      })
      setName('')
      setEmail('')
      setCompany('')
      setJurisdiction('')
      setDetails('')
      formLoadedAtRef.current = Date.now()
    } catch (err) {
      if (requestType === 'consent_withdrawal') {
        withdrawNonEssentialConsent()
      }
      const rawMessage = err instanceof Error ? err.message : 'Unable to submit privacy request.'
      const isStaticHost =
        rawMessage.includes('404') ||
        rawMessage.includes('non-JSON') ||
        rawMessage.includes('Failed to fetch')
      if (isStaticHost) {
        setErrorMsg(
          `Interactive API submission is unavailable on this static host preview. Email ${siteConfig.contactEmail} directly with subject "Privacy Request (${requestType})" for manual review.${
            requestType === 'consent_withdrawal'
              ? ' Browser-side non-essential preferences have still been withdrawn immediately.'
              : ''
          }`,
        )
      } else {
        setErrorMsg(rawMessage)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section
      id="privacy-request-form"
      className="legal-request-card"
      aria-labelledby="privacy-request-heading"
    >
      <div className="legal-request-head">
        <div>
          <span className="mono-text legal-kicker">PRIVACY RIGHTS &amp; ENQUIRY PORTAL</span>
          <h2 id="privacy-request-heading">Submit a Privacy or Data Rights Request</h2>
          <p>
            Submit requests relating to access, correction, deletion, consent withdrawal, complaints, or privacy governance.
            Submissions are protected from public display and stored strictly for verification and response.
          </p>
        </div>
        <span className="legal-security-badge mono-text">
          <Lock size={13} aria-hidden="true" /> Protected Intake
        </span>
      </div>

      {confirmation && (
        <div className="legal-form-status success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <div>
            <strong>Request Recorded ({confirmation.reference})</strong>
            <p>{confirmation.message}</p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="legal-form-status error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <div>
            <strong>Submission Notice</strong>
            <p>{errorMsg}</p>
          </div>
        </div>
      )}

      <form className="legal-request-form" onSubmit={handleSubmit} noValidate>
        <div className="legal-form-hp" aria-hidden="true">
          <label htmlFor="hp-privacy-ref">Leave this field blank</label>
          <input
            id="hp-privacy-ref"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={hpReference}
            onChange={(e) => setHpReference(e.target.value)}
          />
        </div>

        <div className="legal-form-grid">
          <label className="legal-field">
            <span>Request Type *</span>
            <select
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as PrivacyRequestType)}
              required
            >
              {REQUEST_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="legal-field">
            <span>Jurisdiction / Country (Optional)</span>
            <input
              type="text"
              maxLength={120}
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              placeholder="e.g. Sri Lanka, EU/EEA, UK, Singapore"
            />
          </label>

          <label className="legal-field">
            <span>Full Name *</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
          </label>

          <label className="legal-field">
            <span>Email Address *</span>
            <input
              type="email"
              required
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@organisation.com"
            />
          </label>
        </div>

        <label className="legal-field">
          <span>Organisation / Company (Optional)</span>
          <input
            type="text"
            maxLength={160}
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Organisation associated with your request"
          />
        </label>

        <label className="legal-field">
          <span>Request Details &amp; Verification Context *</span>
          <textarea
            rows={4}
            required
            minLength={15}
            maxLength={4000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Specify the record, time window, or consent action requested (minimum 15 characters). Do not attach sensitive credentials."
          />
        </label>

        <div className="legal-form-actions">
          <p className="legal-form-note">
            Direct channel: <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>
          </p>
          <button type="submit" className="ent-pill-primary" disabled={submitting}>
            <Send size={15} aria-hidden="true" /> {submitting ? 'Submitting...' : 'Submit Privacy Request'}
          </button>
        </div>
      </form>
    </section>
  )
}
