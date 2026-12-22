import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react'
import { SectionAtmosphere } from '../backgrounds/SectionAtmosphere'
import { useI18n } from '../../i18n/I18nContext'
import { preloadImages } from '../../lib/imagePreload'
import { useViewportWheelStepper } from '../../lib/useViewportWheelStepper'

interface DisciplineItem {
  number: string
  slug: string
  title: string
  shortLabel: string
  description: string
  capabilities: string[]
  image: string
  imageAlt: string
  ctaLabel: string
}

const SEVEN_DISCIPLINES: DisciplineItem[] = [
  {
    number: '01',
    slug: 'ai-systems',
    title: 'AI & Intelligent Systems',
    shortLabel: 'AI & ML',
    description:
      'Design intelligent systems that help organisations automate processes, extract insights and build new capabilities.',
    capabilities: [
      'Artificial Intelligence',
      'Machine Learning',
      'Generative AI and LLMs',
      'AI Agents and workflow automation',
      'Intelligent system integration',
    ],
    image: '/images/capabilities/ai-systems.webp',
    imageAlt: 'Applied AI and machine learning systems architecture at Zentaro Technologies',
    ctaLabel: 'Explore AI & Intelligent Systems',
  },
  {
    number: '02',
    slug: 'software-engineering',
    title: 'Software Engineering',
    shortLabel: 'Software',
    description:
      'Engineer reliable, maintainable software tailored to business requirements and complex operational workflows.',
    capabilities: [
      'Custom software development',
      'Backend engineering',
      'API development and integration',
      'Enterprise applications',
      'System architecture',
    ],
    image: '/images/capabilities/software-engineering.webp',
    imageAlt: 'Custom software engineering and modular backend architecture',
    ctaLabel: 'Explore Software Engineering',
  },
  {
    number: '03',
    slug: 'digital-growth',
    title: 'Web, Mobile & Digital Platforms',
    shortLabel: 'Web & Mobile',
    description:
      'Build digital experiences and applications that connect organisations with customers, teams and services.',
    capabilities: [
      'Web application development',
      'Mobile applications',
      'Full-stack development',
      'Progressive web applications',
      'Digital platforms',
    ],
    image: '/images/capabilities/digital-growth.webp',
    imageAlt: 'Modern web, mobile, and digital platform engineering interface',
    ctaLabel: 'Explore Digital Platforms',
  },
  {
    number: '04',
    slug: 'cloud-devops',
    title: 'Cloud & Infrastructure Engineering',
    shortLabel: 'Cloud & DevOps',
    description:
      'Establish secure, scalable and maintainable infrastructure that supports modern digital operations.',
    capabilities: [
      'Cloud architecture',
      'Cloud migration',
      'Infrastructure engineering',
      'DevOps and CI/CD',
      'Containerisation and orchestration',
    ],
    image: '/images/capabilities/cloud-devops.webp',
    imageAlt: 'Resilient cloud infrastructure and automated CI/CD release engineering',
    ctaLabel: 'Explore Cloud & Infrastructure',
  },
  {
    number: '05',
    slug: 'cybersecurity',
    title: 'Cybersecurity Engineering',
    shortLabel: 'Cybersecurity',
    description:
      'Strengthen digital environments through security-conscious architecture, assessment and engineering.',
    capabilities: [
      'Application security',
      'Security assessments',
      'Identity and access management',
      'Security monitoring',
      'Secure system development',
    ],
    image: '/images/capabilities/cybersecurity.webp',
    imageAlt: 'Defense-in-depth cybersecurity and access control engineering',
    ctaLabel: 'Explore Cybersecurity',
  },
  {
    number: '06',
    slug: 'data-analytics',
    title: 'Data Engineering & Analytics',
    shortLabel: 'Data & Analytics',
    description:
      'Transform fragmented data into reliable pipelines, structured information and actionable insights.',
    capabilities: [
      'Data engineering',
      'ETL and data pipelines',
      'Database architecture',
      'Business intelligence',
      'Advanced analytics',
    ],
    image: '/images/capabilities/data-analytics.webp',
    imageAlt: 'Structured data engineering pipelines and operational analytics workspace',
    ctaLabel: 'Explore Data Engineering',
  },
  {
    number: '07',
    slug: 'design-consulting',
    title: 'Product Engineering & Experience Design',
    shortLabel: 'Product & UX',
    description:
      'Bring products from concept to implementation through thoughtful product strategy, user experience and engineering.',
    capabilities: [
      'Product discovery',
      'UI/UX design',
      'Prototyping',
      'Design systems',
      'Product development',
    ],
    image: '/images/capabilities/design-consulting.webp',
    imageAlt: 'Product discovery, UI/UX design systems, and prototyping workspace',
    ctaLabel: 'Explore Product & Design',
  },
]

interface DisciplinesStackSectionProps {
  id?: string
  activeIndex?: number
  onSelectIndex?: (idx: number) => void
  onDiscussDiscipline: (disciplineTitle: string) => void
}

export default function DisciplinesStackSection({
  id = 'capabilities',
  activeIndex: controlledIndex,
  onSelectIndex,
  onDiscussDiscipline,
}: DisciplinesStackSectionProps) {
  const { localizePath } = useI18n()
  const reducedMotion = Boolean(useReducedMotion())
  const [internalIndex, setInternalIndex] = useState(0)
  const [isMobile, setIsMobile] = useState(false)
  const sectionRef = useRef<HTMLElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const manualLockUntilRef = useRef(0)
  const activeIndexRef = useRef(0)

  const activeIndex = typeof controlledIndex === 'number' ? controlledIndex % SEVEN_DISCIPLINES.length : internalIndex
  activeIndexRef.current = activeIndex
  const setActiveIndex = (next: number | ((prev: number) => number)) => {
    const resolved = typeof next === 'function' ? next(activeIndexRef.current) : next
    if (onSelectIndex) {
      onSelectIndex(resolved)
    } else {
      setInternalIndex(resolved)
    }
  }

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 860)
    check()
    window.addEventListener('resize', check, { passive: true })
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => {
    preloadImages(SEVEN_DISCIPLINES.map((d) => d.image))
  }, [])

  useViewportWheelStepper({
    sectionRef,
    total: SEVEN_DISCIPLINES.length,
    activeIndex,
    onChangeIndex: setActiveIndex,
    disabled: isMobile,
    reducedMotion,
    cooldownMs: 400,
  })

  // Mobile-only passive scroll-progress sync: stages progression cleanly once the section is centered, without jitter or trapping scroll
  useEffect(() => {
    if (!isMobile || reducedMotion || typeof window === 'undefined') return
    const el = sectionRef.current
    if (!el) return

    let rafId = 0
    const syncFromScroll = () => {
      rafId = 0
      if (Date.now() < manualLockUntilRef.current) return
      const rect = el.getBoundingClientRect()
      const vh = window.visualViewport?.height || window.innerHeight
      // Wait until the section meaningfully enters view before advancing
      if (rect.bottom <= vh * 0.2 || rect.top >= vh * 0.62) return
      const totalTravel = Math.max(1, rect.height * 0.92 + vh * 0.24)
      const progressed = Math.min(totalTravel, Math.max(0, vh * 0.56 - rect.top))
      const rawIdx = (progressed / totalTravel) * SEVEN_DISCIPLINES.length
      const current = activeIndexRef.current
      // Small deadband (±0.18) prevents flickering when resting on a card boundary
      if (Math.abs(rawIdx - (current + 0.5)) < 0.68) return
      const nextIdx = Math.min(SEVEN_DISCIPLINES.length - 1, Math.max(0, Math.floor(rawIdx)))
      if (nextIdx !== current) {
        setActiveIndex(nextIdx)
      }
    }

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncFromScroll)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
    }
  }, [isMobile, reducedMotion])

  const prevSlide = () => {
    manualLockUntilRef.current = Date.now() + 3500
    setActiveIndex((prev) => (prev - 1 + SEVEN_DISCIPLINES.length) % SEVEN_DISCIPLINES.length)
  }
  const nextSlide = () => {
    manualLockUntilRef.current = Date.now() + 3500
    setActiveIndex((prev) => (prev + 1) % SEVEN_DISCIPLINES.length)
  }

  return (
    <section
      ref={sectionRef}
      className="ent-section surface-mist has-atmosphere ent-disciplines-section"
      id={id}
      aria-labelledby="disciplines-stack-heading"
    >
      <SectionAtmosphere variant="cobalt-horizon" />
      <div className="ent-container">
        <div className="ent-disc-header">
          <span className="ent-partner-eyebrow">INTEGRATED ENGINEERING ECOSYSTEM</span>
          <h2 id="disciplines-stack-heading">Solve the Right Problem. Build What Fits.</h2>
          <p>
            Seven engineering disciplines connected under one architectural standard, built to turn operational
            bottlenecks into maintainable systems.
          </p>
        </div>

        {/* Stacked Card Slider */}
        <div
          className="ent-stack-wrapper"
          role="region"
          aria-roledescription="carousel"
          aria-label="Seven engineering disciplines"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault()
              prevSlide()
            } else if (e.key === 'ArrowRight') {
              e.preventDefault()
              nextSlide()
            }
          }}
        >
          <button
            type="button"
            className="ent-stack-arrow is-prev"
            onClick={prevSlide}
            aria-label="Previous engineering discipline"
            data-tooltip="Previous discipline"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>

          <div className="ent-stack-stage" ref={stageRef}>
            {SEVEN_DISCIPLINES.map((item, idx) => {
              let offset = idx - activeIndex
              if (offset > Math.floor(SEVEN_DISCIPLINES.length / 2)) offset -= SEVEN_DISCIPLINES.length
              if (offset < -Math.floor(SEVEN_DISCIPLINES.length / 2)) offset += SEVEN_DISCIPLINES.length
              const absOffset = Math.abs(offset)
              const isCenter = offset === 0

              const xValue = isMobile ? `${offset * 100}%` : offset * 108
              const scale = isCenter ? 1 : absOffset === 1 ? 0.92 : absOffset === 2 ? 0.85 : 0.78
              const rotateY = reducedMotion || isMobile ? 0 : offset * -5
              const opacity = isCenter ? 1 : isMobile ? 0 : absOffset === 1 ? 0.62 : absOffset === 2 ? 0.28 : 0
              const zIndex = 10 - absOffset

              return (
                <motion.article
                  key={item.slug}
                  className={isCenter ? 'ent-stack-card is-center' : 'ent-stack-card'}
                  aria-hidden={!isCenter}
                  style={{ zIndex }}
                  initial={false}
                  animate={{
                    x: xValue,
                    scale,
                    rotateY,
                    opacity,
                  }}
                  transition={
                    reducedMotion
                      ? { duration: 0.01 }
                      : { type: 'spring', stiffness: 280, damping: 30, mass: 0.88 }
                  }
                  drag={isCenter ? 'x' : false}
                  dragDirectionLock
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.16}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -48 || info.velocity.x < -280) {
                      nextSlide()
                    } else if (info.offset.x > 48 || info.velocity.x > 280) {
                      prevSlide()
                    }
                  }}
                  onClick={() => {
                    if (!isCenter && absOffset <= 2) {
                      manualLockUntilRef.current = Date.now() + 3500
                      setActiveIndex(idx)
                    }
                  }}
                >
                  <div className="ent-stack-card-media">
                    <motion.img
                      src={item.image}
                      srcSet={`/images/capabilities/${item.slug}-640w.webp 640w, ${item.image} 1200w`}
                      sizes="(max-width: 920px) 92vw, 480px"
                      alt={item.imageAlt}
                      width={1200}
                      height={896}
                      loading={absOffset <= 1 ? 'eager' : 'lazy'}
                      fetchPriority={isCenter ? 'high' : 'auto'}
                      decoding="async"
                      draggable={false}
                      animate={
                        reducedMotion
                          ? undefined
                          : { scale: isCenter ? 1 : 1.04 }
                      }
                      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>

                  <motion.div
                    className="ent-stack-card-body"
                    animate={
                      reducedMotion
                        ? undefined
                        : { opacity: isCenter ? 1 : 0.55, y: isCenter ? 0 : 4 }
                    }
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="ent-stack-card-meta">
                      <span className="ent-stack-num mono-text">DISCIPLINE {item.number}</span>
                      <span className="ent-stack-index mono-text">
                        {item.number} / 0{SEVEN_DISCIPLINES.length}
                      </span>
                    </div>

                    <h3>{item.title}</h3>
                    <p>{item.description}</p>

                    <ul className="ent-stack-cap-list">
                      {item.capabilities.map((cap, capIdx) => (
                        <motion.li
                          key={cap}
                          animate={
                            reducedMotion
                              ? undefined
                              : isCenter
                                ? { opacity: 1, y: 0 }
                                : { opacity: 0.5, y: 2 }
                          }
                          transition={
                            reducedMotion
                              ? { duration: 0.01 }
                              : { duration: 0.22, delay: isCenter ? 0.04 + capIdx * 0.025 : 0, ease: [0.2, 0, 0, 1] }
                          }
                        >
                          <CheckCircle2 size={15} aria-hidden="true" />
                          <span>{cap}</span>
                        </motion.li>
                      ))}
                    </ul>

                    <div className="ent-stack-card-actions">
                      <Link
                        className="ent-pill-primary"
                        to={localizePath(`/services/${item.slug}`)}
                        tabIndex={isCenter ? 0 : -1}
                      >
                        <span>{item.ctaLabel}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        className="ent-pill-outline-dark"
                        tabIndex={isCenter ? 0 : -1}
                        onClick={(e) => {
                          e.stopPropagation()
                          onDiscussDiscipline(item.slug)
                        }}
                      >
                        Discuss Scope
                      </button>
                    </div>
                  </motion.div>
                </motion.article>
              )
            })}
          </div>

          <button
            type="button"
            className="ent-stack-arrow is-next"
            onClick={nextSlide}
            aria-label="Next engineering discipline"
            data-tooltip="Next discipline"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Pagination Dots */}
        <div className="ent-stack-dots" aria-label="Discipline pagination">
          {SEVEN_DISCIPLINES.map((item, idx) => (
            <button
              key={item.slug}
              type="button"
              className={idx === activeIndex ? 'ent-stack-dot is-active' : 'ent-stack-dot'}
              aria-label={`Select Discipline ${item.number}: ${item.title}`}
              data-tooltip={`${item.number}: ${item.title}`}
              onClick={() => setActiveIndex(idx)}
            />
          ))}
        </div>

        {/* 7-Discipline Quick Selector */}
        <div className="ent-arch-connector">
          <div className="ent-arch-nodes" role="tablist" aria-label="Jump to discipline in architecture">
            {SEVEN_DISCIPLINES.map((item, idx) => {
              const isActive = idx === activeIndex
              return (
                <button
                  key={item.slug}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={isActive ? 'ent-arch-node is-active' : 'ent-arch-node'}
                  onClick={() => setActiveIndex(idx)}
                >
                  <span className="mono-text">{item.number}</span>
                  <span>{item.shortLabel}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
