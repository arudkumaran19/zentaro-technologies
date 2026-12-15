import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUp, ArrowUpRight, Facebook, Github, Instagram, Linkedin, Mail } from 'lucide-react'
import { useReducedMotion } from 'framer-motion'
import { extractLocaleFromPath } from '../../i18n/config'
import { useI18n } from '../../i18n/I18nContext'
import { useLocalizedData } from '../../i18n/useLocalizedData'
import { trackEvent } from '../../lib/analytics'
import { openConsentPreferences } from '../../lib/consent'
import { scrollToSection, scrollToTop } from '../../lib/motion'

interface FooterProps {
  onSelectCapability?: (index: number) => void
}

export default function Footer({ onSelectCapability: _onSelectCapability }: FooterProps) {
  const reducedMotion = Boolean(useReducedMotion())
  const location = useLocation()
  const navigate = useNavigate()
  const { localizePath } = useI18n()
  const { ui, site, services } = useLocalizedData()

  const socialItems = [
    { key: 'linkedin', label: 'LinkedIn', Icon: Linkedin, url: site.social.linkedin },
    { key: 'github', label: 'GitHub', Icon: Github, url: site.social.github },
    { key: 'instagram', label: 'Instagram', Icon: Instagram, url: site.social.instagram },
    { key: 'facebook', label: 'Facebook', Icon: Facebook, url: site.social.facebook },
  ]

  const { basePath } = extractLocaleFromPath(location.pathname)
  const isHomeRoute = basePath === '/'

  const navigateSection = (hash: string) => {
    trackEvent('nav_engagement', { label: `footer:${hash}`, category: 'footer' })
    if (!isHomeRoute) {
      navigate(`${localizePath('/')}${hash}`)
      return
    }
    scrollToSection(hash)
  }

  const configuredSocials = socialItems.filter((item) => Boolean(item.url))

  return (
    <footer className="ent-footer">
      <svg className="ent-footer-watermark" viewBox="0 0 770 505" fill="none" aria-hidden="true">
        <circle
          cx="490"
          cy="252"
          r="212"
          stroke="rgba(184, 155, 114, 0.1)"
          strokeWidth="1.25"
          strokeDasharray="6 10"
        />
        <polygon
          points="105,107 511,107 320,351 483,351 766,2 187,2"
          fill="none"
          stroke="rgba(200, 206, 216, 0.085)"
          strokeWidth="1.25"
        />
        <polygon
          points="2,503 660,503 765,368 232,404 426,151 281,147"
          fill="none"
          stroke="rgba(200, 206, 216, 0.085)"
          strokeWidth="1.25"
        />
      </svg>

      <div className="ent-container ent-footer-inner">
        <div className="ent-footer-lead">
          <div className="ent-footer-brand-block">
            <div className="ent-footer-mark-row">
              <img
                src="/images/zentaro-mark.webp"
                alt={ui.brand.markAlt}
                width="60"
                height="41"
                loading="lazy"
                decoding="async"
              />
              <div>
                <strong className="ent-footer-name">ZENTARO TECHNOLOGIES</strong>
                <span className="ent-footer-tagline">{site.primaryTagline}</span>
              </div>
            </div>
            <p className="ent-footer-positioning">
              {site.supportingTagline} {site.valueProposition}
            </p>
            <p className="ent-footer-promise">{site.domain}</p>

            {configuredSocials.length > 0 && (
              <div className="ent-footer-social" aria-label="Verified social channels">
                {configuredSocials.map(({ key, label, Icon, url }) => (
                  <a key={key} href={url} target="_blank" rel="noreferrer" aria-label={label}>
                    <Icon size={16} aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="ent-footer-columns">
            <div className="ent-footer-col">
              <h2>{ui.footer.servicesHeading}</h2>
              <ul>
                {services.map((service) => (
                  <li key={service.id}>
                    <Link to={localizePath(`/services/${service.id}`)}>{service.title}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="ent-footer-col">
              <h2>{ui.footer.companyHeading}</h2>
              <ul>
                <li>
                  <button type="button" onClick={() => navigateSection('#about')}>
                    {ui.footer.about}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#leadership')}>
                    {ui.footer.leadership}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#principles')}>
                    {ui.footer.philosophy}
                  </button>
                </li>
                <li>
                  <Link to={localizePath('/careers')}>{ui.footer.careers}</Link>
                </li>
                <li>
                  <Link to={localizePath('/impact')}>Zentaro Impact (Coming Soon)</Link>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#contact')}>
                    {ui.footer.contact}
                  </button>
                </li>
              </ul>
            </div>

            <div className="ent-footer-col">
              <h2>{ui.footer.resourcesHeading}</h2>
              <ul>
                <li>
                  <Link to={localizePath('/insights')}>{ui.footer.insights}</Link>
                </li>
                <li>
                  <Link to={localizePath('/academy')}>{ui.footer.academy ?? 'Zentaro Academy (Coming Soon)'}</Link>
                </li>
                <li>
                  <Link to={localizePath('/authors')}>Authors &amp; Contributors</Link>
                </li>
                <li>
                  <Link to={localizePath('/insights?filter=latest')}>{ui.footer.articles}</Link>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#technology')}>
                    {ui.footer.techPerspectives}
                  </button>
                </li>
              </ul>
            </div>

            <div className="ent-footer-col">
              <h2>{ui.footer.touchHeading}</h2>
              <ul>
                <li>
                  <button type="button" onClick={() => navigateSection('#contact')}>
                    {ui.footer.startProject}
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#contact')}>
                    {ui.footer.requestConsult}
                  </button>
                </li>
                {site.contactEmail && (
                  <li>
                    <a
                      href={`mailto:${site.contactEmail}`}
                      className="ent-footer-email"
                      data-tooltip="Send an email to Zentaro Technologies"
                      onClick={() => trackEvent('contact_interaction', { label: 'footer_email', category: 'contact' })}
                    >
                      <Mail size={14} aria-hidden="true" />
                      <span>{site.contactEmail}</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="ent-footer-bottom">
          <div>
            <span>© {new Date().getFullYear()} {ui.footer.rights}</span>
            <span> · {ui.footer.colomboLocation}</span>
          </div>

          <div className="ent-footer-legal">
            <Link to={localizePath('/privacy-policy')}>{ui.footer.privacy}</Link>
            <Link to={localizePath('/cookie-policy')}>{ui.footer.cookies ?? 'Cookie Policy'}</Link>
            <Link to={localizePath('/terms-and-conditions')}>{ui.footer.terms}</Link>
            <button
              type="button"
              data-tooltip="Manage cookie and privacy preferences"
              onClick={openConsentPreferences}
            >
              {ui.footer.cookiePreferences}
            </button>
            <span className="mono-text">{ui.footer.timezoneChip}</span>
            <button
              type="button"
              className="ent-back-top"
              onClick={() => scrollToTop(reducedMotion)}
              aria-label={ui.common.backToTop}
              data-tooltip="Scroll back to the top"
            >
              <ArrowUp size={14} aria-hidden="true" /> {ui.common.backToTop}
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
