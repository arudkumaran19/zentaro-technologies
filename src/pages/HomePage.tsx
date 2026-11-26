import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Fingerprint,
  Globe2,
  Linkedin,
  Mail,
  MessageCircle,
  Pause,
  Play,
  ShieldCheck,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import NeuralCanvas from '../components/three/NeuralCanvas'
import { PhilosophySymbol, SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import EnterpriseFlowDiagram from '../components/diagrams/EnterpriseFlowDiagram'
import {
  approachSteps,
  heroSlides,
  industries,
  insights as fallbackInsights,
  principles,
  projects,
  services,
  stickyAnchors,
  technologyGroups,
} from '../data/zentaroData'
import { leadership, siteConfig } from '../config/site'
import { cmsApi, type CmsArticle } from '../lib/api'
import { EASE_EDITORIAL, gsap, SPRING_PILL } from '../lib/motion'

const HeroScene = lazy(() => import('../components/three/HeroScene'))
const AmbientScene = lazy(() => import('../components/three/AmbientScene'))

interface HomePageProps {
  activeCapability: number
  setActiveCapability: React.Dispatch<React.SetStateAction<number>>
  activeIndustry: number
  setActiveIndustry: React.Dispatch<React.SetStateAction<number>>
}

export default function HomePage({
  activeCapability,
  setActiveCapability,
  activeIndustry,
  setActiveIndustry,
}: HomePageProps) {
  const reducedMotion = Boolean(useReducedMotion())
  const pageRef = useRef<HTMLDivElement>(null)

  const [heroIndex, setHeroIndex] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)
  const [capabilityPaused, setCapabilityPaused] = useState(true)
  const [activeAnchor, setActiveAnchor] = useState('#industries')

  const [cmsArticles, setCmsArticles] = useState<CmsArticle[]>([])
  const [articlesLoaded, setArticlesLoaded] = useState(false)

  const [selectedService, setSelectedService] = useState('')
  const [formState, setFormState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [formMessage, setFormMessage] = useState('')

  const whatsappUrl = (message: string) =>
    `https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(message)}`

  useEffect(() => {
    let active = true
    cmsApi
      .getPublicArticles({ limit: 4 })
      .then((res) => {
        if (active) {
          setCmsArticles(res.articles)
          setArticlesLoaded(true)
        }
      })
      .catch(() => {
        if (active) setArticlesLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (heroPaused || reducedMotion) return
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length)
    }, 7200)
    return () => window.clearInterval(timer)
  }, [heroPaused, reducedMotion])

  useEffect(() => {
    if (capabilityPaused || reducedMotion) return
    const timer = window.setInterval(() => {
      setActiveCapability((prev) => (prev + 1) % services.length)
    }, 6200)
    return () => window.clearInterval(timer)
  }, [capabilityPaused, reducedMotion, setActiveCapability])

  // GSAP subtle entrance choreography on scroll (keeps elements visible by default)
  useEffect(() => {
    if (reducedMotion || !pageRef.current) return
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.gsap-reveal-group').forEach((group) => {
        const items = group.querySelectorAll(':scope > *')
        gsap.fromTo(
          items,
          { y: 14 },
          {
            y: 0,
            duration: 0.55,
            stagger: 0.06,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: group,
              start: 'top 90%',
              once: true,
            },
          },
        )
      })
    }, pageRef)
    return () => ctx.revert()
  }, [reducedMotion])

  // Sticky sub-nav active section tracker
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const targets = stickyAnchors
      .map((item) => document.querySelector<HTMLElement>(item.href))
      .filter((node): node is HTMLElement => Boolean(node))

    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (current?.target.id) {
          setActiveAnchor(`#${current.target.id}`)
        }
      },
      { rootMargin: '-22% 0px -60% 0px', threshold: [0.1, 0.35, 0.65] },
    )

    targets.forEach((t) => observer.observe(t))
    return () => observer.disconnect()
  }, [])

  async function submitInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!siteConfig.contactEndpoint) {
      setFormState('error')
      setFormMessage(
        'Online enquiries are not connected yet. A verified secure enquiry endpoint must be configured before submissions can be accepted.',
      )
      return
    }
    const form = event.currentTarget
    const data = new FormData(form)
    const payload = {
      name: String(data.get('name') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      company: String(data.get('company') ?? '').trim(),
      service: String(data.get('service') ?? '').trim(),
      budget: String(data.get('budget') ?? '').trim(),
      timeline: String(data.get('timeline') ?? '').trim(),
      description: String(data.get('description') ?? '').trim(),
    }
    setFormState('submitting')
    setFormMessage('')
    try {
      const response = await fetch(siteConfig.contactEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.error || 'Enquiry submission failed')
      setFormState('success')
      setFormMessage(body.message || 'Your enquiry has been sent. Thank you for contacting Zentaro.')
      form.reset()
      setSelectedService('')
    } catch (err) {
      setFormState('error')
      setFormMessage(err instanceof Error ? err.message : 'Your enquiry could not be sent. Please try again later.')
    }
  }

  const preselectAndScrollToContact = (serviceTitle: string) => {
    setSelectedService(serviceTitle)
    const contactEl = document.querySelector('#contact')
    if (contactEl) contactEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const currentHero = heroSlides[heroIndex]
  const currentService = services[activeCapability]

  return (
    <div className="ent-shell" id="top" ref={pageRef}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <Navbar onSelectCapability={setActiveCapability} onSelectIndustry={setActiveIndustry} />

      <main id="main">
        {/* 1. GRAPHITE HERO CAROUSEL + STUDIO 3D SCULPTURE */}
        <section className="ent-hero" aria-label="Featured engineering capabilities">
          <NeuralCanvas paused={heroPaused} reducedMotion={reducedMotion} />

          <button
            type="button"
            className="hero-visual-pause"
            onClick={() => setHeroPaused((prev) => !prev)}
            aria-pressed={heroPaused}
          >
            {heroPaused ? 'Resume Visual' : 'Pause Visual'}
          </button>

          <div className="ent-hero-inner">
            <div className="ent-hero-copy">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentHero.id}
                  initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.4, ease: EASE_EDITORIAL }}
                >
                  <div className="hero-promise-line">
                    <span className="mono-badge">ZENTARO TECHNOLOGIES</span>
                  </div>
                  <h1 className="ent-hero-title">
                    {currentHero.headlineTop}
                    <br />
                    <span>{currentHero.headlineBottom}</span>
                  </h1>
                  <p className="ent-hero-summary">{currentHero.summary}</p>
                  <div className="ent-hero-actions">
                    <a className="ent-pill-primary hero-primary-cta" href={currentHero.primaryHref}>
                      {currentHero.primaryLabel} <ArrowRight size={16} />
                    </a>
                    <a className="ent-pill-outline" href={currentHero.secondaryHref}>
                      {currentHero.secondaryLabel}
                    </a>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="ent-hero-stage">
              <Suspense
                fallback={
                  <div className="ent-hero-fallback">
                    <img src="/images/zentaro-mark.webp" alt="ZENTARO emblem" />
                  </div>
                }
              >
                <HeroScene paused={heroPaused} reducedMotion={reducedMotion} />
              </Suspense>
              <div className="ent-hero-caption">
                <span className="mono-text">{currentHero.sceneTag}</span>
              </div>
            </div>
          </div>

          <div className="ent-hero-controls">
            <div className="ent-carousel-dots-group">
              <button
                type="button"
                className="ent-circle-control"
                onClick={() => setHeroPaused((prev) => !prev)}
                aria-label={heroPaused ? 'Play hero slides' : 'Pause hero slides'}
              >
                {heroPaused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
              </button>
              <div className="ent-dots" role="tablist" aria-label="Hero slide selector">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={heroIndex === idx}
                    aria-label={`Slide ${idx + 1}: ${slide.headlineTop}`}
                    className={heroIndex === idx ? 'ent-dot active' : 'ent-dot'}
                    onClick={() => setHeroIndex(idx)}
                  />
                ))}
              </div>
            </div>

            <div className="ent-carousel-arrows">
              <button
                type="button"
                className="ent-circle-control ent-circle-light"
                onClick={() => setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)}
                aria-label="Previous hero slide"
              >
                <ArrowLeft size={16} />
              </button>
              <button
                type="button"
                className="ent-circle-control ent-circle-light"
                onClick={() => setHeroIndex((prev) => (prev + 1) % heroSlides.length)}
                aria-label="Next hero slide"
              >
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </section>

        {/* 2. PORCELAIN CENTERED THESIS + CONCEPT HIGHLIGHTS */}
        <section className="ent-thesis-section surface-porcelain has-atmosphere" id="about">
          <SectionAtmosphere variant="porcelain-grid" />
          <div className="ent-container ent-thesis-center">
            <h2>
              Intelligent Software Built
              <br />
              Around Real Operations
            </h2>
            <p className="ent-thesis-lead">Build with curiosity. Lead with purpose. Evolve without limits.</p>
            <p className="ent-thesis-body">
              Zentaro Technologies brings together software engineering, applied AI, data, cybersecurity, cloud, and
              digital experience. We start with the problem behind the brief, then shape a solution around the people,
              processes, and goals it needs to serve.
            </p>
            <a className="ent-pill-primary" href="#capabilities">
              Discover Capabilities <ArrowRight size={16} />
            </a>
          </div>

          <div className="ent-container ent-highlights-wrap">
            <h3 className="ent-subsection-title">Concept Highlights</h3>
            <div className="ent-highlights-grid gsap-reveal-group">
              {projects.map((project) => (
                <a className="ent-highlight-tile" href="#work" key={project.id}>
                  <div className="ent-highlight-art">
                    <img src={project.image} alt={project.imageAlt} loading="lazy" />
                  </div>
                  <div className="ent-highlight-meta">
                    <span className="mono-text">{project.type}</span>
                    <strong>{project.title}</strong>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* 3. STICKY ENTERPRISE SUB-NAV WITH SLIDING PILL */}
        <div className="ent-sticky-subnav" role="navigation" aria-label="Section anchor bar">
          <div className="ent-sticky-track">
            {stickyAnchors.map((anchor) => {
              const isActive = activeAnchor === anchor.href
              return (
                <a
                  key={anchor.href}
                  href={anchor.href}
                  className={isActive ? 'ent-sticky-link active' : 'ent-sticky-link'}
                >
                  {isActive && !reducedMotion && (
                    <motion.span
                      layoutId="sticky-nav-pill"
                      className="ent-sticky-pill-bg"
                      transition={SPRING_PILL}
                    />
                  )}
                  <span className="ent-sticky-label">{anchor.label}</span>
                </a>
              )
            })}
          </div>
        </div>

        {/* 4. OBSIDIAN SPLIT INDUSTRIES SHOWCASE WITH PORCELAIN ACTIVE CARD */}
        <section className="ent-section surface-obsidian has-atmosphere" id="industries">
          <SectionAtmosphere variant="obsidian-grid" />
          <div className="ent-container ent-industries-split">
            <div className="ent-industries-left">
              <h2>
                <span className="text-cobalt-light">Intelligent systems</span> shaped for your industry
              </h2>
              <p>
                The same technology rarely fits every sector. We examine the workflows, compliance realities, and
                information needs behind each organisation before shaping an architecture.
              </p>
              <button
                type="button"
                className="ent-pill-porcelain"
                onClick={() => preselectAndScrollToContact('Design & Consulting')}
              >
                Explore Industry Fit <ArrowRight size={16} />
              </button>
              <div className="industries-art-frame">
                <img
                  src="/images/art/industries-enterprise.webp"
                  alt="Architectural study of modular obsidian and porcelain enterprise infrastructure"
                  loading="lazy"
                />
              </div>
              <p className="ent-footnote">
                Illustrative areas of application—not a claim of existing sector clients.
              </p>
            </div>

            <div className="ent-industries-accordion" role="tablist" aria-label="Industry applications">
              {industries.map((item, idx) => {
                const Icon = item.icon
                const isOpen = activeIndustry === idx
                return (
                  <div key={item.id} className={isOpen ? 'ent-ind-item active' : 'ent-ind-item'}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isOpen}
                      className="ent-ind-trigger"
                      onClick={() => setActiveIndustry(idx)}
                    >
                      <span className="ent-ind-icon">
                        <Icon size={22} strokeWidth={1.65} />
                      </span>
                      <span className="ent-ind-title">{item.title}</span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          className="ent-ind-panel"
                          role="tabpanel"
                          initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
                          transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                        >
                          <p>{item.detail}</p>
                          <div className="ent-ind-chips">
                            {item.focusAreas.map((area) => (
                              <span key={area}>{area}</span>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 5. MIST-TINTED CAPABILITIES SPLIT CAROUSEL + REACT FLOW ARCHITECTURE DIAGRAMS */}
        <section className="ent-section surface-mist has-atmosphere" id="capabilities">
          <SectionAtmosphere variant="mist-matrix" />
          <div className="ent-container">
            <div className="ent-center-head">
              <h2>Solve the right problem. Build what fits.</h2>
              <p>
                Seven engineering disciplines connected under one architectural standard—built to turn operational
                bottlenecks into maintainable systems.
              </p>
            </div>

            <div className="ent-cap-tabs" role="tablist" aria-label="Capabilities selector">
              {services.map((service, idx) => {
                const isSelected = activeCapability === idx
                return (
                  <button
                    key={service.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={isSelected ? 'ent-cap-tab active' : 'ent-cap-tab'}
                    onClick={() => setActiveCapability(idx)}
                  >
                    {isSelected && !reducedMotion && (
                      <motion.span
                        layoutId="capability-tab-pill"
                        className="ent-cap-pill-bg"
                        transition={SPRING_PILL}
                      />
                    )}
                    <span className="ent-cap-tab-content">
                      <span className="mono-num">{service.n}</span>
                      {service.shortTitle}
                    </span>
                  </button>
                )
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentService.id}
                className="ent-split-showcase"
                role="tabpanel"
                aria-label={currentService.title}
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
              >
                <div className="ent-split-left">
                  <div className="ent-split-kicker mono-text">
                    {currentService.n} · {currentService.title}
                  </div>
                  <h3>{currentService.line}</h3>
                  <p className="ent-split-desc">{currentService.detail}</p>

                  <ul className="ent-split-list">
                    {currentService.capabilities.map((cap) => (
                      <li key={cap}>
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="ent-split-value">
                    <strong>Outcome:</strong> {currentService.value}
                  </p>

                  <div className="ent-split-actions">
                    <button
                      type="button"
                      className="ent-pill-primary"
                      onClick={() => preselectAndScrollToContact(currentService.title)}
                    >
                      Discuss this capability <ArrowRight size={16} />
                    </button>
                    <Link className="ent-pill-outline-dark" to={`/services/${currentService.id}`}>
                      Full specification
                    </Link>
                  </div>
                </div>

                <div className="ent-split-right">
                  <EnterpriseFlowDiagram kind={currentService.diagramKind} />
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="ent-carousel-bar">
              <div className="ent-carousel-dots-group">
                <button
                  type="button"
                  className="ent-circle-control ent-circle-obsidian"
                  onClick={() => setCapabilityPaused((prev) => !prev)}
                  aria-label={capabilityPaused ? 'Auto-cycle capabilities' : 'Pause capability cycling'}
                >
                  {capabilityPaused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
                </button>
                <div className="ent-dots ent-dots-dark">
                  {services.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Select ${s.title}`}
                      className={activeCapability === idx ? 'ent-dot active' : 'ent-dot'}
                      onClick={() => setActiveCapability(idx)}
                    />
                  ))}
                </div>
              </div>

              <div className="ent-carousel-arrows">
                <button
                  type="button"
                  className="ent-circle-control ent-circle-obsidian"
                  onClick={() => setActiveCapability((prev) => (prev - 1 + services.length) % services.length)}
                  aria-label="Previous capability"
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  type="button"
                  className="ent-circle-control ent-circle-obsidian"
                  onClick={() => setActiveCapability((prev) => (prev + 1) % services.length)}
                  aria-label="Next capability"
                >
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 6. OBSIDIAN PHILOSOPHY + VISION & MISSION + EDITORIAL QUOTE */}
        <section className="ent-section surface-obsidian has-atmosphere" id="principles">
          <SectionAtmosphere variant="cobalt-beam" />
          <div className="ent-container">
            <div className="ent-center-head">
              <h2>Curiosity. Purpose. Integrity. Evolution.</h2>
              <p>
                Technology is constantly evolving. So should the way we think, create, and engineer dependable systems.
              </p>
            </div>

            <div className="ent-pillars-grid gsap-reveal-group">
              {principles.map((p) => (
                <article className="ent-pillar-card" key={p.number}>
                  <PhilosophySymbol kind={p.symbol} />
                  <div className="ent-pillar-label mono-text">
                    {p.number} · {p.name}
                  </div>
                  <h3>{p.title}</h3>
                  <p>{p.description}</p>
                  <span className="ent-pillar-craft mono-text">{p.japaneseTerm}</span>
                </article>
              ))}
            </div>

            <div className="ent-vision-pair gsap-reveal-group">
              <article className="ent-vision-box">
                <span className="ent-box-tag mono-text">OUR VISION</span>
                <h3>A future where technology helps people and organisations move forward with confidence.</h3>
                <p>
                  We want intelligent, well-designed technology to make useful work easier, strengthen connections, and
                  open up new possibilities.
                </p>
              </article>
              <article className="ent-vision-box">
                <span className="ent-box-tag mono-text">OUR MISSION</span>
                <h3>Make complex challenges easier to solve through thoughtful engineering.</h3>
                <p>
                  We bring people, processes, and technology into the same conversation—then design and build digital
                  solutions with a clear purpose.
                </p>
              </article>
            </div>

            <blockquote className="ent-statement-quote">
              “We don&apos;t believe in building technology simply because it can be built. We believe in understanding
              why it matters, exploring how it can be better, and creating something that makes a difference.”
            </blockquote>
          </div>
        </section>

        {/* 7. PORCELAIN APPROACH SPOTLIGHT + STUDIO ORBITAL CORE + TECH MATRIX */}
        <section className="ent-section surface-porcelain has-atmosphere" id="approach">
          <SectionAtmosphere variant="porcelain-grid" />
          <div className="ent-container ent-spotlight-grid">
            <div className="ent-spotlight-copy">
              <h2>Understand First. Build With Intent.</h2>
              <p className="ent-spotlight-lead">
                Good engineering starts before the first line of code. We make the problem clear, agree on a practical
                scope, build in manageable steps, and validate every release against the real need.
              </p>

              <div className="ent-process-steps">
                {approachSteps.map((step) => (
                  <div className="ent-process-row" key={step.n}>
                    <span className="ent-step-num mono-text">{step.n}</span>
                    <strong>{step.title}</strong>
                    <p>{step.desc}</p>
                  </div>
                ))}
              </div>

              <div className="ent-commitments">
                <div>
                  <ShieldCheck size={18} />
                  <span>Security-minded from day one</span>
                </div>
                <div>
                  <Fingerprint size={18} />
                  <span>Human-centred workflows</span>
                </div>
                <div>
                  <Globe2 size={18} />
                  <span>Built to scale &amp; evolve</span>
                </div>
              </div>

              <a className="ent-pill-primary" href="#contact">
                Start a Discovery Conversation <ArrowRight size={16} />
              </a>
            </div>

            <div className="ent-spotlight-orbital">
              <div className="ent-orbital-ring">
                <div className="ent-ring-core">
                  <svg viewBox="0 0 360 360" fill="none" className="ent-ring-graphic" aria-hidden="true">
                    <circle cx="180" cy="180" r="142" stroke="rgba(216, 220, 229, 0.22)" strokeDasharray="4 6" />
                    <circle cx="180" cy="180" r="102" stroke="rgba(52, 87, 213, 0.55)" strokeWidth="1.5" />
                    <ellipse
                      cx="180"
                      cy="180"
                      rx="142"
                      ry="52"
                      transform="rotate(-24 180 180)"
                      stroke="rgba(184, 155, 114, 0.48)"
                      strokeWidth="1.4"
                    />
                    <rect x="150" y="150" width="60" height="60" rx="10" fill="#191B20" stroke="#B89B72" strokeWidth="1.5" />
                  </svg>
                  <Suspense fallback={null}>
                    <AmbientScene reducedMotion={reducedMotion} />
                  </Suspense>
                </div>
              </div>
            </div>
          </div>

          <div className="ent-container ent-tech-wrap" id="technology">
            <div className="ent-tech-header">
              <h3>A considered technology landscape</h3>
              <p>
                We choose tools around product requirements, integrations, and maintainability—not a rigid stack forced
                onto every project.
              </p>
            </div>
            <div className="ent-tech-grid gsap-reveal-group">
              {technologyGroups.map((group, idx) => (
                <article className="ent-tech-card" key={group.category}>
                  <span className="ent-tech-num mono-text">0{idx + 1}</span>
                  <h4>{group.category}</h4>
                  <div className="ent-tech-tags">
                    {group.tools.map((tool) => (
                      <span key={tool}>{tool}</span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 8. WORKING CONCEPTS & CMS-DRIVEN INSIGHTS */}
        <section className="ent-section surface-obsidian has-atmosphere" id="work">
          <SectionAtmosphere variant="obsidian-grid" />
          <div className="ent-container">
            <div className="ent-center-head">
              <h2>Ideas shaped into working concepts</h2>
              <p>
                These concept demonstrations show how we think through product and workflow problems. They illustrate
                possible architectures—not client case studies or claims of deployed results.
              </p>
            </div>

            <div className="ent-work-grid gsap-reveal-group">
              {projects.map((project) => (
                <article className="ent-editorial-card" key={project.id}>
                  <div className="ent-card-media">
                    <img src={project.image} alt={project.imageAlt} loading="lazy" />
                  </div>
                  <div className="ent-card-body">
                    <span className="ent-card-kicker mono-text">
                      {project.label} · {project.type}
                    </span>
                    <h3>{project.title}</h3>
                    <p>{project.desc}</p>
                    <button
                      type="button"
                      className="ent-pill-primary ent-pill-sm"
                      onClick={() => preselectAndScrollToContact(project.serviceMatch)}
                    >
                      Discuss concept <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="ent-section surface-porcelain has-atmosphere" id="insights">
          <SectionAtmosphere variant="porcelain-grid" />
          <div className="ent-container">
            <div className="ent-insights-section-head">
              <div>
                <h2>Insights &amp; engineering perspectives</h2>
                <p>
                  Practical thinking from our engineering and leadership team across AI governance, software
                  architecture, security, and operational data.
                </p>
              </div>
              <Link className="ent-pill-outline-dark" to="/insights">
                Explore All Insights <ArrowRight size={16} />
              </Link>
            </div>

            {articlesLoaded && cmsArticles.length > 0 ? (
              <div className="ent-cms-home-grid gsap-reveal-group">
                {cmsArticles.map((article) => (
                  <Link className="ent-cms-card" to={`/insights/${article.slug}`} key={article.id}>
                    {article.featured_image_url && (
                      <div className="ent-cms-card-thumb">
                        <img
                          src={article.featured_image_url}
                          alt={article.featured_image_alt || article.title}
                          loading="eager"
                        />
                      </div>
                    )}
                    <div className="ent-cms-card-body">
                      <div className="ent-cms-card-top">
                        <span className="mono-badge">{article.category_name || 'Perspectives'}</span>
                        <span className="ent-read-time mono-text">
                          <Clock size={12} aria-hidden="true" />
                          {article.reading_time_minutes} min read
                        </span>
                      </div>
                      <h3>{article.title}</h3>
                      <p>{article.excerpt}</p>
                      <div className="ent-cms-card-foot">
                        <span>{article.author_name}</span>
                        <span className="ent-card-read-link">
                          Read article <ArrowUpRight size={14} />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="ent-insights-grid">
                {fallbackInsights.map((item) => (
                  <article className="ent-insight-card" key={item.id}>
                    <span className="mono-badge">{item.category}</span>
                    <h3>{item.title}</h3>
                    <p>{item.desc}</p>
                    <div className="ent-insight-status">{item.status}</div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 9. FOUNDING LEADERSHIP */}
        <section className="ent-section surface-mist has-atmosphere" id="leadership">
          <SectionAtmosphere variant="mist-matrix" />
          <div className="ent-container">
            <div className="ent-center-head">
              <h2>The people behind Zentaro</h2>
              <p>A founder-led team bringing together business direction, product engineering, and information security.</p>
            </div>

            <div className="ent-leadership-grid gsap-reveal-group">
              {leadership.map((person, index) => (
                <article className="ent-leader-card" key={person.name}>
                  <div className="ent-leader-photo-wrap">
                    <img
                      className={`ent-leader-photo ent-leader-photo-${index + 1}`}
                      src={person.portrait}
                      alt={`${person.name}, ${person.role} of ZENTARO Technologies`}
                      loading="lazy"
                    />
                  </div>
                  <div className="ent-leader-content">
                    <div className="ent-leader-top">
                      <span className="ent-leader-role mono-text">{person.role}</span>
                      {person.linkedin && (
                        <a
                          className="ent-leader-linkedin"
                          href={person.linkedin}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${person.name} on LinkedIn`}
                        >
                          <Linkedin size={16} />
                        </a>
                      )}
                    </div>
                    <h3>{person.name}</h3>
                    <p>{person.intro}</p>
                    <div className="ent-leader-focus">
                      <span className="mono-text">AREA OF FOCUS</span>
                      <small>{person.focus}</small>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 10. ENTERPRISE PROJECT ENQUIRY */}
        <section className="ent-section surface-porcelain" id="contact">
          <div className="ent-container ent-contact-grid">
            <div className="ent-contact-copy">
              <h2>Have a challenge worth solving?</h2>
              <p>
                Share what you are trying to improve, build, or understand. A useful first conversation starts with three
                things: what is happening today, where it gets in the way, and what a better outcome would look like.
              </p>

              <div className="ent-contact-channels">
                {siteConfig.contactEmail && (
                  <a className="ent-channel-card" href={`mailto:${siteConfig.contactEmail}`}>
                    <Mail size={18} />
                    <div>
                      <span>Direct Email</span>
                      <strong>{siteConfig.contactEmail}</strong>
                    </div>
                    <ArrowUpRight size={16} />
                  </a>
                )}
                {siteConfig.whatsappNumber && siteConfig.whatsappDisplay && (
                  <a
                    className="ent-channel-card"
                    href={whatsappUrl('Hello Zentaro Technologies, I would like to start a conversation.')}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle size={18} />
                    <div>
                      <span>WhatsApp</span>
                      <strong>{siteConfig.whatsappDisplay}</strong>
                    </div>
                    <ArrowUpRight size={16} />
                  </a>
                )}
              </div>
            </div>

            <form className="ent-contact-form" onSubmit={submitInquiry}>
              <div className="ent-form-header">
                <h3>Project Enquiry</h3>
                <p>A little context helps us prepare for a focused conversation.</p>
              </div>

              <div className="ent-form-row">
                <label>
                  Your name
                  <input name="name" autoComplete="name" placeholder="Full name" required minLength={2} />
                </label>
                <label>
                  Business email
                  <input name="email" type="email" autoComplete="email" placeholder="you@company.com" required />
                </label>
              </div>

              <div className="ent-form-row">
                <label>
                  Company or organisation
                  <input name="company" autoComplete="organization" placeholder="Your organisation" required />
                </label>
                <label>
                  Capability of interest
                  <select
                    name="service"
                    required
                    value={selectedService}
                    onChange={(event) => setSelectedService(event.currentTarget.value)}
                  >
                    <option value="" disabled>
                      Select a capability
                    </option>
                    {services.map((service) => (
                      <option key={service.n} value={service.title}>
                        {service.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="ent-form-row">
                <label>
                  Project budget <span className="ent-optional">Optional</span>
                  <select name="budget" defaultValue="">
                    <option value="">Not decided yet</option>
                    <option value="Below LKR 350,000">Below LKR 350,000</option>
                    <option value="LKR 350,000–1,650,000">LKR 350,000–1,650,000</option>
                    <option value="LKR 1,650,001–5,000,000">LKR 1,650,001–5,000,000</option>
                    <option value="Above LKR 5,000,000">Above LKR 5,000,000</option>
                    <option value="Prefer to discuss">Prefer to discuss</option>
                  </select>
                </label>
                <label>
                  Expected timeline <span className="ent-optional">Optional</span>
                  <select name="timeline" defaultValue="">
                    <option value="">Not decided yet</option>
                    <option>Immediately</option>
                    <option>Within 1 month</option>
                    <option>1–3 months</option>
                    <option>3–6 months</option>
                    <option>Exploring / planning</option>
                  </select>
                </label>
              </div>

              <label>
                Project description
                <textarea
                  name="description"
                  placeholder="What is happening today, and what would you like to change?"
                  required
                  minLength={15}
                  rows={4}
                />
              </label>

              <button className="ent-pill-primary ent-form-submit" type="submit" disabled={formState === 'submitting'}>
                {formState === 'submitting' ? 'Sending enquiry...' : 'Send enquiry'} <ArrowRight size={16} />
              </button>

              {formMessage && (
                <p
                  className={formState === 'error' ? 'ent-form-feedback error' : 'ent-form-feedback'}
                  role="status"
                  aria-live="polite"
                >
                  {formMessage}
                </p>
              )}

              <small className="ent-form-privacy">
                Your enquiry is validated and persisted securely to Zentaro&apos;s backend API.
              </small>
            </form>
          </div>
        </section>
      </main>

      <Footer onSelectCapability={setActiveCapability} />
    </div>
  )
}
