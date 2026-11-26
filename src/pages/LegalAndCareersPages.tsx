import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Mail } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { siteConfig } from '../config/site'

export function PrivacyPage() {
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div className="ent-shell">
      <Navbar />
      <main className="legal-page surface-porcelain">
        <div className="ent-container legal-inner">
          <Link className="article-back-link" to="/">
            <ArrowLeft size={15} /> Back to Home
          </Link>
          <h1>Privacy Policy</h1>
          <p className="legal-meta mono-text">ZENTARO TECHNOLOGIES · DATA &amp; PRIVACY NOTICE</p>
          <p>
            Zentaro Technologies collects only the information you choose to submit through our project enquiry form or
            direct email correspondence. Enquiry details (name, business email, organisation, capability of interest,
            optional scope estimates, and project notes) are used strictly to evaluate and respond to your request.
          </p>
          <h2>Cookies &amp; Authentication</h2>
          <p>
            Public visitors can read capabilities, concepts, and Insights articles without third-party advertising
            trackers. Strictly necessary session cookies are issued only when an authorised editor signs in to the
            Insights CMS studio.
          </p>
          <h2>Contact</h2>
          <p>
            For questions about data handling or to request deletion of submitted enquiry records, write to{' '}
            <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export function TermsPage() {
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div className="ent-shell">
      <Navbar />
      <main className="legal-page surface-porcelain">
        <div className="ent-container legal-inner">
          <Link className="article-back-link" to="/">
            <ArrowLeft size={15} /> Back to Home
          </Link>
          <h1>Terms &amp; Conditions</h1>
          <p className="legal-meta mono-text">ZENTARO TECHNOLOGIES · WEBSITE TERMS</p>
          <p>
            Content published on this website—including concept demonstrations, architectural diagrams, and Insights
            perspectives—is provided for informational and capability overview purposes. Concept demonstrations illustrate
            technical thinking and are distinct from client production deployments.
          </p>
          <h2>Intellectual Property</h2>
          <p>
            The ZENTARO name, brand marks, visual architecture, and published editorial articles remain the intellectual
            property of Zentaro Technologies unless explicitly licensed otherwise in a written agreement.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export function CareersPage() {
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div className="ent-shell">
      <Navbar />
      <main className="legal-page surface-porcelain">
        <div className="ent-container legal-inner">
          <Link className="article-back-link" to="/">
            <ArrowLeft size={15} /> Back to Home
          </Link>
          <h1>Careers &amp; Collaboration</h1>
          <p className="legal-meta mono-text">FOUNDER-LED ENGINEERING PRACTICE</p>
          <p>
            Zentaro Technologies is a founder-led engineering team bringing together applied AI, software engineering,
            data architecture, cloud delivery, and information security.
          </p>
          <p>
            We do not publish synthetic job boards when roles are not actively open. However, we welcome thoughtful
            introductions from engineers, designers, and security practitioners who share our philosophy of curiosity,
            purpose, integrity, and continuous evolution.
          </p>
          {siteConfig.contactEmail && (
            <a className="ent-pill-primary" href={`mailto:${siteConfig.contactEmail}?subject=Zentaro%20Introduction`}>
              <Mail size={16} /> Introduce Yourself
            </a>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
