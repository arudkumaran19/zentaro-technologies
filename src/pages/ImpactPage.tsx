import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Compass,
  Eye,
  FileBarChart2,
  HandHeart,
  Handshake,
  HeartHandshake,
  Laptop,
  Lightbulb,
  Pause,
  Play,
  Scale,
  ShieldCheck,
  Sprout,
  Users,
  Wallet,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { preloadImages } from '../lib/imagePreload'
import { ApiError, cmsApi } from '../lib/api'
import { useI18n } from '../i18n/I18nContext'
import { trackEvent } from '../lib/analytics'
import { useSeoMeta } from '../lib/seo'

const SITE_URL = 'https://zentarotechs.com'

type ImpactAreaValue =
  | 'volunteering'
  | 'educational-collaboration'
  | 'nonprofit-partnerships'
  | 'community-initiatives'
  | 'general-enquiries'

const PILLARS = [
  {
    number: '01',
    title: 'Digital Education & Accessibility',
    purpose: 'Make technology knowledge and digital learning opportunities more accessible.',
    image: '/images/impact/impact-education.webp',
    alt: 'Students learning digital literacy and programming together on laptops in a sunlit community classroom',
    activities: [
      'Free introductory technology workshops.',
      'Digital literacy and programming education.',
      'Learning opportunities for students with limited resources.',
      'Potential computer and learning-resource donation initiatives.',
      'Collaboration with educational institutions.',
    ],
  },
  {
    number: '02',
    title: 'Youth Empowerment',
    purpose: 'Encourage young people to develop practical skills, confidence and opportunities in technology.',
    image: '/images/impact/impact-youth.webp',
    alt: 'An aspiring young software developer sharing interface wireframes in a sketchbook with a senior engineer mentor',
    activities: [
      'Mentorship for aspiring developers.',
      'Career guidance and technology awareness sessions.',
      'Portfolio-building guidance.',
      'Practical learning opportunities.',
      'Support for emerging innovators.',
    ],
  },
  {
    number: '03',
    title: 'Technology for Good',
    purpose: "Explore ways to apply Zentaro's technical capabilities to real-world community challenges.",
    image: '/images/impact/impact-tech-good.webp',
    alt: 'Software engineers collaborating with a nonprofit coordinator over digital platform layouts in a bright office',
    activities: [
      'Technology assistance for selected nonprofit organisations.',
      'Website and digital platform development for eligible community organisations.',
      'Digital transformation guidance.',
      'Cybersecurity awareness.',
      'Technology solutions addressing relevant social challenges.',
    ],
  },
  {
    number: '04',
    title: 'Community Welfare',
    purpose: 'Explore responsible ways to contribute to community well-being.',
    image: '/images/impact/impact-community.webp',
    alt: 'Community volunteers calmly organising essential food and household supplies in a sunlit community hall',
    activities: [
      'Participation in selected community-support initiatives.',
      'Potential food and essential-resource assistance programmes.',
      'Disaster-relief support where appropriate.',
      'Collaboration with established charitable organisations.',
    ],
  },
] as const

const PLANNED_INITIATIVES = [
  {
    title: 'Code for Communities',
    description: 'Planned free coding and digital-literacy learning opportunities.',
    icon: Code2,
  },
  {
    title: 'Future Innovators',
    description: 'Planned mentorship and guidance for aspiring technology students.',
    icon: Lightbulb,
  },
  {
    title: 'Tech for Nonprofits',
    description: 'Planned technical assistance for selected nonprofit organisations.',
    icon: ShieldCheck,
  },
  {
    title: 'Digital Access',
    description: 'Planned efforts to improve access to computers and digital learning resources.',
    icon: Laptop,
  },
  {
    title: 'Community Care',
    description: 'Planned participation in selected community welfare and support activities.',
    icon: HandHeart,
  },
] as const

const CONTRIBUTION_METHODS = [
  {
    title: 'Financial Contributions',
    description: 'Potential donations and sponsorships when resources permit.',
    icon: Wallet,
  },
  {
    title: 'Technical Contributions',
    description: 'Using engineering expertise to help solve relevant problems.',
    icon: Code2,
  },
  {
    title: 'Knowledge Sharing',
    description: 'Educational workshops, mentoring and digital-skills development.',
    icon: BookOpen,
  },
  {
    title: 'Partnerships',
    description: 'Exploring collaboration with appropriate community organisations and institutions.',
    icon: Handshake,
  },
] as const

const GUIDING_PRINCIPLES = [
  {
    title: 'Responsibility',
    description: 'Contribute within our capabilities and resources.',
    icon: Scale,
  },
  {
    title: 'Transparency',
    description: 'Communicate activities, decisions and outcomes honestly.',
    icon: Eye,
  },
  {
    title: 'Sustainability',
    description: 'Build initiatives that can continue responsibly.',
    icon: Sprout,
  },
  {
    title: 'Inclusion',
    description: 'Aim to create opportunities for people from different backgrounds.',
    icon: Users,
  },
  {
    title: 'Collaboration',
    description: 'Work with suitable organisations and communities.',
    icon: HeartHandshake,
  },
  {
    title: 'Accountability',
    description: 'Measure actual outcomes rather than make unsupported claims.',
    icon: Compass,
  },
] as const

const FUTURE_REPORTING_AREAS = [
  'People reached through educational initiatives.',
  'Learning sessions delivered.',
  'Organisations supported.',
  'Technical contributions completed.',
  'Resources contributed.',
  'Community outcomes.',
] as const

const INTEREST_AREAS: Array<{ value: ImpactAreaValue; label: string }> = [
  { value: 'volunteering', label: 'Volunteering' },
  { value: 'educational-collaboration', label: 'Educational Collaboration' },
  { value: 'nonprofit-partnerships', label: 'Nonprofit Partnerships' },
  { value: 'community-initiatives', label: 'Community Initiatives' },
  { value: 'general-enquiries', label: 'General Enquiries' },
]

export default function ImpactPage() {
  const { locale, localizePath } = useI18n()
  const reducedMotion = Boolean(useReducedMotion())
  const purposeRef = useRef<HTMLElement | null>(null)
  const stayConnectedRef = useRef<HTMLElement | null>(null)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [areaOfInterest, setAreaOfInterest] = useState<ImpactAreaValue>('educational-collaboration')
  const [organisation, setOrganisation] = useState('')
  const [message, setMessage] = useState('')
  const [consentUpdates, setConsentUpdates] = useState(false)
  const [honeypot, setHoneypot] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState<{ referenceCode: string; message: string } | null>(null)
  const [activePillarIndex, setActivePillarIndex] = useState(0)
  const [isCompactViewport, setIsCompactViewport] = useState(false)
  const [autoplayPaused, setAutoplayPaused] = useState(false)
  const [stageHovered, setStageHovered] = useState(false)
  const [pillarsInView, setPillarsInView] = useState(false)
  const pillarsSectionRef = useRef<HTMLElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const activePillarRef = useRef(0)
  const wheelLockUntilRef = useRef(0)

  useEffect(() => {
    activePillarRef.current = activePillarIndex
  }, [activePillarIndex])

  useEffect(() => {
    const checkViewport = () => setIsCompactViewport(window.innerWidth < 860)
    checkViewport()
    window.addEventListener('resize', checkViewport, { passive: true })
    return () => window.removeEventListener('resize', checkViewport)
  }, [])

  useEffect(() => {
    preloadImages(PILLARS.map((p) => p.image))
  }, [])

  // Observe whether #impact-pillars is in view for autoplay
  useEffect(() => {
    const el = pillarsSectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setPillarsInView(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setPillarsInView(Boolean(entries[0]?.isIntersecting))
      },
      { threshold: 0.3 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Autoplay Coverflow every 4.5s while visible and not paused/hovered/reducedMotion
  useEffect(() => {
    if (reducedMotion || autoplayPaused || stageHovered || !pillarsInView) return
    const timer = window.setInterval(() => {
      setActivePillarIndex((prev) => (prev + 1) % PILLARS.length)
    }, 4500)
    return () => window.clearInterval(timer)
  }, [reducedMotion, autoplayPaused, stageHovered, pillarsInView])

  // Wheel-to-advance Coverflow only once the Coverflow stage is framed inside the viewport
  useEffect(() => {
    const el = pillarsSectionRef.current
    if (!el || isCompactViewport) return

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 14) return
      const stageEl = stageRef.current
      if (!stageEl) return

      const stageRect = stageEl.getBoundingClientRect()
      const vh = window.innerHeight
      const cur = activePillarRef.current
      const scrollingDown = e.deltaY > 0
      const scrollingUp = e.deltaY < 0

      // Ensure Coverflow stage is cleanly inside the viewport before capturing scroll
      if (scrollingDown) {
        const readyDown = stageRect.bottom <= vh - 10 || stageRect.top <= 84
        if (!readyDown || cur >= PILLARS.length - 1) return
        e.preventDefault()
        e.stopPropagation()
        const now = Date.now()
        if (now < wheelLockUntilRef.current) return
        wheelLockUntilRef.current = now + 420
        setActivePillarIndex(cur + 1)
      } else if (scrollingUp) {
        const readyUp = stageRect.top >= 68 || stageRect.bottom >= vh - 84
        if (!readyUp || cur <= 0) return
        e.preventDefault()
        e.stopPropagation()
        const now = Date.now()
        if (now < wheelLockUntilRef.current) return
        wheelLockUntilRef.current = now + 420
        setActivePillarIndex(cur - 1)
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [isCompactViewport])

  const prevPillar = () => setActivePillarIndex((prev) => (prev - 1 + PILLARS.length) % PILLARS.length)
  const nextPillar = () => setActivePillarIndex((prev) => (prev + 1) % PILLARS.length)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  const canonicalPath = locale === 'en' ? '/impact' : `/${locale}/impact`
  const canonicalUrl = `${SITE_URL}${canonicalPath}`

  useSeoMeta({
    title: 'Zentaro Impact | Technology for Positive Change',
    description:
      'Discover Zentaro Impact, a planned social-impact initiative focused on digital education, youth empowerment, technology accessibility and community development.',
    canonicalPath,
    ogType: 'website',
    ogImage: `${SITE_URL}/images/impact/impact-hero.webp`,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Zentaro Impact | Technology for Positive Change',
        description:
          'Discover Zentaro Impact, a planned social-impact initiative focused on digital education, youth empowerment, technology accessibility and community development.',
        url: canonicalUrl,
        isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'Zentaro Technologies' },
        publisher: { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'Zentaro Technologies' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}${locale === 'en' ? '/' : `/${locale}/`}` },
          { '@type': 'ListItem', position: 2, name: 'Zentaro Impact', item: canonicalUrl },
        ],
      },
    ],
  })

  const scrollToSection = (el: HTMLElement | null) => {
    if (!el) return
    el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitError('')
    setSubmitSuccess(null)

    if (!consentUpdates) {
      setSubmitError('Please confirm consent to stay connected with Zentaro Impact updates.')
      return
    }

    setSubmitting(true)
    try {
      const res = await cmsApi.submitImpactInterest({
        fullName: fullName.trim(),
        email: email.trim(),
        areaOfInterest,
        organisation: organisation.trim() || undefined,
        message: message.trim() || undefined,
        consentUpdates: true,
        website: honeypot,
        sourcePage: canonicalPath,
      })
      trackEvent('enquiry_submit', {
        category: 'zentaro_impact',
        label: areaOfInterest,
      })
      setSubmitSuccess({
        referenceCode: res.referenceCode,
        message: res.message,
      })
      setFullName('')
      setEmail('')
      setOrganisation('')
      setMessage('')
      setConsentUpdates(false)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message)
      } else {
        setSubmitError('Unable to submit your enquiry right now. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="ent-shell">
      <Navbar />

      <main className="impact-main">
        {/* 1. HERO SECTION */}
        <section className="ent-section surface-pearl has-atmosphere impact-hero-section">
          <div className="impact-hero-backdrop" aria-hidden="true">
            <img
              src="/images/impact/impact-hero.webp"
              alt=""
              width={1280}
              height={720}
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
            <div className="impact-hero-scrim" />
          </div>
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container impact-container">
            <div className="impact-hero-inner">
              <div className="impact-coming-soon-pill" role="status">
                <Clock size={14} aria-hidden="true" />
                <span>ZENTARO IMPACT IS COMING SOON</span>
              </div>

              <p className="impact-positioning">Technology. Opportunity. Positive Change.</p>

              <h1 className="impact-hero-title">
                Technology with Purpose.
                <br />
                Progress for Everyone.
              </h1>

              <p className="impact-hero-desc">
                Beyond building technology, we envision using innovation, knowledge and collaboration to create
                opportunities, support communities and contribute to meaningful social progress.
              </p>

              <div className="impact-hero-actions">
                <button
                  type="button"
                  className="ent-pill-primary"
                  data-tooltip="Read our purpose and planned impact pillars"
                  onClick={() => scrollToSection(purposeRef.current)}
                >
                  <span>Explore Our Vision</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="ent-pill-outline-dark"
                  data-tooltip="Register to receive future Zentaro Impact updates"
                  onClick={() => scrollToSection(stayConnectedRef.current)}
                >
                  <span>Stay Connected</span>
                </button>
              </div>

              <p className="impact-prelaunch-note">
                Zentaro Impact is currently in development. Our initiatives and community programmes are being planned
                and have not yet commenced.
              </p>
            </div>
          </div>
        </section>

        {/* 2. OUR PURPOSE */}
        <section
          className="ent-section surface-porcelain impact-purpose-section"
          id="our-purpose"
          ref={purposeRef}
        >
          <div className="ent-container impact-container">
            <div className="impact-purpose-grid">
              <div className="impact-purpose-visual">
                <div className="impact-media-frame">
                  <img
                    src="/images/impact/impact-purpose.webp"
                    alt="An inclusive small-group community technology workshop gathered around laptops and notebooks"
                    width={1280}
                    height={960}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              </div>

              <div className="impact-purpose-copy">
                <span className="impact-eyebrow">OUR PURPOSE · COMING SOON</span>
                <h2>Progress Means More When It Is Shared.</h2>
                <p>
                  We believe technology should not only create commercial value. It should also help reduce barriers,
                  expand access to knowledge and create meaningful opportunities. Zentaro Impact represents our
                  intention to contribute our expertise, resources and time towards a more accessible and inclusive
                  future.
                </p>
                <p className="impact-core-statement">
                  At Zentaro, we believe technological progress should create opportunities for everyone. Through
                  planned initiatives in digital education, technology accessibility, youth empowerment and community
                  development, Zentaro Impact aims to contribute to a more inclusive and opportunity-driven future.
                </p>
                <p className="impact-tagline-note">
                  Building technology. Creating opportunities. Making a difference.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. FOUR PLANNED IMPACT PILLARS (3D COVERFLOW CAROUSEL) */}
        <section
          className="ent-section surface-pearl has-atmosphere impact-pillars-section"
          id="impact-pillars"
          ref={pillarsSectionRef}
        >
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container impact-container">
            <div className="impact-coverflow-head-row">
              <div className="impact-section-head">
                <span className="impact-eyebrow">A VISION FOR POSITIVE CHANGE</span>
                <h2>Four Planned Impact Pillars</h2>
                <p>
                  Our planned initiatives focus on four complementary areas where technology, education and community
                  collaboration can create lasting value. None of these programmes have launched yet.
                </p>
              </div>

              <div className="impact-coverflow-nav" aria-label="Impact pillars carousel controls">
                <span className="impact-coverflow-counter mono-text">
                  0{activePillarIndex + 1} / 0{PILLARS.length}
                </span>
                <button
                  type="button"
                  className="impact-coverflow-arrow"
                  onClick={() => setAutoplayPaused((prev) => !prev)}
                  aria-pressed={autoplayPaused}
                  aria-label={autoplayPaused ? 'Resume pillar autoplay' : 'Pause pillar autoplay'}
                  data-tooltip={autoplayPaused ? 'Resume autoplay' : 'Pause autoplay'}
                >
                  {autoplayPaused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  className="impact-coverflow-arrow"
                  onClick={prevPillar}
                  aria-label="Previous impact pillar"
                  data-tooltip="Previous planned pillar"
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="impact-coverflow-arrow"
                  onClick={nextPillar}
                  aria-label="Next impact pillar"
                  data-tooltip="Next planned pillar"
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="impact-pillar-tabs" role="tablist" aria-label="Select planned impact pillar">
              {PILLARS.map((pillar, idx) => {
                const isActive = idx === activePillarIndex
                return (
                  <button
                    key={pillar.number}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={isActive ? 'impact-pillar-tab is-active' : 'impact-pillar-tab'}
                    data-tooltip={`Focus Pillar ${pillar.number}: ${pillar.title}`}
                    onClick={() => setActivePillarIndex(idx)}
                  >
                    {isActive && !reducedMotion && (
                      <motion.span
                        layoutId="impact-pillar-tab-bg"
                        className="impact-pillar-tab-bg"
                        transition={{ type: 'spring', duration: 0.38, bounce: 0 }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="impact-pillar-tab-label">
                      <span className="mono-text">{pillar.number}</span>
                      <span>{pillar.title}</span>
                    </span>
                  </button>
                )
              })}
            </div>

            <div
              className="impact-coverflow-stage"
              ref={stageRef}
              role="region"
              aria-roledescription="carousel"
              aria-label="Four Planned Impact Pillars"
              tabIndex={0}
              onMouseEnter={() => setStageHovered(true)}
              onMouseLeave={() => setStageHovered(false)}
              onFocus={() => setStageHovered(true)}
              onBlur={() => setStageHovered(false)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault()
                  prevPillar()
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault()
                  nextPillar()
                }
              }}
            >
              {PILLARS.map((pillar, idx) => {
                let offset = idx - activePillarIndex
                if (offset > PILLARS.length / 2) offset -= PILLARS.length
                if (offset < -PILLARS.length / 2) offset += PILLARS.length
                const absOffset = Math.abs(offset)
                const isCenter = offset === 0

                const xTranslate = isCompactViewport ? `${offset * 100}%` : offset * 270
                const scale = isCenter ? 1 : absOffset === 1 ? (isCompactViewport ? 0.92 : 0.84) : 0.72
                const rotateY = reducedMotion || isCompactViewport ? 0 : offset * -18
                const opacity = isCenter ? 1 : absOffset === 1 ? (isCompactViewport ? 0 : 0.62) : 0
                const zIndex = 10 - absOffset

                return (
                  <motion.article
                    key={pillar.number}
                    className={isCenter ? 'impact-coverflow-card is-center' : 'impact-coverflow-card'}
                    aria-hidden={!isCenter}
                    style={{ zIndex }}
                    initial={false}
                    animate={
                      reducedMotion
                        ? {
                            x: xTranslate,
                            scale,
                            opacity,
                          }
                        : {
                            x: xTranslate,
                            scale,
                            rotateY,
                            opacity,
                          }
                    }
                    transition={
                      reducedMotion
                        ? { duration: 0.01 }
                        : { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 }
                    }
                    drag={isCenter ? 'x' : false}
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.18}
                    onDragEnd={(_, info) => {
                      if (info.offset.x < -55 || info.velocity.x < -300) {
                        nextPillar()
                      } else if (info.offset.x > 55 || info.velocity.x > 300) {
                        prevPillar()
                      }
                    }}
                    onClick={() => {
                      if (!isCenter) setActivePillarIndex(idx)
                    }}
                  >
                    <div className="impact-pillar-media">
                      <img
                        src={pillar.image}
                        alt={pillar.alt}
                        width={1280}
                        height={720}
                        loading={absOffset <= 1 ? 'eager' : 'lazy'}
                        fetchPriority={isCenter ? 'high' : 'auto'}
                        decoding="async"
                        draggable={false}
                      />
                      <span className="impact-status-badge">Planned Initiative · Coming Soon</span>
                    </div>

                    <div className="impact-pillar-body">
                      <div className="impact-pillar-meta">
                        <span className="mono-text">PILLAR {pillar.number}</span>
                      </div>
                      <h3>{pillar.title}</h3>
                      <p className="impact-pillar-purpose">{pillar.purpose}</p>

                      <div className="impact-pillar-activities">
                        <span className="impact-activities-label">Planned activities</span>
                        <ul>
                          {pillar.activities.map((activity) => (
                            <li key={activity}>{activity}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </motion.article>
                )
              })}
            </div>

            <div className="impact-coverflow-dots" aria-label="Pillar pagination">
              {PILLARS.map((pillar, idx) => (
                <button
                  key={pillar.number}
                  type="button"
                  className={idx === activePillarIndex ? 'impact-coverflow-dot is-active' : 'impact-coverflow-dot'}
                  aria-label={`View Pillar ${pillar.number}: ${pillar.title}`}
                  data-tooltip={`Pillar ${pillar.number}: ${pillar.title}`}
                  onClick={() => setActivePillarIndex(idx)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* 4. PLANNED INITIATIVES */}
        <section className="ent-section surface-mist impact-initiatives-section" id="planned-initiatives">
          <div className="ent-container impact-container">
            <div className="impact-section-head">
              <span className="impact-eyebrow">PROPOSED PROGRAMMES</span>
              <h2>Small Actions. Meaningful Possibilities.</h2>
              <p>
                Initial programme concepts being shaped for future phases of Zentaro Impact. All programmes are in
                pre-launch planning and are not yet open for applications or enrolment.
              </p>
            </div>

            <div className="impact-initiatives-grid">
              {PLANNED_INITIATIVES.map((item) => {
                const IconComp = item.icon
                return (
                  <article key={item.title} className="impact-initiative-card">
                    <div className="impact-initiative-top">
                      <span className="impact-icon-box" aria-hidden="true">
                        <IconComp size={18} />
                      </span>
                      <span className="impact-coming-chip">Coming Soon</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* 5. HOW WE INTEND TO CREATE IMPACT */}
        <section className="ent-section surface-porcelain impact-methods-section">
          <div className="ent-container impact-container">
            <div className="impact-section-head">
              <span className="impact-eyebrow">INTENDED APPROACHES</span>
              <h2>How We Intend to Create Impact</h2>
              <p>
                Social contribution is not limited to financial donations. We plan to combine four complementary
                approaches responsibly as capabilities and partnerships grow.
              </p>
            </div>

            <div className="impact-methods-grid">
              {CONTRIBUTION_METHODS.map((method) => {
                const IconComp = method.icon
                return (
                  <article key={method.title} className="impact-method-card">
                    <span className="impact-icon-box" aria-hidden="true">
                      <IconComp size={18} />
                    </span>
                    <h3>{method.title}</h3>
                    <p>{method.description}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* 6. OUR APPROACH AND PRINCIPLES */}
        <section className="ent-section surface-pearl has-atmosphere impact-principles-section">
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container impact-container">
            <div className="impact-section-head">
              <span className="impact-eyebrow">GUIDING STANDARDS</span>
              <h2>Our Approach and Principles</h2>
              <p>
                Six core commitments designed to guide how Zentaro Impact plans, communicates and evaluates every
                future community initiative.
              </p>
            </div>

            <div className="impact-principles-grid">
              {GUIDING_PRINCIPLES.map((principle) => {
                const IconComp = principle.icon
                return (
                  <article key={principle.title} className="impact-principle-card">
                    <span className="impact-icon-box" aria-hidden="true">
                      <IconComp size={18} />
                    </span>
                    <h3>{principle.title}</h3>
                    <p>{principle.description}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        {/* 7. FUTURE IMPACT REPORTING */}
        <section className="ent-section surface-mist impact-reporting-section">
          <div className="ent-container impact-container">
            <div className="impact-reporting-card">
              <div className="impact-reporting-copy">
                <span className="impact-eyebrow">PLANNED TRANSPARENCY</span>
                <h2>Accountability Is Part of Our Vision.</h2>
                <p>
                  When Zentaro Impact initiatives begin, we intend to communicate progress through transparent,
                  evidence-based reporting. Impact reporting is planned for the future once actual activities commence
                  and verified data becomes available.
                </p>
                <p className="impact-reporting-note">
                  No metrics, annual reports or completed project records are published during the planning stage.
                </p>
              </div>

              <div className="impact-reporting-areas">
                <div className="impact-reporting-head">
                  <FileBarChart2 size={18} aria-hidden="true" />
                  <span>Potential Future Reporting Areas</span>
                </div>
                <ul>
                  {FUTURE_REPORTING_AREAS.map((area) => (
                    <li key={area}>{area}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 8. STAY CONNECTED */}
        <section
          className="ent-section surface-pearl has-atmosphere impact-connect-section"
          id="stay-connected"
          ref={stayConnectedRef}
        >
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container impact-container">
            <div className="impact-connect-grid">
              <div className="impact-connect-copy">
                <span className="impact-eyebrow">STAY CONNECTED</span>
                <h2>Be Part of Something Meaningful.</h2>
                <p>
                  Zentaro Impact is taking shape. Stay connected as we prepare our first community and
                  technology-focused initiatives.
                </p>
                <div className="impact-connect-notes">
                  <p>
                    Submitting an enquiry is optional and does not guarantee participation, funding or immediate
                    volunteer placement before programmes officially launch.
                  </p>
                  <p>
                    Your contact details are handled in accordance with our{' '}
                    <Link to={localizePath('/privacy-policy')}>Privacy Policy</Link>.
                  </p>
                </div>
              </div>

              <form className="impact-connect-form" onSubmit={handleSubmit} noValidate>
                <div className="impact-form-row">
                  <label>
                    Full name
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your name"
                    />
                  </label>

                  <label>
                    Email address
                    <input
                      type="email"
                      required
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </label>
                </div>

                <div className="impact-form-row">
                  <label>
                    Area of interest
                    <select
                      value={areaOfInterest}
                      onChange={(e) => setAreaOfInterest(e.target.value as ImpactAreaValue)}
                    >
                      {INTEREST_AREAS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Organisation (optional)
                    <input
                      type="text"
                      maxLength={160}
                      value={organisation}
                      onChange={(e) => setOrganisation(e.target.value)}
                      placeholder="School, nonprofit or community group"
                    />
                  </label>
                </div>

                <label>
                  Message (optional)
                  <textarea
                    rows={3}
                    maxLength={1200}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share how you would like to stay connected or collaborate when initiatives begin"
                  />
                </label>

                <div className="impact-honeypot" aria-hidden="true">
                  <label>
                    Website
                    <input
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                    />
                  </label>
                </div>

                <label className="impact-consent-row">
                  <input
                    type="checkbox"
                    checked={consentUpdates}
                    onChange={(e) => setConsentUpdates(e.target.checked)}
                  />
                  <span>
                    I would like to receive occasional updates when Zentaro Impact initiatives launch, and I understand
                    that submitting this form does not guarantee participation.
                  </span>
                </label>

                {submitError && (
                  <p className="impact-form-error" role="alert">
                    {submitError}
                  </p>
                )}

                {submitSuccess && (
                  <div className="impact-form-success" role="status">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <div>
                      <strong>Reference: {submitSuccess.referenceCode}</strong>
                      <p>{submitSuccess.message}</p>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="ent-pill-primary impact-submit-btn"
                  data-tooltip="Send your Stay Connected enquiry to Zentaro Impact"
                  disabled={submitting}
                >
                  <span>{submitting ? 'Sending...' : 'Stay Connected'}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
