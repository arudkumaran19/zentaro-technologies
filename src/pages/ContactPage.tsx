import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Mail, MessageCircle } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import ProjectEnquiryForm from '../components/contact/ProjectEnquiryForm'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { trackEvent } from '../lib/analytics'
import { buildBreadcrumbJsonLd, buildWebPageJsonLd, useSeoMeta } from '../lib/seo'

export default function ContactPage() {
  const location = useLocation()
  const { locale, localizePath } = useI18n()
  const { ui, site } = useLocalizedData()
  const [selectedService, setSelectedService] = useState('')

  useEffect(() => {
    const state = location.state as { preselectedService?: string } | null
    if (state?.preselectedService) {
      setSelectedService(state.preselectedService)
    }
  }, [location.state])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  useSeoMeta({
    title: `${ui.contactSection.formTitle} | Zentaro Technologies`,
    description: ui.contactSection.intro,
    canonicalPath: '/contact',
    jsonLd: [
      buildWebPageJsonLd({
        title: `${ui.contactSection.formTitle} | Zentaro Technologies`,
        description: ui.contactSection.intro,
        path: localizePath('/contact'),
        inLanguage: locale,
      }),
      buildBreadcrumbJsonLd([
        { name: ui.common.backToHome.replace(/^Back to /i, ''), path: localizePath('/') },
        { name: ui.contactSection.formTitle, path: localizePath('/contact') },
      ]),
    ],
  })

  const whatsappUrl = (message: string) =>
    `https://wa.me/${site.whatsappNumber}?text=${encodeURIComponent(message)}`

  return (
    <div className="ent-shell" id="top">
      <a className="skip-link" href="#main">
        {ui.common.skipToMain}
      </a>

      <Navbar />

      <main id="main">
        <section className="ent-section surface-pearl has-atmosphere" style={{ paddingTop: '48px' }}>
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container">
            <div style={{ marginBottom: '20px' }}>
              <Link className="ent-back-link" to={localizePath('/')}>
                <ArrowLeft size={15} aria-hidden="true" /> {ui.common.backToHome}
              </Link>
            </div>

            <div className="ent-contact-grid">
              <div className="ent-contact-copy">
                <div>
                  <h1>{ui.contactSection.heading}</h1>
                  <p>{ui.contactSection.intro}</p>
                </div>

                <div className="ent-contact-channels">
                  {site.contactEmail && (
                    <a
                      className="ent-channel-card"
                      href={`mailto:${site.contactEmail}`}
                      onClick={() =>
                        trackEvent('contact_interaction', { label: 'contact_email_card', category: 'contact' })
                      }
                    >
                      <Mail size={18} aria-hidden="true" />
                      <div>
                        <span>{ui.contactSection.directEmail}</span>
                        <strong>{site.contactEmail}</strong>
                      </div>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  )}
                  {site.whatsappNumber && site.whatsappDisplay && (
                    <a
                      className="ent-channel-card"
                      href={whatsappUrl(ui.contactSection.whatsappMessage)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackEvent('contact_interaction', { label: 'contact_whatsapp_card', category: 'contact' })
                      }
                    >
                      <MessageCircle size={18} aria-hidden="true" />
                      <div>
                        <span>{ui.contactSection.whatsapp}</span>
                        <strong>{site.whatsappDisplay}</strong>
                      </div>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              <ProjectEnquiryForm
                selectedService={selectedService}
                onSelectService={setSelectedService}
                defaultSourceContext="contact_page"
              />
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
