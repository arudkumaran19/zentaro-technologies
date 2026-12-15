import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { SectionAtmosphere } from '../backgrounds/SectionAtmosphere'
import { preloadImages } from '../../lib/imagePreload'

export interface JourneyStep {
  n: string
  title: string
  desc: string
}

interface StageVisual {
  image: string
  imageSrcSet?: string
  alt: string
  headline: string
}

const STAGE_VISUALS: StageVisual[] = [
  {
    image: '/images/partners/partner-startups.webp',
    alt: 'Founders and lead engineer collaborating during an engineering discovery workshop',
    headline: 'Discovery workshop & alignment',
  },
  {
    image: '/images/partners/partner-midmarket.webp',
    alt: 'Engineering and operations leads mapping requirements and technical priorities',
    headline: 'Requirements & feasibility mapping',
  },
  {
    image: '/images/capabilities/design-consulting.webp',
    imageSrcSet: '/images/capabilities/design-consulting-640w.webp 640w, /images/capabilities/design-consulting.webp 1200w',
    alt: 'Product architecture planning, system structure, and interface prototyping',
    headline: 'Architecture & experience planning',
  },
  {
    image: '/images/approach-engineering.webp',
    imageSrcSet: '/images/approach-engineering-640w.webp 640w, /images/approach-engineering.webp 1200w',
    alt: 'Software engineers implementing modular systems and integrating required technologies',
    headline: 'Modular software engineering',
  },
  {
    image: '/images/capabilities/cloud-devops.webp',
    imageSrcSet: '/images/capabilities/cloud-devops-640w.webp 640w, /images/capabilities/cloud-devops.webp 1200w',
    alt: 'Automated testing, validation, and resilient cloud release delivery',
    headline: 'Validation & resilient delivery',
  },
  {
    image: '/images/capabilities/data-analytics.webp',
    imageSrcSet: '/images/capabilities/data-analytics-640w.webp 640w, /images/capabilities/data-analytics.webp 1200w',
    alt: 'Continuous system monitoring, telemetry, and operational optimisation',
    headline: 'Monitoring & continuous evolution',
  },
]

interface EngineeringJourneySectionProps {
  heading: string
  lead: string
  ctaLabel: string
  steps: JourneyStep[]
  onCtaClick: () => void
}

export default function EngineeringJourneySection({
  heading,
  lead,
  ctaLabel,
  steps,
  onCtaClick,
}: EngineeringJourneySectionProps) {
  const reducedMotion = Boolean(useReducedMotion())
  const [activeIndex, setActiveIndex] = useState(0)
  const [isHovered, setIsHovered] = useState(false)
  const sectionRef = useRef<HTMLElement | null>(null)
  const activeRef = useRef(0)
  const wheelLockUntilRef = useRef(0)

  useEffect(() => {
    activeRef.current = activeIndex
  }, [activeIndex])

  useEffect(() => {
    preloadImages(STAGE_VISUALS.map((v) => v.image))
  }, [])

  // Bidirectional full-viewport-gated scroll-to-advance:
  // Ensures the entire section stays cleanly within the viewport (scrolling down OR up) before advancing stages.
  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof window === 'undefined' || window.innerWidth < 960) return

    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return

      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight
      const navTop = 76
      const availableH = vh - navTop
      const cur = activeRef.current
      const goingDown = e.deltaY > 0
      const goingUp = e.deltaY < 0
      const canAdvance = (goingDown && cur < steps.length - 1) || (goingUp && cur > 0)
      if (!canAdvance) return

      const fitsInViewport = rect.height <= availableH + 8
      const isFullyInViewport = fitsInViewport
        ? rect.top >= navTop - 16 && rect.bottom <= vh + 16
        : rect.top <= navTop + 20 && rect.bottom >= vh - 20

      if (!isFullyInViewport) {
        // Section is entering from below (scrolling down) or from above (scrolling up):
        // smoothly bring the whole section into the viewport first before advancing stages.
        const enteringDown = goingDown && rect.top > navTop - 16 && rect.top < vh * 0.72
        const enteringUp = goingUp && rect.bottom < vh + 16 && rect.bottom > vh * 0.28
        if (enteringDown || enteringUp) {
          e.preventDefault()
          e.stopPropagation()
          const now = Date.now()
          if (now < wheelLockUntilRef.current) return
          wheelLockUntilRef.current = now + 420
          el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' })
        }
        return
      }

      // Section is fully framed in viewport: advance or reverse stages cleanly with zero page-scroll leak
      e.preventDefault()
      e.stopPropagation()
      if (Math.abs(e.deltaY) < 8) return
      const now = Date.now()
      if (now < wheelLockUntilRef.current) return
      wheelLockUntilRef.current = now + 400
      setActiveIndex(goingDown ? cur + 1 : cur - 1)
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [steps.length, reducedMotion])

  // Gentle auto-progression when visible and not hovered (paused when reducedMotion)
  useEffect(() => {
    if (reducedMotion || isHovered) return
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % steps.length)
    }, 5200)
    return () => window.clearInterval(timer)
  }, [reducedMotion, isHovered, steps.length])

  const safeIndex = Math.min(activeIndex, Math.max(steps.length - 1, 0))
  const activeStep = steps[safeIndex] ?? steps[0]
  const activeVisual = STAGE_VISUALS[safeIndex] ?? STAGE_VISUALS[0]
  const progressRatio = steps.length > 1 ? safeIndex / (steps.length - 1) : 1

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault()
      setActiveIndex((idx + 1) % steps.length)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault()
      setActiveIndex((idx - 1 + steps.length) % steps.length)
    }
  }

  return (
    <section
      ref={sectionRef}
      className="ent-section ent-journey-section surface-porcelain has-atmosphere"
      id="approach"
      aria-labelledby="engineering-journey-heading"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <SectionAtmosphere variant="porcelain-grid" />
      <div className="ent-container">
        <div className="ent-journey-grid">
          {/* Left Column: Heading + Compact 6-Stage Timeline + CTA */}
          <div className="ent-journey-left-col">
            <header className="ent-journey-header">
              <span className="ent-partner-eyebrow">OUR ENGINEERING APPROACH</span>
              <h2 id="engineering-journey-heading">{heading}</h2>
              <p className="ent-journey-lead">{lead}</p>
            </header>

            <div className="ent-journey-timeline-wrap">
              <div className="ent-journey-track" aria-hidden="true">
                <div
                  className="ent-journey-track-fill"
                  style={{ transform: `scaleY(${progressRatio})` }}
                />
              </div>

              <ol className="ent-journey-list" aria-label="Six engineering methodology stages">
                {steps.map((step, idx) => {
                  const isActive = idx === safeIndex
                  const isCompleted = idx < safeIndex
                  const visual = STAGE_VISUALS[idx] ?? STAGE_VISUALS[0]
                  return (
                    <li
                      key={step.n}
                      className={[
                        'ent-journey-step',
                        isActive ? 'is-active' : '',
                        isCompleted ? 'is-completed' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <button
                        type="button"
                        className="ent-journey-step-btn"
                        aria-current={isActive ? 'step' : undefined}
                        onClick={() => setActiveIndex(idx)}
                        onKeyDown={(e) => handleKeyDown(e, idx)}
                      >
                        <span className="ent-journey-node" aria-hidden="true">
                          <span className="ent-journey-node-dot" />
                        </span>

                        <span className="ent-journey-step-num mono-text">{step.n}</span>
                        <strong className="ent-journey-step-title">{step.title}</strong>
                        <span className="ent-journey-step-desc">{step.desc}</span>
                      </button>

                      {/* Inline compact visual for mobile (< 860px) */}
                      {isActive && (
                        <div className="ent-journey-mobile-media">
                          <img
                            src={visual.image}
                            srcSet={visual.imageSrcSet}
                            sizes="92vw"
                            alt={visual.alt}
                            width={1200}
                            height={900}
                            loading="eager"
                            decoding="async"
                          />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </div>

            <div className="ent-journey-cta-wrap">
              <a
                className="ent-pill-primary"
                href="#contact"
                onClick={(event) => {
                  event.preventDefault()
                  onCtaClick()
                }}
              >
                <span>{ctaLabel}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right Column: Inset Squircle Visual Card with Stage Meta & Pagination Dots */}
          <aside className="ent-journey-sticky-col" aria-label="Active engineering stage preview">
            <div className="ent-journey-sticky-card">
              <div className="ent-journey-inset-frame">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={activeVisual.image}
                    src={activeVisual.image}
                    srcSet={activeVisual.imageSrcSet}
                    sizes="(max-width: 1100px) 44vw, 540px"
                    alt={activeVisual.alt}
                    width={1200}
                    height={900}
                    loading="eager"
                    decoding="async"
                    initial={reducedMotion ? false : { opacity: 0.25 }}
                    animate={{ opacity: 1 }}
                    exit={reducedMotion ? undefined : { opacity: 0.25 }}
                    transition={
                      reducedMotion
                        ? { duration: 0.01 }
                        : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
                    }
                  />
                </AnimatePresence>
              </div>

              <div className="ent-journey-panel-meta">
                <span className="ent-journey-panel-badge mono-text">
                  {activeStep?.n ?? '01'} / {(activeStep?.title ?? 'DISCOVER').toUpperCase()}
                </span>
                <h3>{activeVisual.headline}</h3>
              </div>

              <div className="ent-journey-dots" role="tablist" aria-label="Select engineering stage">
                {steps.map((step, idx) => {
                  const isActive = idx === safeIndex
                  return (
                    <button
                      key={step.n}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Stage ${step.n}: ${step.title}`}
                      className={isActive ? 'ent-journey-dot is-active' : 'ent-journey-dot'}
                      onClick={() => setActiveIndex(idx)}
                    />
                  )
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
