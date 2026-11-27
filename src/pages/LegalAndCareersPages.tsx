import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, Mail } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { openConsentPreferences } from '../lib/consent'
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

export function PrivacyPage() {
  const { ui, site } = useLocalizedData()
  const page = ui.privacyPage

  useSeoMeta({
    title: ui.seo.privacyTitle,
    description: ui.seo.privacyDescription,
    canonicalPath: '/privacy',
  })

  return (
    <LegalPageShell backLabel={ui.common.backToHome}>
      <div className="gsap-reveal-head">
        <h1>{page.title}</h1>
        <p className="legal-meta mono-text">{page.meta}</p>
      </div>

      <div className="legal-review-callout gsap-reveal-text" role="note">
        <AlertTriangle size={18} aria-hidden="true" />
        <div>
          <strong>{page.noticeTitle}</strong>
          <p>{page.noticeBody}</p>
        </div>
      </div>

      {page.sections.map((section) => (
        <section key={section.heading} className="gsap-reveal-text">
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
        </section>
      ))}

      <div style={{ marginTop: 18 }}>
        <button type="button" className="legal-inline-btn" onClick={openConsentPreferences}>
          {page.cookiePreferencesCta}
        </button>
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
  const { ui, site } = useLocalizedData()
  const page = ui.termsPage

  useSeoMeta({
    title: ui.seo.termsTitle,
    description: ui.seo.termsDescription,
    canonicalPath: '/terms',
  })

  return (
    <LegalPageShell backLabel={ui.common.backToHome}>
      <div className="gsap-reveal-head">
        <h1>{page.title}</h1>
        <p className="legal-meta mono-text">{page.meta}</p>
      </div>

      <div className="legal-review-callout gsap-reveal-text" role="note">
        <AlertTriangle size={18} aria-hidden="true" />
        <div>
          <strong>{page.noticeTitle}</strong>
          <p>{page.noticeBody}</p>
        </div>
      </div>

      {page.sections.map((section) => (
        <section key={section.heading} className="gsap-reveal-text">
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
        </section>
      ))}

      {site.contactEmail && (
        <p style={{ marginTop: 18 }}>
          <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
        </p>
      )}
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
