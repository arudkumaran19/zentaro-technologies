import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useI18n } from '../../i18n/I18nContext'
import { useLocalizedData } from '../../i18n/useLocalizedData'
import { recordReplayFormStage, trackEvent } from '../../lib/analytics'

interface ProjectEnquiryFormProps {
  selectedService: string
  onSelectService: (value: string) => void
  defaultSourceContext?: string
}

export default function ProjectEnquiryForm({
  selectedService,
  onSelectService,
  defaultSourceContext = 'home_contact',
}: ProjectEnquiryFormProps) {
  const location = useLocation()
  const { localizePath } = useI18n()
  const { ui, site, services, industries } = useLocalizedData()

  const [formState, setFormState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [formMessage, setFormMessage] = useState('')
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'name' | 'email' | 'company' | 'service' | 'description', string>>
  >({})
  const [descLength, setDescLength] = useState(0)
  const formLoadedAtRef = useRef<number>(Date.now())
  const lastSubmittedRef = useRef<string>('')
  const formStartedRef = useRef<boolean>(false)
  const formSubmittedRef = useRef<boolean>(false)
  const selectedServiceRef = useRef<string>('')

  selectedServiceRef.current = selectedService

  useEffect(() => {
    const emitAbandon = () => {
      if (formStartedRef.current && !formSubmittedRef.current) {
        formStartedRef.current = false
        trackEvent('form_abandon', {
          label: 'project_enquiry',
          category: 'enquiry',
          section: 'contact',
          metadata: { selectedService: selectedServiceRef.current || 'none' },
        })
        recordReplayFormStage('#contact', 'abandoned')
      }
    }
    window.addEventListener('pagehide', emitAbandon)
    return () => {
      window.removeEventListener('pagehide', emitAbandon)
      emitAbandon()
    }
  }, [])

  function validateEnquiryPayload(payload: {
    name: string
    email: string
    company: string
    service: string
    description: string
  }) {
    const v = ui.contactSection.validation
    const errs: Partial<Record<'name' | 'email' | 'company' | 'service' | 'description', string>> = {}
    if (payload.name.length < 2 || payload.name.length > 120) {
      errs.name = v.nameMin
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email) || payload.email.length > 160) {
      errs.email = v.emailInvalid
    }
    if (payload.company.length < 2 || payload.company.length > 160) {
      errs.company = v.companyMin
    }
    if (!payload.service) {
      errs.service = v.serviceRequired
    }
    if (payload.description.length < 15 || payload.description.length > 4000) {
      errs.description = v.descriptionMin
    }
    return errs
  }

  async function submitInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (formState === 'submitting') return
    if (!site.contactEndpoint) {
      setFormState('error')
      setFormMessage(ui.contactSection.validation.submitErrorFallback)
      return
    }
    const form = event.currentTarget
    const data = new FormData(form)
    const payload = {
      name: String(data.get('name') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      company: String(data.get('company') ?? '').trim(),
      companyWebsite: String(data.get('companyWebsite') ?? '').trim(),
      industry: String(data.get('industry') ?? '').trim(),
      service: String(data.get('service') ?? '').trim(),
      budget: String(data.get('budget') ?? '').trim(),
      timeline: String(data.get('timeline') ?? '').trim(),
      preferredContact: String(data.get('preferredContact') ?? '').trim(),
      contactNumber: String(data.get('contactNumber') ?? '').trim(),
      description: String(data.get('description') ?? '').trim(),
      hp_company_ref: String(data.get('hp_company_ref') ?? '').trim(),
      sourcePage: location.pathname,
      sourceContext:
        (location.state as { sourceContext?: string } | null)?.sourceContext ||
        (selectedService ? `capability:${selectedService}` : defaultSourceContext),
      submittedAfterMs: Math.max(0, Date.now() - formLoadedAtRef.current),
    }

    const clientErrors = validateEnquiryPayload(payload)
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      setFormState('error')
      setFormMessage(ui.contactSection.validation.fixFields)
      trackEvent('form_validation_error', {
        label: Object.keys(clientErrors).join(','),
        category: 'enquiry',
        section: 'contact',
        metadata: { fields: Object.keys(clientErrors).join(','), source: 'client' },
      })
      recordReplayFormStage('#contact', 'validation_error')
      return
    }

    const submissionFingerprint = `${payload.email.toLowerCase()}::${payload.service}::${payload.description}`
    if (lastSubmittedRef.current === submissionFingerprint) {
      setFormState('error')
      setFormMessage(ui.contactSection.validation.duplicateError)
      return
    }

    setFieldErrors({})
    setFormState('submitting')
    setFormMessage('')
    try {
      const response = await fetch(site.contactEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (body.fieldErrors && typeof body.fieldErrors === 'object') {
          setFieldErrors(body.fieldErrors)
        }
        trackEvent('form_validation_error', {
          label:
            body.fieldErrors && typeof body.fieldErrors === 'object'
              ? Object.keys(body.fieldErrors).join(',')
              : 'server_error',
          category: 'enquiry',
          section: 'contact',
          metadata: { status: response.status, source: 'server' },
        })
        throw new Error(body.error || ui.contactSection.validation.submitErrorFallback)
      }
      lastSubmittedRef.current = submissionFingerprint
      formSubmittedRef.current = true
      const matchedCapability = services.find((s) => s.title === payload.service)
      setFormState('success')
      setFormMessage(
        typeof body.message === 'string' && body.message.trim()
          ? body.message
          : ui.contactSection.validation.submitSuccessFallback,
      )
      trackEvent('enquiry_submit', {
        label: payload.service,
        category: 'enquiry',
        capabilitySlug: matchedCapability?.id,
        section: 'contact',
      })
      recordReplayFormStage('#contact', 'submitted')
      form.reset()
      onSelectService('')
      setDescLength(0)
      formLoadedAtRef.current = Date.now()
    } catch (err) {
      setFormState('error')
      setFormMessage(err instanceof Error ? err.message : ui.contactSection.validation.submitErrorFallback)
    }
  }

  return (
    <form
      className="ent-contact-form"
      data-clarity-mask="true"
      onFocusCapture={() => {
        if (!formStartedRef.current && formState !== 'success') {
          formStartedRef.current = true
          formSubmittedRef.current = false
          trackEvent('form_start', {
            label: 'project_enquiry',
            category: 'enquiry',
            section: 'contact',
          })
          recordReplayFormStage('#contact', 'started')
        }
      }}
      onSubmit={submitInquiry}
      noValidate
    >
      <div className="ent-form-header">
        <h3>{ui.contactSection.formTitle}</h3>
        <p>{ui.contactSection.formSubtitle}</p>
      </div>

      {/* Honeypot anti-spam field */}
      <div className="ent-honeypot" aria-hidden="true">
        <label htmlFor="enquiry-hp-ref">Reference</label>
        <input id="enquiry-hp-ref" name="hp_company_ref" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="ent-form-row">
        <label htmlFor="enquiry-name">
          {ui.contactSection.labels.name}
          <input
            id="enquiry-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder={ui.contactSection.placeholders.name}
            required
            minLength={2}
            maxLength={120}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? 'enquiry-name-error' : undefined}
            onChange={() => fieldErrors.name && setFieldErrors((p) => ({ ...p, name: undefined }))}
          />
          {fieldErrors.name && (
            <span id="enquiry-name-error" className="ent-field-error">
              {fieldErrors.name}
            </span>
          )}
        </label>
        <label htmlFor="enquiry-email">
          {ui.contactSection.labels.email}
          <input
            id="enquiry-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={ui.contactSection.placeholders.email}
            required
            maxLength={160}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={['enquiry-email-helper', fieldErrors.email ? 'enquiry-email-error' : '']
              .filter(Boolean)
              .join(' ')}
            onChange={() => fieldErrors.email && setFieldErrors((p) => ({ ...p, email: undefined }))}
          />
          <span id="enquiry-email-helper" className="ent-field-helper">
            {ui.contactSection.helpers?.email ??
              'Used solely to respond to your enquiry. Never subscribed to marketing lists.'}
          </span>
          {fieldErrors.email && (
            <span id="enquiry-email-error" className="ent-field-error">
              {fieldErrors.email}
            </span>
          )}
        </label>
      </div>

      <div className="ent-form-row">
        <label htmlFor="enquiry-company">
          {ui.contactSection.labels.company}
          <input
            id="enquiry-company"
            name="company"
            type="text"
            autoComplete="organization"
            placeholder={ui.contactSection.placeholders.company}
            required
            minLength={2}
            maxLength={160}
            aria-invalid={Boolean(fieldErrors.company)}
            aria-describedby={fieldErrors.company ? 'enquiry-company-error' : undefined}
            onChange={() => fieldErrors.company && setFieldErrors((p) => ({ ...p, company: undefined }))}
          />
          {fieldErrors.company && (
            <span id="enquiry-company-error" className="ent-field-error">
              {fieldErrors.company}
            </span>
          )}
        </label>
        <label htmlFor="enquiry-website">
          <span>
            {ui.contactSection.labels.website} <span className="ent-optional">{ui.common.optional}</span>
          </span>
          <input
            id="enquiry-website"
            name="companyWebsite"
            type="url"
            autoComplete="url"
            placeholder={ui.contactSection.placeholders.website}
            maxLength={240}
          />
        </label>
      </div>

      <div className="ent-form-row">
        <label htmlFor="enquiry-industry">
          <span>
            {ui.contactSection.labels.industry} <span className="ent-optional">{ui.common.optional}</span>
          </span>
          <select id="enquiry-industry" name="industry" defaultValue="">
            <option value="">{ui.contactSection.selects.industryDefault}</option>
            {industries.map((ind) => (
              <option key={ind.id} value={ind.title}>
                {ind.title}
              </option>
            ))}
            <option value="Other">{ui.contactSection.selects.otherIndustry}</option>
          </select>
        </label>
        <label htmlFor="enquiry-service">
          {ui.contactSection.labels.service}
          <select
            id="enquiry-service"
            name="service"
            required
            value={selectedService}
            aria-invalid={Boolean(fieldErrors.service)}
            aria-describedby={fieldErrors.service ? 'enquiry-service-error' : undefined}
            onChange={(event) => {
              onSelectService(event.currentTarget.value)
              if (fieldErrors.service) setFieldErrors((p) => ({ ...p, service: undefined }))
            }}
          >
            <option value="" disabled>
              {ui.contactSection.selects.serviceDefault}
            </option>
            {services.map((service) => (
              <option key={service.n} value={service.title}>
                {service.title}
              </option>
            ))}
          </select>
          {fieldErrors.service && (
            <span id="enquiry-service-error" className="ent-field-error">
              {fieldErrors.service}
            </span>
          )}
        </label>
      </div>

      <div className="ent-form-row">
        <label htmlFor="enquiry-budget">
          <span>
            {ui.contactSection.labels.budget} <span className="ent-optional">{ui.common.optional}</span>
          </span>
          <select id="enquiry-budget" name="budget" defaultValue="">
            <option value="">{ui.contactSection.selects.notDecided}</option>
            <option value="Below LKR 350,000">{ui.contactSection.selects.budgetBelow350}</option>
            <option value="LKR 350,000–1,650,000">{ui.contactSection.selects.budget350to1650}</option>
            <option value="LKR 1,650,001–5,000,000">{ui.contactSection.selects.budget1650to5000}</option>
            <option value="Above LKR 5,000,000">{ui.contactSection.selects.budgetAbove5000}</option>
            <option value="Prefer to discuss">{ui.contactSection.selects.preferDiscuss}</option>
          </select>
        </label>
        <label htmlFor="enquiry-timeline">
          <span>
            {ui.contactSection.labels.timeline} <span className="ent-optional">{ui.common.optional}</span>
          </span>
          <select id="enquiry-timeline" name="timeline" defaultValue="">
            <option value="">{ui.contactSection.selects.notDecided}</option>
            <option value="Immediately">{ui.contactSection.selects.timelineImmediate}</option>
            <option value="Within 1 month">{ui.contactSection.selects.timeline1Month}</option>
            <option value="1–3 months">{ui.contactSection.selects.timeline1to3Months}</option>
            <option value="3–6 months">{ui.contactSection.selects.timeline3to6Months}</option>
            <option value="Exploring / planning">{ui.contactSection.selects.timelineExploring}</option>
          </select>
        </label>
      </div>

      <div className="ent-form-row">
        <label htmlFor="enquiry-preferred-contact">
          <span>
            {ui.contactSection.labels.preferredContact} <span className="ent-optional">{ui.common.optional}</span>
          </span>
          <select id="enquiry-preferred-contact" name="preferredContact" defaultValue="">
            <option value="">{ui.contactSection.selects.contactEmailDefault}</option>
            <option value="Email">{ui.contactSection.selects.contactEmail}</option>
            <option value="Discovery video call">{ui.contactSection.selects.contactCall}</option>
            <option value="Either email or call">{ui.contactSection.selects.contactEither}</option>
          </select>
        </label>
        <label htmlFor="enquiry-contact-number">
          <span>
            {ui.contactSection.labels.contactNumber ?? 'Contact number'}{' '}
            <span className="ent-optional">{ui.common.optional}</span>
          </span>
          <input
            id="enquiry-contact-number"
            name="contactNumber"
            type="tel"
            autoComplete="tel"
            maxLength={40}
            aria-describedby="enquiry-contact-number-helper"
            placeholder={ui.contactSection.placeholders.contactNumber ?? '+94 ... or international number'}
          />
          <span id="enquiry-contact-number-helper" className="ent-field-helper">
            {ui.contactSection.helpers?.contactNumber ??
              'Provided only if you prefer a phone or WhatsApp follow-up.'}
          </span>
        </label>
      </div>

      <label htmlFor="enquiry-description">
        <span className="ent-label-split">
          <span>{ui.contactSection.labels.description}</span>
          <span className="ent-char-count mono-text">{descLength}/4000</span>
        </span>
        <textarea
          id="enquiry-description"
          name="description"
          placeholder={ui.contactSection.placeholders.description}
          required
          minLength={15}
          maxLength={4000}
          rows={4}
          aria-invalid={Boolean(fieldErrors.description)}
          aria-describedby={[
            'enquiry-description-helper',
            fieldErrors.description ? 'enquiry-description-error' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onChange={(e) => {
            setDescLength(e.currentTarget.value.length)
            if (fieldErrors.description) setFieldErrors((p) => ({ ...p, description: undefined }))
          }}
        />
        <span id="enquiry-description-helper" className="ent-field-helper">
          {ui.contactSection.helpers?.description ??
            'Include context, goals, or constraints. Do not enter passwords or sensitive credentials.'}
        </span>
        {fieldErrors.description && (
          <span id="enquiry-description-error" className="ent-field-error">
            {fieldErrors.description}
          </span>
        )}
      </label>

      <button
        className="ent-pill-primary ent-form-submit"
        type="submit"
        disabled={formState === 'submitting'}
        aria-busy={formState === 'submitting'}
      >
        {formState === 'submitting' ? ui.contactSection.submitBusy : ui.contactSection.submitIdle}{' '}
        <ArrowRight size={16} aria-hidden="true" />
      </button>

      {formMessage && (
        <p
          className={formState === 'error' ? 'ent-form-feedback error' : 'ent-form-feedback'}
          role={formState === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {formMessage}
        </p>
      )}

      <small className="ent-form-privacy">
        {ui.contactSection.privacyNotePre}
        <Link to={localizePath('/privacy-policy')}>{ui.contactSection.privacyLink}</Link>.{' '}
        {ui.contactSection.privacyNotePost}
      </small>
    </form>
  )
}
