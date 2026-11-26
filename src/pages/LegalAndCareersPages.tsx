import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Mail } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { openConsentPreferences } from '../lib/consent'
import { useSeoMeta } from '../lib/seo'

export function PrivacyPage() {
  const { localizePath } = useI18n()
  const { ui, site } = useLocalizedData()
  const page = ui.privacyPage

  useSeoMeta({
    title: ui.seo.privacyTitle,
    description: ui.seo.privacyDescription,
    canonicalPath: '/privacy',
  })

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div className="ent-shell">
      <Navbar />
      <main className="legal-page surface-porcelain" id="main">
        <div className="ent-container legal-inner">
          <Link className="article-back-link" to={localizePath('/')}>
            <ArrowLeft size={15} aria-hidden="true" /> {ui.common.backToHome}
          </Link>
          <h1>{page.title}</h1>
          <p className="legal-meta mono-text">{page.meta}</p>

          <div className="legal-review-callout" role="note">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
              <strong>{page.noticeTitle}</strong>
              <p>{page.noticeBody}</p>
            </div>
          </div>

          {page.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((text) => (
                <p key={text}>{text}</p>
              ))}
              {section.bullets && (
                <ul>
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
        </div>
      </main>
      <Footer />
    </div>
  )
}

export function TermsPage() {
  const { localizePath } = useI18n()
  const { ui, site } = useLocalizedData()
  const page = ui.termsPage

  useSeoMeta({
    title: ui.seo.termsTitle,
    description: ui.seo.termsDescription,
    canonicalPath: '/terms',
  })

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div className="ent-shell">
      <Navbar />
      <main className="legal-page surface-porcelain" id="main">
        <div className="ent-container legal-inner">
          <Link className="article-back-link" to={localizePath('/')}>
            <ArrowLeft size={15} aria-hidden="true" /> {ui.common.backToHome}
          </Link>
          <h1>{page.title}</h1>
          <p className="legal-meta mono-text">{page.meta}</p>

          <div className="legal-review-callout" role="note">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
              <strong>{page.noticeTitle}</strong>
              <p>{page.noticeBody}</p>
            </div>
          </div>

          {page.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((text) => (
                <p key={text}>{text}</p>
              ))}
              {section.bullets && (
                <ul>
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
        </div>
      </main>
      <Footer />
    </div>
  )
}

export function CareersPage() {
  const { localizePath } = useI18n()
  const { ui, site, careersPotentialAreas, partnershipCategories } = useLocalizedData()
  const page = ui.careersPage

  useSeoMeta({
    title: ui.seo.careersTitle,
    description: ui.seo.careersDescription,
    canonicalPath: '/careers',
  })

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div className="ent-shell">
      <Navbar />
      <main className="legal-page surface-porcelain" id="main">
        <div className="ent-container legal-inner">
          <Link className="article-back-link" to={localizePath('/')}>
            <ArrowLeft size={15} aria-hidden="true" /> {ui.common.backToHome}
          </Link>
          <h1>{page.title}</h1>
          <p className="legal-meta mono-text">{page.meta}</p>
          <p>{page.intro1}</p>
          <p>{page.intro2}</p>

          <h2>{page.practiceHeading}</h2>
          <ul className="legal-pill-list">
            {careersPotentialAreas.map((area) => (
              <li key={area}>{area}</li>
            ))}
          </ul>

          <h2>{page.partnersHeading}</h2>
          <p>{page.partnersIntro}</p>
          <ul className="legal-pill-list">
            {partnershipCategories.map((cat) => (
              <li key={cat}>{cat}</li>
            ))}
          </ul>

          {site.contactEmail && (
            <a className="ent-pill-primary" href={`mailto:${site.contactEmail}?subject=Zentaro%20Introduction`}>
              <Mail size={16} aria-hidden="true" /> {page.cta}
            </a>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
