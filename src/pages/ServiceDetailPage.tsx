import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import NotFoundPage from './NotFoundPage'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { trackEvent } from '../lib/analytics'
import { scrollToElement, scrollToTop, setupScrollReveal } from '../lib/motion'
import { buildBreadcrumbJsonLd, buildServiceJsonLd, buildWebPageJsonLd, useSeoMeta } from '../lib/seo'

function toDisciplineSlug(title: string): string {
  return `discipline-${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')}`
}

export default function ServiceDetailPage() {
  const { slug } = useParams()
  const location = useLocation()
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
    jsonLd: matched
      ? [
          buildWebPageJsonLd({
            title: `${service.title} | Zentaro Technologies`,
            description: `${service.line}. ${service.detail}`,
            path: localizePath(`/services/${service.id}`),
          }),
          buildServiceJsonLd({
            name: service.title,
            serviceType: service.shortTitle,
            description: `${service.line}. ${service.detail}`,
            path: localizePath(`/services/${service.id}`),
            image: service.image,
            offerings: service.offerings,
          }),
          buildBreadcrumbJsonLd([
            { name: 'Zentaro Technologies', path: localizePath('/') },
            { name: ui.nav.capabilities, path: `${localizePath('/')}#capabilities` },
            { name: service.title, path: localizePath(`/services/${service.id}`) },
          ]),
        ]
      : undefined,
  })

  useEffect(() => {
    if (!matched) return
    trackEvent('service_explore', {
      path: `/services/${service.id}`,
      label: service.id,
      category: 'service',
      capabilitySlug: service.id,
    })
    if (location.hash) {
      const targetId = location.hash.slice(1)
      const el = document.getElementById(targetId)
      if (el) {
        const timer = window.setTimeout(() => scrollToElement(el, 24, reducedMotion), 80)
        return () => window.clearTimeout(timer)
      }
    }
    scrollToTop(true)
  }, [matched, service.id, location.hash, reducedMotion])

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
                      trackEvent('cta_click', {
                        label: `discuss_${service.id}`,
                        category: 'service',
                        capabilitySlug: service.id,
                      })
                      navigate(`${localizePath('/')}#contact`, {
                        state: { preselectedService: service.title, sourceContext: location.pathname },
                      })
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
                <h2>{ui.servicePage.coreTitle}</h2>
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

          {service.disciplineGroups && service.disciplineGroups.length > 0 && (
            <div className="ent-container service-disciplines-wrap">
              <div className="service-section-head gsap-reveal-head">
                <span className="mono-badge">{ui.servicePage.disciplinesBadge}</span>
                <h2>{ui.servicePage.disciplinesHeading}</h2>
                <p>{service.disciplinesLead ?? ui.servicePage.disciplinesLead}</p>
              </div>

              <div
                className={
                  service.disciplineGroups.length === 4
                    ? 'service-disciplines-grid cols-2 gsap-reveal-group'
                    : 'service-disciplines-grid gsap-reveal-group'
                }
              >
                {service.disciplineGroups.map((group, idx) => (
                  <article
                    className="service-discipline-card"
                    key={group.title}
                    id={toDisciplineSlug(group.title)}
                  >
                    <div className="service-discipline-top">
                      <span className="mono-text service-discipline-num">0{idx + 1}</span>
                      <h3>{group.title}</h3>
                    </div>
                    <p className="service-discipline-summary">{group.summary}</p>
                    <ul className="service-discipline-list">
                      {group.items.map((item) => (
                        <li key={item}>
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="ent-section surface-mist service-story-section">
          <SectionAtmosphere variant="mist-matrix" />
          <div className="ent-container">
            <div className="service-story-card gsap-reveal-media">
              <figure className="service-story-media">
                <div className="service-story-frame">
                  <img
                    src={service.image}
                    srcSet={service.imageSrcSet}
                    sizes="(max-width: 767px) 92vw, (max-width: 1100px) 86vw, 680px"
                    alt={service.imageAlt}
                    style={{ objectPosition: service.imagePosition ?? 'center center' }}
                    width="1200"
                    height="896"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <figcaption className="service-story-caption">
                  <span>{service.imageCaption}</span>
                </figcaption>
              </figure>

              <div className="service-story-copy">
                <span className="mono-badge">
                  {service.n} · {ui.servicePage.archHeading}
                </span>
                <h2>{service.shortTitle} · {ui.servicePage.appsBadge}</h2>
                <p className="service-story-desc">
                  {ui.servicePage.archSubPrefix}
                  {service.title}
                  {ui.servicePage.archSubSuffix}
                </p>
                <ul className="service-story-highlights">
                  {service.applications.slice(0, 3).map((app) => (
                    <li key={app}>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>{app}</span>
                    </li>
                  ))}
                </ul>
                <div className="service-story-actions">
                  <button
                    type="button"
                    className="ent-pill-primary"
                    onClick={() => {
                      trackEvent('cta_click', { label: `story_discuss_${service.id}`, category: 'service' })
                      navigate(`${localizePath('/')}#contact`, {
                        state: { preselectedService: service.title, sourceContext: location.pathname },
                      })
                    }}
                  >
                    {ui.servicePage.discussPrefix}
                    {service.shortTitle} <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {service.relatedServices && service.relatedServices.length > 0 && (
              <div className="service-connected-wrap">
                <div className="service-section-head gsap-reveal-head">
                  <span className="mono-badge">{ui.servicePage.connectedBadge}</span>
                  <h2>{ui.servicePage.connectedHeading}</h2>
                  <p>{ui.servicePage.connectedLead}</p>
                </div>

                <div className="service-connected-grid gsap-reveal-group">
                  {service.relatedServices.map((rel) => {
                    const target = services.find((s) => s.id === rel.id)
                    if (!target) return null
                    return (
                      <Link
                        key={rel.id}
                        to={localizePath(`/services/${target.id}`)}
                        className="service-connected-card"
                      >
                        <div className="service-connected-meta">
                          <span className="mono-text">{target.n} · {rel.role}</span>
                          <ArrowRight size={15} aria-hidden="true" />
                        </div>
                        <h3>{target.title}</h3>
                        <p>{rel.summary}</p>
                        <span className="service-connected-cta">
                          {ui.servicePage.exploreDivisionCta || target.shortTitle}
                        </span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            )}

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
