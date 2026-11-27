import { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Compass, FileText, Home, Layers3 } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { scrollToTop, setupScrollReveal } from '../lib/motion'
import { useSeoMeta } from '../lib/seo'

export default function NotFoundPage() {
  const reducedMotion = Boolean(useReducedMotion())
  const pageRef = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const { localizePath } = useI18n()
  const { ui } = useLocalizedData()
  const nf = ui.notFound

  useSeoMeta({
    title: ui.seo.notFoundTitle,
    description: ui.seo.notFoundDescription,
    canonicalPath: location.pathname,
    noindex: true,
  })

  useEffect(() => {
    scrollToTop(true)
  }, [location.pathname])

  useEffect(() => setupScrollReveal(pageRef.current, reducedMotion), [reducedMotion])

  return (
    <div className="ent-shell" ref={pageRef}>
      <Navbar />

      <main className="notfound-page surface-navy has-atmosphere" id="main">
        <SectionAtmosphere variant="navy-grid" />
        <div className="ent-container notfound-inner">
          <div className="notfound-card gsap-reveal-head">
            <span className="mono-badge">{nf.badge}</span>
            <h1>{nf.heading}</h1>
            <p className="notfound-lead">
              {nf.leadPrefix}
              <code className="notfound-path">{location.pathname}</code>
              {nf.leadSuffix}
            </p>

            <div className="notfound-actions">
              <Link className="ent-pill-primary" to={localizePath('/')}>
                <Home size={16} aria-hidden="true" /> {nf.returnHome}
              </Link>
              <button
                type="button"
                className="ent-pill-outline"
                onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(localizePath('/')))}
              >
                <ArrowLeft size={16} aria-hidden="true" /> {nf.goBack}
              </button>
              <Link className="ent-pill-outline" to={`${localizePath('/')}#contact`}>
                {nf.contactCta} <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>

            <nav className="notfound-links-grid gsap-reveal-group" aria-label={ui.nav.primaryAria}>
              <Link className="notfound-dest" to={localizePath('/services/ai-systems')}>
                <Layers3 size={18} aria-hidden="true" />
                <div>
                  <strong>{nf.exploreTitle}</strong>
                  <span>{nf.exploreDesc}</span>
                </div>
              </Link>
              <Link className="notfound-dest" to={localizePath('/insights')}>
                <FileText size={18} aria-hidden="true" />
                <div>
                  <strong>{nf.insightsTitle}</strong>
                  <span>{nf.insightsDesc}</span>
                </div>
              </Link>
              <Link className="notfound-dest" to={`${localizePath('/')}#industries`}>
                <Compass size={18} aria-hidden="true" />
                <div>
                  <strong>{nf.industriesTitle}</strong>
                  <span>{nf.industriesDesc}</span>
                </div>
              </Link>
            </nav>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
