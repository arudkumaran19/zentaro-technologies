import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUp, ArrowUpRight, Facebook, Github, Instagram, Linkedin, Mail, Shield, X } from 'lucide-react'
import { services } from '../../data/zentaroData'
import { siteConfig } from '../../config/site'

interface FooterProps {
  onSelectCapability?: (index: number) => void
}

const socialItems = [
  { key: 'linkedin', label: 'LinkedIn', Icon: Linkedin, url: siteConfig.social.linkedin },
  { key: 'github', label: 'GitHub', Icon: Github, url: siteConfig.social.github },
  { key: 'instagram', label: 'Instagram', Icon: Instagram, url: siteConfig.social.instagram },
  { key: 'facebook', label: 'Facebook', Icon: Facebook, url: siteConfig.social.facebook },
]

export default function Footer({ onSelectCapability: _onSelectCapability }: FooterProps) {
  const [cookieModalOpen, setCookieModalOpen] = useState(false)
  const [analyticsEnabled, setAnalyticsEnabled] = useState(() => {
    try {
      return localStorage.getItem('zentaro_cookie_analytics') === 'true'
    } catch {
      return false
    }
  })
  const [cookieSavedMsg, setCookieSavedMsg] = useState('')
  const location = useLocation()
  const navigate = useNavigate()

  const navigateSection = (hash: string) => {
    if (location.pathname !== '/') {
      navigate(`/${hash}`)
      return
    }
    const target = document.querySelector(hash)
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const saveCookiePreferences = () => {
    try {
      localStorage.setItem('zentaro_cookie_analytics', String(analyticsEnabled))
    } catch {
      // Storage unavailable
    }
    setCookieSavedMsg('Preferences saved.')
    window.setTimeout(() => {
      setCookieSavedMsg('')
      setCookieModalOpen(false)
    }, 900)
  }

  const configuredSocials = socialItems.filter((item) => Boolean(item.url))

  return (
    <footer className="ent-footer">
      {/* Restrained architectural brand-mark geometry */}
      <svg className="ent-footer-watermark" viewBox="0 0 420 280" fill="none" aria-hidden="true">
        <path
          d="M40 36 H380 V92 L154 188 H380 V244 H40 V188 L266 92 H40 Z"
          stroke="rgba(216, 220, 229, 0.08)"
          strokeWidth="1.25"
        />
        <circle cx="330" cy="140" r="118" stroke="rgba(184, 155, 114, 0.08)" strokeDasharray="4 8" />
      </svg>

      <div className="ent-container ent-footer-inner">
        <div className="ent-footer-lead">
          <div className="ent-footer-brand-block">
            <div className="ent-footer-mark-row">
              <img src="/images/zentaro-mark.webp" alt="ZENTARO Technologies mark" width="60" height="42" />
              <div>
                <strong className="ent-footer-name">ZENTARO TECHNOLOGIES</strong>
                <span className="ent-footer-tagline">Engineering intelligence. Building what&apos;s next.</span>
              </div>
            </div>
            <p className="ent-footer-positioning">
              Thoughtful digital engineering across AI systems, software platforms, data architecture, cloud delivery,
              and cybersecurity—shaped around the people and processes they serve.
            </p>
            <p className="ent-footer-promise">Build with curiosity. Lead with purpose. Evolve without limits.</p>

            {configuredSocials.length > 0 && (
              <div className="ent-footer-social" aria-label="Verified social channels">
                {configuredSocials.map(({ key, label, Icon, url }) => (
                  <a key={key} href={url} target="_blank" rel="noreferrer" aria-label={label}>
                    <Icon size={16} />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="ent-footer-columns">
            <div className="ent-footer-col">
              <h5>Services</h5>
              <ul>
                {services.map((service) => (
                  <li key={service.id}>
                    <Link to={`/services/${service.id}`}>
                      {service.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="ent-footer-col">
              <h5>Company</h5>
              <ul>
                <li>
                  <button type="button" onClick={() => navigateSection('#about')}>About Zentaro</button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#leadership')}>Leadership</button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#principles')}>Our Philosophy</button>
                </li>
                <li>
                  <Link to="/careers">Careers</Link>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#contact')}>Contact</button>
                </li>
              </ul>
            </div>

            <div className="ent-footer-col">
              <h5>Resources</h5>
              <ul>
                <li>
                  <Link to="/insights">Insights</Link>
                </li>
                <li>
                  <Link to="/insights?filter=latest">Articles</Link>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#technology')}>Technology Perspectives</button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#work')}>Working Concepts</button>
                </li>
                <li>
                  <Link to="/admin">Editorial CMS</Link>
                </li>
              </ul>
            </div>

            <div className="ent-footer-col">
              <h5>Get in Touch</h5>
              <ul>
                <li>
                  <button type="button" onClick={() => navigateSection('#contact')}>Start a Project</button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateSection('#contact')}>Request a Consultation</button>
                </li>
                {siteConfig.contactEmail && (
                  <li>
                    <a href={`mailto:${siteConfig.contactEmail}`} className="ent-footer-email">
                      <Mail size={14} aria-hidden="true" />
                      <span>General Enquiries</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  </li>
                )}
              </ul>
              {siteConfig.contactEmail && (
                <div className="ent-footer-direct-email">
                  <span>DIRECT CONTACT</span>
                  <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="ent-footer-bottom">
          <div className="ent-footer-legal">
            <span>© {new Date().getFullYear()} ZENTARO TECHNOLOGIES. ALL RIGHTS RESERVED.</span>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms &amp; Conditions</Link>
            <button type="button" onClick={() => setCookieModalOpen(true)}>
              Cookie Preferences
            </button>
          </div>

          <div className="ent-footer-meta">
            <span className="mono-text">ASIA / COLOMBO · UTC+05:30</span>
            <button
              type="button"
              className="ent-footer-top-btn"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              Back to top <ArrowUp size={14} />
            </button>
          </div>
        </div>
      </div>

      {cookieModalOpen && (
        <div className="ent-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cookie-title">
          <div className="ent-modal-card">
            <div className="ent-modal-head">
              <div className="ent-modal-title-group">
                <Shield size={18} />
                <h3 id="cookie-title">Cookie &amp; Session Preferences</h3>
              </div>
              <button
                type="button"
                className="ent-modal-close"
                onClick={() => setCookieModalOpen(false)}
                aria-label="Close cookie preferences"
              >
                <X size={18} />
              </button>
            </div>
            <p className="ent-modal-desc">
              Zentaro uses strictly necessary cookies only when an authorised editor signs in to the Insights CMS.
              Public visitors are not tracked by third-party advertising networks.
            </p>
            <div className="ent-cookie-row">
              <div>
                <strong>Strictly Necessary Session Cookies</strong>
                <small>Required for secure CMS authentication and CSRF/session protection.</small>
              </div>
              <span className="mono-badge">ALWAYS ACTIVE</span>
            </div>
            <label className="ent-cookie-row clickable">
              <div>
                <strong>Operational Diagnostics (Optional)</strong>
                <small>Remember local UI preferences across visits without third-party sharing.</small>
              </div>
              <input
                type="checkbox"
                checked={analyticsEnabled}
                onChange={(e) => setAnalyticsEnabled(e.target.checked)}
              />
            </label>
            <div className="ent-modal-actions">
              {cookieSavedMsg && <span className="ent-cookie-saved">{cookieSavedMsg}</span>}
              <button type="button" className="ent-pill-outline-dark" onClick={() => setCookieModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="ent-pill-primary" onClick={saveCookiePreferences}>
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  )
}
