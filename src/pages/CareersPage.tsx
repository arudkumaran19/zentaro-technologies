import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  CloudCog,
  Code2,
  Cpu,
  Database,
  FileText,
  GraduationCap,
  Handshake,
  Layers,
  Microscope,
  Palette,
  Send,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { siteConfig } from '../config/site'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { ApiError, cmsApi, type CareerOpportunity } from '../lib/api'
import { trackEvent } from '../lib/analytics'
import { scrollToTop, setupScrollReveal, SPRING_PILL } from '../lib/motion'
import { buildBreadcrumbJsonLd, buildWebPageJsonLd, useSeoMeta } from '../lib/seo'

const PRACTICE_AREAS = [
  {
    title: 'Software Engineering',
    description: 'Full-stack TypeScript, resilient APIs, web platforms, and maintainable business systems.',
    icon: Code2,
  },
  {
    title: 'Artificial Intelligence and Machine Learning',
    description: 'Applied ML, computer vision, custom model pipelines, RAG architectures, and AI agents.',
    icon: Cpu,
  },
  {
    title: 'Data Engineering and Analytics',
    description: 'Data pipelines, warehouse modeling, telemetry, and decision-support analytics.',
    icon: Database,
  },
  {
    title: 'Cybersecurity',
    description: 'Application security, access governance, secure architecture, and data protection.',
    icon: ShieldCheck,
  },
  {
    title: 'Cloud and DevOps',
    description: 'Cloud infrastructure, CI/CD reliability, observability, and edge delivery systems.',
    icon: CloudCog,
  },
  {
    title: 'UI/UX and Product Design',
    description: 'Enterprise design systems, accessible interfaces, and clear product workflows.',
    icon: Palette,
  },
  {
    title: 'Business Development',
    description: 'Client discovery, strategic partnerships, scoping, and long-term advisory relationships.',
    icon: TrendingUp,
  },
  {
    title: 'Internships and Graduate Opportunities',
    description: 'Mentored engineering and research tracks for emerging builders and problem-solvers.',
    icon: GraduationCap,
  },
] as const

const COLLABORATION_PATHWAYS = [
  {
    title: 'Technology and implementation partners',
    description: 'Joint delivery for complex software, cloud, data, or AI transformation engagements.',
    icon: Layers,
  },
  {
    title: 'Freelance and independent specialists',
    description: 'Senior engineers, security specialists, and designers collaborating on focused scopes.',
    icon: Users,
  },
  {
    title: 'Research and academic collaborations',
    description: 'Applied AI, machine learning, and data systems research with universities and labs.',
    icon: Microscope,
  },
  {
    title: 'Business development and referral partnerships',
    description: 'Aligned commercial introductions and mutual client value creation across regions.',
    icon: Handshake,
  },
  {
    title: 'Strategic technology alliances',
    description: 'Ecosystem integrations, platform alliances, and co-engineered enterprise capabilities.',
    icon: Building2,
  },
] as const

const EXPERIENCE_LEVELS = [
  'Internship / Graduate',
  'Junior (1-2 years)',
  'Mid-Level (3-5 years)',
  'Senior (5+ years)',
  'Lead / Principal',
] as const

export default function CareersPage() {
  const reducedMotion = Boolean(useReducedMotion())
  const pageRef = useRef<HTMLDivElement>(null)
  const formsSectionRef = useRef<HTMLElement>(null)
  const location = useLocation()
  const { locale, localizePath } = useI18n()
  const { ui, careersPotentialAreas, partnershipCategories } = useLocalizedData()

  const [opportunities, setOpportunities] = useState<CareerOpportunity[]>([])
  const [opportunitiesLoaded, setOpportunitiesLoaded] = useState(false)
  const [activeFormTab, setActiveFormTab] = useState<'careers' | 'collaboration'>('careers')

  // Careers form state (controlled so values are preserved on error)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [areaOfInterest, setAreaOfInterest] = useState<string>(PRACTICE_AREAS[0].title)
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<number | undefined>(undefined)
  const [experienceLevel, setExperienceLevel] = useState<string>(EXPERIENCE_LEVELS[2])
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [coverLetter, setCoverLetter] = useState('')
  const [cvFile, setCvFile] = useState<File | null>(null)
  const [careerConsent, setCareerConsent] = useState(false)
  const [careerHp, setCareerHp] = useState('')
  const [careerStatus, setCareerStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [careerMessage, setCareerMessage] = useState('')
  const careerLoadedAtRef = useRef(Date.now())

  // Collaboration form state
  const [contactName, setContactName] = useState('')
  const [organisation, setOrganisation] = useState('')
  const [businessEmail, setBusinessEmail] = useState('')
  const [collabCategory, setCollabCategory] = useState<string>(COLLABORATION_PATHWAYS[0].title)
  const [websiteOrProfile, setWebsiteOrProfile] = useState('')
  const [proposal, setProposal] = useState('')
  const [collabConsent, setCollabConsent] = useState(false)
  const [collabHp, setCollabHp] = useState('')
  const [collabStatus, setCollabStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [collabMessage, setCollabMessage] = useState('')
  const collabLoadedAtRef = useRef(Date.now())

  const seoMeta = useMemo(() => {
    const title =
      locale === 'en'
        ? "Careers & Collaboration | Build What's Next With Zentaro Technologies"
        : ui.seo.careersTitle
    const description =
      locale === 'en'
        ? 'Explore engineering careers, internships, and strategic technology collaboration opportunities with Zentaro Technologies.'
        : ui.seo.careersDescription
    return {
      title,
      description,
      canonicalPath: '/careers',
      jsonLd: [
        buildWebPageJsonLd({
          title,
          description,
          path: localizePath('/careers'),
          inLanguage: locale,
        }),
        buildBreadcrumbJsonLd([
          { name: siteConfig.companyName, path: localizePath('/') },
          { name: 'Careers & Collaboration', path: localizePath('/careers') },
        ]),
      ],
    }
  }, [locale, localizePath])

  useSeoMeta(seoMeta)

  useEffect(() => {
    scrollToTop(true)
    cmsApi
      .getPublicOpportunities()
      .then((res) => {
        setOpportunities(Array.isArray(res?.opportunities) ? res.opportunities : [])
        setOpportunitiesLoaded(true)
      })
      .catch(() => {
        setOpportunities([])
        setOpportunitiesLoaded(true)
      })
  }, [])

  useEffect(() => {
    if (location.hash === '#collaborate') {
      setActiveFormTab('collaboration')
    } else if (location.hash === '#apply') {
      setActiveFormTab('careers')
    }
  }, [location.hash])

  useEffect(() => {
    const el = pageRef.current
    if (!el) return
    return setupScrollReveal(el, reducedMotion)
  }, [reducedMotion])

  const jumpToForm = (tab: 'careers' | 'collaboration', presetLabel?: string, opportunityId?: number) => {
    setActiveFormTab(tab)
    if (tab === 'careers' && presetLabel) {
      setAreaOfInterest(presetLabel)
      setSelectedOpportunityId(opportunityId)
      setCareerStatus('idle')
      setCareerMessage('')
    }
    if (tab === 'collaboration' && presetLabel) {
      setCollabCategory(presetLabel)
      setCollabStatus('idle')
      setCollabMessage('')
    }
    formsSectionRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
  }

  const handleCvChange = (file: File | null) => {
    if (!file) {
      setCvFile(null)
      return
    }
    const lower = file.name.toLowerCase()
    if (!lower.endsWith('.pdf') && !lower.endsWith('.doc') && !lower.endsWith('.docx')) {
      setCareerStatus('error')
      setCareerMessage('Please upload a PDF, DOC, or DOCX file.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setCareerStatus('error')
      setCareerMessage('CV file size must be 5 MB or smaller.')
      return
    }
    setCareerStatus('idle')
    setCareerMessage('')
    setCvFile(file)
  }

  const handleCareerSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || fullName.trim().length < 2) {
      setCareerStatus('error')
      setCareerMessage('Please enter your full name.')
      return
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setCareerStatus('error')
      setCareerMessage('Please enter a valid email address.')
      return
    }
    if (!cvFile) {
      setCareerStatus('error')
      setCareerMessage('Please attach your CV or resume (PDF, DOC, or DOCX, max 5 MB).')
      return
    }
    if (!coverLetter.trim() || coverLetter.trim().length < 20) {
      setCareerStatus('error')
      setCareerMessage('Please write a short introduction or cover letter (at least 20 characters).')
      return
    }
    if (!careerConsent) {
      setCareerStatus('error')
      setCareerMessage('Please confirm consent so we can review your application.')
      return
    }

    setCareerStatus('submitting')
    setCareerMessage('')
    try {
      const formData = new FormData()
      formData.append('fullName', fullName.trim())
      formData.append('email', email.trim())
      formData.append('phone', phone.trim())
      formData.append('areaOfInterest', areaOfInterest)
      formData.append('experienceLevel', experienceLevel)
      formData.append('linkedinUrl', linkedinUrl.trim())
      formData.append('coverLetter', coverLetter.trim())
      formData.append('consentAccepted', 'true')
      formData.append('sourcePage', location.pathname)
      formData.append('hp_company_ref', careerHp)
      formData.append('submittedAfterMs', String(Math.max(0, Date.now() - careerLoadedAtRef.current)))
      if (selectedOpportunityId) {
        formData.append('opportunityId', String(selectedOpportunityId))
      }
      formData.append('cv', cvFile)

      const res = await cmsApi.submitCareerApplication(formData)
      setCareerStatus('success')
      setCareerMessage(res.message)
      trackEvent('cta_click', { label: `career_apply:${areaOfInterest}`, category: 'careers', section: 'careers' })

      setFullName('')
      setEmail('')
      setPhone('')
      setLinkedinUrl('')
      setCoverLetter('')
      setCvFile(null)
      setSelectedOpportunityId(undefined)
      setCareerConsent(false)
      careerLoadedAtRef.current = Date.now()
    } catch (err) {
      setCareerStatus('error')
      setCareerMessage(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Unable to submit your application right now. Your form details have been preserved.',
      )
    }
  }

  const handleCollabSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!contactName.trim() || contactName.trim().length < 2) {
      setCollabStatus('error')
      setCollabMessage('Please enter your name.')
      return
    }
    if (!organisation.trim() || organisation.trim().length < 2) {
      setCollabStatus('error')
      setCollabMessage('Please enter your organisation or independent practice name.')
      return
    }
    if (!businessEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail.trim())) {
      setCollabStatus('error')
      setCollabMessage('Please enter a valid business email address.')
      return
    }
    if (!proposal.trim() || proposal.trim().length < 20) {
      setCollabStatus('error')
      setCollabMessage('Please provide your proposal details (at least 20 characters).')
      return
    }
    if (!collabConsent) {
      setCollabStatus('error')
      setCollabMessage('Please confirm consent so we can review your collaboration enquiry.')
      return
    }

    setCollabStatus('submitting')
    setCollabMessage('')
    try {
      const res = await cmsApi.submitCollaborationEnquiry({
        contactName: contactName.trim(),
        organisation: organisation.trim(),
        businessEmail: businessEmail.trim(),
        category: collabCategory,
        websiteOrProfile: websiteOrProfile.trim(),
        proposal: proposal.trim(),
        consentAccepted: true,
        sourcePage: location.pathname,
        hp_company_ref: collabHp,
        submittedAfterMs: Math.max(0, Date.now() - collabLoadedAtRef.current),
      })
      setCollabStatus('success')
      setCollabMessage(res.message)
      trackEvent('cta_click', { label: `collab_submit:${collabCategory}`, category: 'collaboration', section: 'careers' })

      setContactName('')
      setOrganisation('')
      setBusinessEmail('')
      setWebsiteOrProfile('')
      setProposal('')
      setCollabConsent(false)
      collabLoadedAtRef.current = Date.now()
    } catch (err) {
      setCollabStatus('error')
      setCollabMessage(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Unable to submit your collaboration proposal right now. Your details have been preserved.',
      )
    }
  }

  return (
    <div className="ent-shell" ref={pageRef}>
      <a className="skip-link" href="#main">
        {ui.common.skipToMain}
      </a>
      <Navbar />

      <main id="main">
        {/* A. Careers & Collaboration Hero */}
        <section className="ent-section surface-pearl has-atmosphere careers-hero-section">
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container careers-container">
            <Link to={localizePath('/')} className="legal-back-link">
              <ArrowLeft size={16} aria-hidden="true" /> {ui.common.backToHome}
            </Link>

            <div className="careers-hero-grid gsap-reveal-head">
              <div>
                <span className="ent-kicker mono-text">CAREERS &amp; COLLABORATIONS</span>
                <h1>{locale === 'en' ? "Build What's Next With Zentaro." : ui.careersPage.title}</h1>
                <p className="careers-hero-lead">
                  {locale === 'en'
                    ? 'Zentaro Technologies is an engineering-led company built around continuous learning, practical innovation, and accountable delivery. We welcome thoughtful engineers, applied AI specialists, designers, and aligned organisations interested in building dependable technology together.'
                    : ui.careersPage.intro1}
                </p>
                <div className="careers-hero-actions">
                  <button
                    type="button"
                    className="ent-pill-primary"
                    onClick={() => jumpToForm('careers')}
                  >
                    <Briefcase size={16} aria-hidden="true" /> Submit an Application
                  </button>
                  <button
                    type="button"
                    className="ent-pill-outline-dark"
                    onClick={() => jumpToForm('collaboration')}
                  >
                    <Handshake size={16} aria-hidden="true" /> Propose a Collaboration
                  </button>
                </div>
              </div>

              <div className="careers-principles-card">
                <span className="mono-text careers-card-eyebrow">HOW WE WORK</span>
                <ul>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>Engineering rigor before hype: maintainable architecture, clear ownership, and real testing.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>Continuous learning across AI systems, software engineering, cloud, data, and security.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>Remote-capable collaboration connecting Sri Lanka engineering talent with global partners.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* B. Open Opportunities & Practice Areas */}
        <section className="ent-section surface-porcelain has-atmosphere" id="opportunities">
          <SectionAtmosphere variant="porcelain-grid" />
          <div className="ent-container careers-container">
            <div className="ent-center-head gsap-reveal-head">
              <h2>{locale === 'en' ? 'Opportunities at Zentaro' : ui.careersPage.practiceHeading}</h2>
              <p>
                {locale === 'en'
                  ? 'Approved open roles appear below as they become active. If no listed role matches your background, you can still introduce yourself across our core practice areas.'
                  : ui.careersPage.intro2}
              </p>
            </div>

            {opportunitiesLoaded && opportunities.length > 0 ? (
              <div className="careers-openings-grid gsap-reveal-group">
                {opportunities.map((opp) => (
                  <article key={opp.id} className="careers-opening-card">
                    <div className="careers-opening-meta">
                      <span className="ent-badge mono-text">{opp.department}</span>
                      <span className="mono-text careers-opening-type">
                        {opp.employmentType} &middot; {opp.location}
                      </span>
                    </div>
                    <h3>{opp.title}</h3>
                    <p>{opp.summary}</p>
                    <div className="careers-opening-footer">
                      <span className="mono-text">{opp.experienceLevel}</span>
                      <button
                        type="button"
                        className="ent-link-action"
                        onClick={() => jumpToForm('careers', opp.title, opp.id)}
                      >
                        Apply for this role <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="careers-empty-openings">
                <Briefcase size={18} aria-hidden="true" />
                <div>
                  <strong>No specific vacancies are published at this moment.</strong>
                  <p>
                    We do not list placeholder roles. However, we actively review general applications from strong
                    engineers, researchers, designers, and graduates across the practice areas below.
                  </p>
                </div>
              </div>
            )}

            <div className="careers-areas-grid gsap-reveal-group">
              {PRACTICE_AREAS.map((area, idx) => {
                const Icon = area.icon
                const localizedTitle =
                  locale !== 'en' && careersPotentialAreas[idx] ? careersPotentialAreas[idx] : area.title
                return (
                  <button
                    key={area.title}
                    type="button"
                    className="careers-area-card"
                    onClick={() => jumpToForm('careers', localizedTitle)}
                  >
                    <span className="careers-area-icon">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <div className="careers-area-copy">
                      <h3>{localizedTitle}</h3>
                      <p>{area.description}</p>
                    </div>
                    <ArrowRight size={15} className="careers-area-arrow" aria-hidden="true" />
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* C. Collaboration Opportunities */}
        <section className="ent-section surface-mist has-atmosphere" id="collaborate">
          <SectionAtmosphere variant="mist-matrix" />
          <div className="ent-container careers-container">
            <div className="ent-center-head gsap-reveal-head">
              <h2>{locale === 'en' ? 'Collaboration Pathways' : ui.careersPage.partnersHeading}</h2>
              <p>
                {locale === 'en'
                  ? 'Beyond full-time hiring, Zentaro collaborates with independent specialists, delivery partners, academic researchers, and strategic technology alliances.'
                  : ui.careersPage.partnersIntro}
              </p>
            </div>

            <div className="careers-collab-grid gsap-reveal-group">
              {COLLABORATION_PATHWAYS.map((pathway, idx) => {
                const Icon = pathway.icon
                const localizedTitle =
                  locale !== 'en' && partnershipCategories[idx] ? partnershipCategories[idx] : pathway.title
                return (
                  <article key={pathway.title} className="careers-collab-card">
                    <span className="careers-area-icon">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <h3>{localizedTitle}</h3>
                    <p>{pathway.description}</p>
                    <button
                      type="button"
                      className="ent-link-action"
                      onClick={() => jumpToForm('collaboration', localizedTitle)}
                    >
                      {locale === 'en' ? 'Propose partnership' : ui.careersPage.cta}{' '}
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* D. Application & Collaboration Forms */}
        <section className="ent-section surface-pearl has-atmosphere" id="apply" ref={formsSectionRef}>
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container careers-container">
            <div className="careers-form-shell">
              <div className="careers-tab-bar" role="tablist" aria-label="Careers and collaboration forms">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFormTab === 'careers'}
                  className={`careers-tab-btn${activeFormTab === 'careers' ? ' is-active' : ''}`}
                  data-tooltip="Submit an employment or internship application"
                  onClick={() => setActiveFormTab('careers')}
                >
                  {activeFormTab === 'careers' && (
                    <motion.span
                      layoutId="careers-tab-indicator"
                      transition={reducedMotion ? { duration: 0 } : SPRING_PILL}
                      className="careers-tab-pill"
                      aria-hidden="true"
                    />
                  )}
                  <span className="careers-tab-label">
                    <Briefcase size={16} aria-hidden="true" /> Employment &amp; Talent Application
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFormTab === 'collaboration'}
                  className={`careers-tab-btn${activeFormTab === 'collaboration' ? ' is-active' : ''}`}
                  data-tooltip="Propose a technology, research, or delivery partnership"
                  onClick={() => setActiveFormTab('collaboration')}
                >
                  {activeFormTab === 'collaboration' && (
                    <motion.span
                      layoutId="careers-tab-indicator"
                      transition={reducedMotion ? { duration: 0 } : SPRING_PILL}
                      className="careers-tab-pill"
                      aria-hidden="true"
                    />
                  )}
                  <span className="careers-tab-label">
                    <Handshake size={16} aria-hidden="true" /> Collaboration &amp; Partnership Proposal
                  </span>
                </button>
              </div>

              {activeFormTab === 'careers' ? (
                <form className="careers-form" onSubmit={handleCareerSubmit} noValidate>
                  <div className="ent-form-header">
                    <h2>Apply to Zentaro Technologies</h2>
                    <p>
                      Attach your CV (PDF, DOC, or DOCX up to 5 MB). Applications are delivered directly to our
                      hiring inbox and reviewed confidentially by authorised Zentaro personnel.
                    </p>
                  </div>

                  <div className="ent-honeypot" aria-hidden="true">
                    <label htmlFor="career-hp">Reference</label>
                    <input
                      id="career-hp"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={careerHp}
                      onChange={(e) => setCareerHp(e.target.value)}
                    />
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="career-name">
                      Full Name *
                      <input
                        id="career-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your full name"
                      />
                    </label>
                    <label htmlFor="career-email">
                      Email Address *
                      <input
                        id="career-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                      />
                    </label>
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="career-phone">
                      Phone Number
                      <input
                        id="career-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+94 77 000 0000"
                      />
                    </label>
                    <label htmlFor="career-area">
                      Position or Area of Interest *
                      <select
                        id="career-area"
                        value={areaOfInterest}
                        onChange={(e) => {
                          setAreaOfInterest(e.target.value)
                          const matched = opportunities.find((o) => o.title === e.target.value)
                          setSelectedOpportunityId(matched?.id)
                        }}
                      >
                        {opportunities.map((opp) => (
                          <option key={`opp-${opp.id}`} value={opp.title}>
                            Open Role: {opp.title}
                          </option>
                        ))}
                        {PRACTICE_AREAS.map((area) => (
                          <option key={area.title} value={area.title}>
                            {area.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="career-exp">
                      Experience Level *
                      <select
                        id="career-exp"
                        value={experienceLevel}
                        onChange={(e) => setExperienceLevel(e.target.value)}
                      >
                        {EXPERIENCE_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label htmlFor="career-linkedin">
                      LinkedIn or Portfolio URL
                      <input
                        id="career-linkedin"
                        type="url"
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        placeholder="https://linkedin.com/in/..."
                      />
                    </label>
                  </div>

                  <div className="careers-upload-field">
                    <label htmlFor="career-cv">
                      CV / Resume (PDF, DOC, DOCX · Max 5 MB) *
                    </label>
                    <label className="careers-file-drop" htmlFor="career-cv">
                      <Upload size={18} aria-hidden="true" />
                      <span>
                        {cvFile
                          ? `${cvFile.name} (${(cvFile.size / 1024).toFixed(0)} KB)`
                          : 'Choose a PDF, DOC, or DOCX file to attach'}
                      </span>
                      <input
                        id="career-cv"
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={(e) => handleCvChange(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </div>

                  <label htmlFor="career-cover">
                    Cover Letter or Short Introduction *
                    <textarea
                      id="career-cover"
                      rows={5}
                      required
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      placeholder="Share your engineering background, projects you are proud of, and how you would like to contribute at Zentaro."
                    />
                  </label>

                  <label className="careers-consent-check" htmlFor="career-consent">
                    <input
                      id="career-consent"
                      type="checkbox"
                      checked={careerConsent}
                      onChange={(e) => setCareerConsent(e.target.checked)}
                    />
                    <span>
                      I consent to Zentaro Technologies processing my application and CV solely for recruitment
                      evaluation in accordance with the{' '}
                      <Link to={localizePath('/privacy-policy')}>Privacy Policy</Link>.
                    </span>
                  </label>

                  {careerStatus === 'error' && (
                    <div className="ent-form-feedback is-error" role="alert">
                      <ShieldAlert size={16} aria-hidden="true" /> {careerMessage}
                    </div>
                  )}
                  {careerStatus === 'success' && (
                    <div className="ent-form-feedback is-success" role="status">
                      <CheckCircle2 size={16} aria-hidden="true" /> {careerMessage}
                    </div>
                  )}

                  <button type="submit" className="ent-pill-primary" disabled={careerStatus === 'submitting'}>
                    <Send size={15} aria-hidden="true" />{' '}
                    {careerStatus === 'submitting' ? 'Submitting Application...' : 'Submit Application'}
                  </button>
                </form>
              ) : (
                <form className="careers-form" onSubmit={handleCollabSubmit} noValidate>
                  <div className="ent-form-header">
                    <h2>Propose a Collaboration</h2>
                    <p>
                      Share how you or your organisation would like to collaborate with Zentaro Technologies.
                    </p>
                  </div>

                  <div className="ent-honeypot" aria-hidden="true">
                    <label htmlFor="collab-hp">Reference</label>
                    <input
                      id="collab-hp"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={collabHp}
                      onChange={(e) => setCollabHp(e.target.value)}
                    />
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="collab-name">
                      Your Name *
                      <input
                        id="collab-name"
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Your full name"
                      />
                    </label>
                    <label htmlFor="collab-org">
                      Organisation or Practice *
                      <input
                        id="collab-org"
                        type="text"
                        required
                        value={organisation}
                        onChange={(e) => setOrganisation(e.target.value)}
                        placeholder="Company, lab, or independent practice"
                      />
                    </label>
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="collab-email">
                      Business Email *
                      <input
                        id="collab-email"
                        type="email"
                        required
                        value={businessEmail}
                        onChange={(e) => setBusinessEmail(e.target.value)}
                        placeholder="name@organisation.com"
                      />
                    </label>
                    <label htmlFor="collab-category">
                      Collaboration Category *
                      <select
                        id="collab-category"
                        value={collabCategory}
                        onChange={(e) => setCollabCategory(e.target.value)}
                      >
                        {COLLABORATION_PATHWAYS.map((p) => (
                          <option key={p.title} value={p.title}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label htmlFor="collab-website">
                    Website or Professional Profile
                    <input
                      id="collab-website"
                      type="url"
                      value={websiteOrProfile}
                      onChange={(e) => setWebsiteOrProfile(e.target.value)}
                      placeholder="https://..."
                    />
                  </label>

                  <label htmlFor="collab-proposal">
                    Proposal or Message *
                    <textarea
                      id="collab-proposal"
                      rows={5}
                      required
                      value={proposal}
                      onChange={(e) => setProposal(e.target.value)}
                      placeholder="Describe the collaboration scope, capabilities, or partnership idea."
                    />
                  </label>

                  <label className="careers-consent-check" htmlFor="collab-consent">
                    <input
                      id="collab-consent"
                      type="checkbox"
                      checked={collabConsent}
                      onChange={(e) => setCollabConsent(e.target.checked)}
                    />
                    <span>
                      I consent to Zentaro Technologies reviewing this partnership enquiry in accordance with the{' '}
                      <Link to={localizePath('/privacy-policy')}>Privacy Policy</Link>.
                    </span>
                  </label>

                  {collabStatus === 'error' && (
                    <div className="ent-form-feedback is-error" role="alert">
                      <ShieldAlert size={16} aria-hidden="true" /> {collabMessage}
                    </div>
                  )}
                  {collabStatus === 'success' && (
                    <div className="ent-form-feedback is-success" role="status">
                      <CheckCircle2 size={16} aria-hidden="true" /> {collabMessage}
                    </div>
                  )}

                  <button type="submit" className="ent-pill-primary" disabled={collabStatus === 'submitting'}>
                    <FileText size={15} aria-hidden="true" />{' '}
                    {collabStatus === 'submitting' ? 'Sending Proposal...' : 'Submit Collaboration Proposal'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
