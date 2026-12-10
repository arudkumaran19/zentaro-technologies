import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, CheckCircle2, Mail, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import PrivacyRequestForm from '../components/legal/PrivacyRequestForm'
import {
  COOKIE_INVENTORY,
  COOKIE_POLICY_SECTIONS,
  LEGAL_LAST_UPDATED,
  LEGAL_SCHEMA_VERSION,
  PRIVACY_POLICY_SECTIONS,
  REGULATORY_FRAMEWORKS,
  TERMS_POLICY_SECTIONS,
  THIRD_PARTY_AUDIT,
  type CookieInventoryRow,
  type LegalSection,
} from '../data/legalCompliance'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { cmsApi, type CookieInventoryApiItem, type PublicLegalPolicy } from '../lib/api'
import {
  getConsentState,
  openConsentPreferences,
  subscribeConsent,
  syncExpectedPolicyVersion,
  withdrawNonEssentialConsent,
} from '../lib/consent'
import { scrollToTop, setupScrollReveal } from '../lib/motion'
import { useSeoMeta } from '../lib/seo'

function LegalPageShell({
  backLabel,
  children,
}: {
  backLabel: string
  children: ReactNode
}) {
  const reducedMotion = Boolean(useReducedMotion())
  const pageRef = useRef<HTMLDivElement>(null)
  const { localizePath } = useI18n()

  useEffect(() => {
    scrollToTop(true)
  }, [])

  useEffect(() => setupScrollReveal(pageRef.current, reducedMotion), [reducedMotion])

  return (
    <div className="ent-shell" ref={pageRef}>
      <Navbar />
      <main className="legal-page surface-porcelain" id="main">
        <div className="ent-container legal-inner">
          <Link className="article-back-link" to={localizePath('/')}>
            <ArrowLeft size={15} aria-hidden="true" /> {backLabel}
          </Link>
          {children}
        </div>
      </main>
      <Footer />
    </div>
  )
}

function renderPolicySection(section: LegalSection, localizePath: (p: string) => string) {
  return (
    <section id={section.id} key={section.id} className="legal-section-block gsap-reveal-text">
      <h2>{section.heading}</h2>
      {section.paragraphs.map((text) => (
        <p key={text}>{text}</p>
      ))}
      {section.bullets && (
        <ul className="gsap-reveal-list">
          {section.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      )}
      {section.ctaTarget === 'preferences' && (
        <div className="legal-inline-actions">
          <button type="button" className="legal-inline-btn" onClick={openConsentPreferences}>
            <SlidersHorizontal size={14} aria-hidden="true" /> Open Cookie Preference Centre
          </button>
        </div>
      )}
      {section.ctaTarget === 'cookies-page' && (
        <div className="legal-inline-actions">
          <Link className="legal-inline-btn" to={localizePath('/cookie-policy')}>
            View Full Cookie Policy &amp; Inventory
          </Link>
          <button type="button" className="legal-inline-btn secondary" onClick={openConsentPreferences}>
            Manage Preferences
          </button>
        </div>
      )}
      {section.ctaTarget === 'privacy-form' && (
        <div className="legal-inline-actions">
          <a className="legal-inline-btn" href="#privacy-request-form">
            Go to Privacy Request Form
          </a>
        </div>
      )}
    </section>
  )
}

function mapApiCookieItem(item: CookieInventoryApiItem): CookieInventoryRow {
  return {
    name: item.name,
    provider: item.provider,
    purpose: item.purpose,
    category: item.category,
    storageType: item.storage_type,
    duration: item.duration,
    domain: item.domain,
    consentRequirement: item.consent_requirement,
  }
}

export function PrivacyPage() {
  const { locale, localizePath } = useI18n()
  const { ui, site } = useLocalizedData()
  const [searchParams] = useSearchParams()
  const wantsPreview = searchParams.get('preview') === '1'
  const [livePolicy, setLivePolicy] = useState<PublicLegalPolicy | null>(null)
  const page = ui.privacyPage

  useEffect(() => {
    let active = true
    cmsApi
      .getPublicPolicy('privacy-policy', wantsPreview)
      .then((res) => {
        if (!active) return
        setLivePolicy(res.policy)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [wantsPreview])

  useSeoMeta({
    title: ui.seo.privacyTitle,
    description: ui.seo.privacyDescription,
    canonicalPath: '/privacy-policy',
  })

  const sections = livePolicy?.sections?.length ? livePolicy.sections : PRIVACY_POLICY_SECTIONS
  const policyVersion = livePolicy?.version || LEGAL_LAST_UPDATED
  const effectiveDate = livePolicy?.effectiveDate || LEGAL_LAST_UPDATED

  return (
    <LegalPageShell backLabel={ui.common.backToHome}>
      <div className="gsap-reveal-head">
        <h1>{livePolicy?.title || page.title}</h1>
        <p className="legal-meta mono-text">
          ZENTARO TECHNOLOGIES · VERSION {policyVersion} · EFFECTIVE {effectiveDate} · CONSENT SCHEMA V{LEGAL_SCHEMA_VERSION}
        </p>
      </div>

      {livePolicy?.isPreview && (
        <div className="legal-review-callout gsap-reveal-text" role="status">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>CMS Draft Preview Mode</strong>
            <p>
              You are viewing an unpublished CMS draft of the Privacy Policy. Public visitors continue to see the latest published version until an administrator publishes these updates.
            </p>
          </div>
        </div>
      )}

      {locale !== 'en' && (
        <div className="legal-review-callout gsap-reveal-text" role="note">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>Language Notice</strong>
            <p>
              The authoritative Privacy Policy text below is published in English for statutory precision; site navigation and Cookie Preferences adapt to your selected language.
            </p>
          </div>
        </div>
      )}

      <div className="legal-review-callout gsap-reveal-text" role="note">
        <AlertTriangle size={18} aria-hidden="true" />
        <div>
          <strong>{page.noticeTitle}</strong>
          <p>{livePolicy?.summaryNotice || page.noticeBody}</p>
        </div>
      </div>

      <nav className="legal-toc" aria-label="Privacy policy table of contents">
        <span className="mono-text legal-kicker">CONTENTS ({sections.length} SECTIONS)</span>
        <div className="legal-toc-grid">
          {sections.map((sec) => (
            <a key={sec.id} href={`#${sec.id}`}>
              {sec.heading}
            </a>
          ))}
        </div>
      </nav>

      {sections.map((section) => renderPolicySection(section, localizePath))}

      <section id="third-party-audit" className="legal-section-block gsap-reveal-text">
        <h2>Third-Party Services &amp; Tracking Audit Summary</h2>
        <p>
          Verified against the active Zentaro Technologies client and server codebase. No hidden ad pixels, tag managers, remarketing trackers, or unapproved third-party widgets are installed.
        </p>
        <div className="legal-table-wrap">
          <table className="legal-data-table">
            <thead>
              <tr>
                <th>Service / Technology</th>
                <th>Provider</th>
                <th>Build Status</th>
                <th>Data Shared &amp; Purpose</th>
                <th>Consent Control</th>
              </tr>
            </thead>
            <tbody>
              {THIRD_PARTY_AUDIT.map((item) => (
                <tr key={item.service}>
                  <td><strong>{item.service}</strong></td>
                  <td>{item.provider}</td>
                  <td>{item.statusInBuild}</td>
                  <td>{item.dataShared} ({item.purpose})</td>
                  <td>{item.consentControl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="regulatory-applicability" className="legal-section-block gsap-reveal-text">
        <h2>Legal &amp; Regulatory Framework Applicability</h2>
        <p>
          Zentaro Technologies distinguishes technical privacy safeguards already implemented in code from statutory steps that remain subject to formal counsel sign-off based on target client markets:
        </p>
        <div className="legal-framework-grid">
          {REGULATORY_FRAMEWORKS.map((fw) => (
            <article key={fw.framework} className="legal-framework-card">
              <span className="mono-text legal-kicker">{fw.region}</span>
              <h3>{fw.framework}</h3>
              <p><strong>Applicability:</strong> {fw.applicability}</p>
              <p><strong>Implemented Controls:</strong> {fw.implementedControls}</p>
              <p><strong>Pending Legal Review:</strong> {fw.legalReviewRequired}</p>
            </article>
          ))}
        </div>
      </section>

      <PrivacyRequestForm />

      <div className="legal-footer-actions">
        <button type="button" className="legal-inline-btn" onClick={openConsentPreferences}>
          {page.cookiePreferencesCta}
        </button>
        <Link className="legal-inline-btn secondary" to={localizePath('/cookie-policy')}>
          View Cookie Policy
        </Link>
        {site.contactEmail && (
          <span>
            {' '}
            · <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
          </span>
        )}
      </div>
    </LegalPageShell>
  )
}

export function CookiePolicyPage() {
  const { locale, localizePath } = useI18n()
  const { ui, site } = useLocalizedData()
  const [searchParams] = useSearchParams()
  const wantsPreview = searchParams.get('preview') === '1'
  const [consent, setConsent] = useState(() => getConsentState())
  const [withdrawnBanner, setWithdrawnBanner] = useState(false)
  const [livePolicy, setLivePolicy] = useState<PublicLegalPolicy | null>(null)
  const [liveInventory, setLiveInventory] = useState<CookieInventoryRow[] | null>(null)

  useEffect(() => {
    return subscribeConsent((next) => {
      setConsent(next)
    })
  }, [])

  useEffect(() => {
    let active = true
    cmsApi
      .getPublicPolicy('cookie-policy', wantsPreview)
      .then((res) => {
        if (!active) return
        setLivePolicy(res.policy)
        if (!res.policy.isPreview && res.policy.version) {
          syncExpectedPolicyVersion(res.policy.version)
        }
        if (Array.isArray(res.cookieInventory) && res.cookieInventory.length > 0) {
          setLiveInventory(res.cookieInventory.map(mapApiCookieItem))
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [wantsPreview])

  useSeoMeta({
    title: ui.seo.cookiesTitle ?? 'Cookie Policy | Zentaro Technologies',
    description:
      ui.seo.cookiesDescription ??
      'Detailed cookie inventory, storage categories, retention periods, and preference management for Zentaro Technologies.',
    canonicalPath: '/cookie-policy',
  })

  const handleWithdraw = () => {
    withdrawNonEssentialConsent()
    setWithdrawnBanner(true)
    window.setTimeout(() => setWithdrawnBanner(false), 3500)
  }

  const sections = livePolicy?.sections?.length ? livePolicy.sections : COOKIE_POLICY_SECTIONS
  const inventoryRows = liveInventory?.length ? liveInventory : COOKIE_INVENTORY
  const policyVersion = livePolicy?.version || LEGAL_LAST_UPDATED
  const effectiveDate = livePolicy?.effectiveDate || LEGAL_LAST_UPDATED

  return (
    <LegalPageShell backLabel={ui.common.backToHome}>
      <div className="gsap-reveal-head">
        <h1>{livePolicy?.title || 'Cookie Policy'}</h1>
        <p className="legal-meta mono-text">
          ZENTARO TECHNOLOGIES · VERSION {policyVersion} · EFFECTIVE {effectiveDate} · CONSENT SCHEMA V{LEGAL_SCHEMA_VERSION}
        </p>
      </div>

      {livePolicy?.isPreview && (
        <div className="legal-review-callout gsap-reveal-text" role="status">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>CMS Draft Preview Mode</strong>
            <p>
              You are viewing an unpublished CMS draft of the Cookie Policy. Public visitors continue to see the published version until saved changes are published.
            </p>
          </div>
        </div>
      )}

      {locale !== 'en' && (
        <div className="legal-review-callout gsap-reveal-text" role="note">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>Language Notice</strong>
            <p>
              The authoritative Cookie Policy and technical storage inventory are published in English; interactive consent controls follow your selected interface language.
            </p>
          </div>
        </div>
      )}

      <div className="legal-consent-status-panel gsap-reveal-text" role="region" aria-label="Current consent status">
        <div>
          <span className="mono-text legal-kicker">YOUR CURRENT CONSENT STATUS</span>
          <div className="legal-status-chips">
            <span className="legal-chip active">Strictly Necessary: Active</span>
            <span className={`legal-chip ${consent.decided && consent.functional ? 'active' : ''}`}>
              Functional: {consent.decided && consent.functional ? 'Enabled' : 'Disabled'}
            </span>
            <span className={`legal-chip ${consent.decided && consent.analytics ? 'active' : ''}`}>
              Analytics: {consent.decided && consent.analytics ? 'Enabled' : 'Disabled'}
            </span>
            <span className={`legal-chip ${consent.decided && consent.advertising ? 'active' : ''}`}>
              Advertising: {consent.decided && consent.advertising ? 'Enabled (No tags active)' : 'Disabled'}
            </span>
          </div>
          <p className="mono-text legal-status-meta">
            {consent.decided && consent.updatedAt
              ? `Recorded ${new Date(consent.updatedAt).toLocaleString()} · Consent ID ${consent.consentId}`
              : 'No optional consent granted yet. Non-essential tracking and functional storage are blocked.'}
          </p>
        </div>

        <div className="legal-status-actions">
          <button type="button" className="legal-inline-btn" onClick={openConsentPreferences}>
            <SlidersHorizontal size={14} aria-hidden="true" /> Customise Cookie Preferences
          </button>
          <button type="button" className="legal-inline-btn secondary" onClick={handleWithdraw}>
            Withdraw Non-Essential Consent
          </button>
        </div>
      </div>

      {withdrawnBanner && (
        <div className="legal-form-status success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <div>
            <strong>Non-Essential Consent Withdrawn</strong>
            <p>
              Functional language storage and analytics scripts have been disabled immediately and client analytics cookies expired.
            </p>
          </div>
        </div>
      )}

      {sections.map((section) => renderPolicySection(section, localizePath))}

      <section id="cookie-inventory" className="legal-section-block gsap-reveal-text">
        <h2>Verified Cookie &amp; Browser Storage Inventory</h2>
        <p>
          Every item listed below was verified directly in the Zentaro Technologies source code. Conditional items remain inactive unless explicitly enabled by deployment configuration AND opt-in user consent. Zero advertising or remarketing cookies exist.
        </p>
        <div className="legal-table-wrap">
          <table className="legal-data-table">
            <thead>
              <tr>
                <th>Cookie / Storage Name</th>
                <th>Provider</th>
                <th>Purpose</th>
                <th>Category</th>
                <th>Duration</th>
                <th>Domain</th>
                <th>Consent Requirement</th>
              </tr>
            </thead>
            <tbody>
              {inventoryRows.map((row) => (
                <tr key={row.name}>
                  <td>
                    <code>{row.name}</code>
                    <div className="legal-table-sub mono-text">{row.storageType}</div>
                  </td>
                  <td>{row.provider}</td>
                  <td>{row.purpose}</td>
                  <td><span className="legal-cat-pill">{row.category}</span></td>
                  <td>{row.duration}</td>
                  <td>{row.domain}</td>
                  <td>{row.consentRequirement}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="legal-footer-actions">
        <Link className="legal-inline-btn" to={localizePath('/privacy-policy#privacy-request-form')}>
          Submit a Privacy Request
        </Link>
        <Link className="legal-inline-btn secondary" to={localizePath('/privacy-policy')}>
          Read Privacy Policy
        </Link>
        {site.contactEmail && (
          <span>
            {' '}
            · <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
          </span>
        )}
      </div>
    </LegalPageShell>
  )
}

export function TermsPage() {
  const { locale, localizePath } = useI18n()
  const { ui, site } = useLocalizedData()
  const [searchParams] = useSearchParams()
  const wantsPreview = searchParams.get('preview') === '1'
  const [livePolicy, setLivePolicy] = useState<PublicLegalPolicy | null>(null)
  const page = ui.termsPage

  useEffect(() => {
    let active = true
    cmsApi
      .getPublicPolicy('terms-and-conditions', wantsPreview)
      .then((res) => {
        if (!active) return
        setLivePolicy(res.policy)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [wantsPreview])

  useSeoMeta({
    title: ui.seo.termsTitle,
    description: ui.seo.termsDescription,
    canonicalPath: '/terms-and-conditions',
  })

  const sections = livePolicy?.sections?.length ? livePolicy.sections : TERMS_POLICY_SECTIONS
  const policyVersion = livePolicy?.version || LEGAL_LAST_UPDATED
  const effectiveDate = livePolicy?.effectiveDate || LEGAL_LAST_UPDATED

  return (
    <LegalPageShell backLabel={ui.common.backToHome}>
      <div className="gsap-reveal-head">
        <h1>{livePolicy?.title || page.title}</h1>
        <p className="legal-meta mono-text">
          ZENTARO TECHNOLOGIES · VERSION {policyVersion} · EFFECTIVE {effectiveDate}
        </p>
      </div>

      {livePolicy?.isPreview && (
        <div className="legal-review-callout gsap-reveal-text" role="status">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>CMS Draft Preview Mode</strong>
            <p>
              You are viewing an unpublished CMS draft of the Website Terms of Use. Public visitors continue to see the published version until published.
            </p>
          </div>
        </div>
      )}

      {locale !== 'en' && (
        <div className="legal-review-callout gsap-reveal-text" role="note">
          <ShieldCheck size={18} aria-hidden="true" />
          <div>
            <strong>Language Notice</strong>
            <p>
              The authoritative Website Terms of Use are published in English; navigation and consent controls follow your selected interface language.
            </p>
          </div>
        </div>
      )}

      <div className="legal-review-callout gsap-reveal-text" role="note">
        <AlertTriangle size={18} aria-hidden="true" />
        <div>
          <strong>{page.noticeTitle}</strong>
          <p>{livePolicy?.summaryNotice || page.noticeBody}</p>
        </div>
      </div>

      {sections.map((section) => renderPolicySection(section, localizePath))}

      <div className="legal-footer-actions">
        <Link className="legal-inline-btn" to={localizePath('/privacy-policy')}>
          Read Privacy Policy
        </Link>
        <Link className="legal-inline-btn secondary" to={localizePath('/cookie-policy')}>
          View Cookie Policy
        </Link>
        {site.contactEmail && (
          <span>
            {' '}
            · <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
          </span>
        )}
      </div>
    </LegalPageShell>
  )
}

export function CareersPage() {
  const { ui, site, careersPotentialAreas, partnershipCategories } = useLocalizedData()
  const page = ui.careersPage

  useSeoMeta({
    title: ui.seo.careersTitle,
    description: ui.seo.careersDescription,
    canonicalPath: '/careers',
  })

  return (
    <LegalPageShell backLabel={ui.common.backToHome}>
      <div className="gsap-reveal-head">
        <h1>{page.title}</h1>
        <p className="legal-meta mono-text">{page.meta}</p>
      </div>
      <p className="gsap-reveal-text">{page.intro1}</p>
      <p className="gsap-reveal-text">{page.intro2}</p>

      <h2 className="gsap-reveal-head">{page.practiceHeading}</h2>
      <ul className="legal-pill-list gsap-reveal-list">
        {careersPotentialAreas.map((area) => (
          <li key={area}>{area}</li>
        ))}
      </ul>

      <h2 className="gsap-reveal-head">{page.partnersHeading}</h2>
      <p className="gsap-reveal-text">{page.partnersIntro}</p>
      <ul className="legal-pill-list gsap-reveal-list">
        {partnershipCategories.map((cat) => (
          <li key={cat}>{cat}</li>
        ))}
      </ul>

      {site.contactEmail && (
        <a className="ent-pill-primary" href={`mailto:${site.contactEmail}?subject=Zentaro%20Introduction`}>
          <Mail size={16} aria-hidden="true" /> {page.cta}
        </a>
      )}
    </LegalPageShell>
  )
}
