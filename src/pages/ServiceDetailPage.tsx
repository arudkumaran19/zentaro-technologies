import { useEffect, useRef } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import EnterpriseFlowDiagram from '../components/diagrams/EnterpriseFlowDiagram'
import NotFoundPage from './NotFoundPage'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { trackEvent } from '../lib/analytics'
import { scrollToTop, setupScrollReveal } from '../lib/motion'
import { useSeoMeta } from '../lib/seo'

export default function ServiceDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const reducedMotion = Boolean(useReducedMotion())
  const pageRef = useRef<HTMLDivElement>(null)
  const { localizePath } = useI18n()
  const { ui, services } = useLocalizedData()

  const matched = slug ? services.find((s) => s.id === slug) : services[0]
  const service = matched ?? services[0]
  const Icon = service.icon

  useSeoMeta({
    title: matched ? `${service.title} | Zentaro Technologies` : ui.seo.notFoundTitle,
    description: matched ? `${service.line}. ${service.detail}` : ui.seo.notFoundDescription,
    canonicalPath: matched ? `/services/${service.id}` : `/services/${slug ?? ''}`,
    ogImage: service.image,
    noindex: !matched,
  })

  useEffect(() => {
    if (!matched) return
    scrollToTop(true)
    trackEvent('service_explore', { path: `/services/${service.id}`, label: service.id, category: 'service' })
  }, [matched, service.id])

  useEffect(() => setupScrollReveal(pageRef.current, reducedMotion), [reducedMotion, service.id])

  if (slug && !matched) {
    return <NotFoundPage />
  }

  return (
    <div className="ent-shell" ref={pageRef}>
      <Navbar />

      <main id="main">
        <section className="service-hero surface-navy has-atmosphere">
          <SectionAtmosphere variant="navy-grid" />
          <div className="ent-container service-hero-inner">
            <Link className="service-back-link" to={`${localizePath('/')}#capabilities`}>
              <ArrowLeft size={15} aria-hidden="true" /> {ui.common.allCapabilities}
            </Link>

            <div className="service-hero-grid">
              <div className="gsap-reveal-head">
                <span className="mono-badge">
                  {service.n} · {ui.servicePage.divisionBadge}
                </span>
                <h1>{service.title}</h1>
                <p className="service-hero-line">{service.line}</p>
                <p className="service-hero-desc">{service.detail}</p>
                <div className="ent-hero-actions">
                  <button
                    type="button"
                    className="ent-pill-primary"
                    onClick={() => {
                      trackEvent('cta_click', { label: `discuss_${service.id}`, category: 'service' })
                      navigate(`${localizePath('/')}#contact`)
                    }}
                  >
                    {ui.servicePage.discussPrefix}
                    {service.shortTitle} <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <Link className="ent-pill-outline" to={localizePath('/insights')}>
                    {ui.servicePage.relatedInsights}
                  </Link>
                </div>
              </div>

              <div className="service-summary-card gsap-reveal-head">
                <div className="service-summary-icon">
                  <Icon size={24} aria-hidden="true" />
                </div>
                <h3>{ui.servicePage.coreTitle}</h3>
                <ul className="gsap-reveal-list">
                  {service.capabilities.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="service-outcome-box">
                  <span className="mono-text">{ui.servicePage.outcomeLabel}</span>
                  <p>{service.value}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="ent-section surface-porcelain has-atmosphere">
          <SectionAtmosphere variant="porcelain-grid" />
          <div className="ent-container service-catalog-grid gsap-reveal-group">
            <article className="service-catalog-card">
              <span className="mono-badge">{ui.servicePage.servicesBadge}</span>
              <h2>
                {ui.servicePage.servicesHeadingPrefix}
                {service.title}
              </h2>
              <ul className="service-chip-list gsap-reveal-list">
                {service.offerings.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
            <article className="service-catalog-card">
              <span className="mono-badge">{ui.servicePage.appsBadge}</span>
              <h2>{ui.servicePage.appsHeading}</h2>
              <ul className="service-chip-list gsap-reveal-list">
                {service.applications.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          </div>
        </section>

        <section className="ent-section surface-mist service-arch-section">
          <SectionAtmosphere variant="mist-matrix" />
          <div className="ent-container">
            <div className="ent-center-head gsap-reveal-head">
              <h2>{ui.servicePage.archHeading}</h2>
              <p>
                {ui.servicePage.archSubPrefix}
                {service.title}
                {ui.servicePage.archSubSuffix}
              </p>
            </div>

            <div className="service-flow-card gsap-reveal-media">
              <EnterpriseFlowDiagram kind={service.diagramKind} />
            </div>

            <div className="service-division-nav">
              {services.map((item) => (
                <Link
                  key={item.id}
                  to={localizePath(`/services/${item.id}`)}
                  className={item.id === service.id ? 'service-nav-chip active' : 'service-nav-chip'}
                >
                  <span className="mono-num">{item.n}</span> {item.title}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
