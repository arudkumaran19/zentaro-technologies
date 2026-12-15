import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check } from 'lucide-react'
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
  caption: string
}

const STAGE_VISUALS: StageVisual[] = [
  {
    image: '/images/partners/partner-startups.webp',
    alt: 'Founders and lead engineer collaborating during an engineering discovery workshop',
    caption: 'Engineering discovery workshop and stakeholder alignment.',
  },
  {
    image: '/images/partners/partner-midmarket.webp',
    alt: 'Engineering and operations leads mapping requirements and technical priorities',
    caption: 'Requirements mapping, feasibility review, and technical scoping.',
  },
  {
    image: '/images/capabilities/design-consulting.webp',
    imageSrcSet: '/images/capabilities/design-consulting-640w.webp 640w, /images/capabilities/design-consulting.webp 1200w',
    alt: 'Product architecture planning, system structure, and interface prototyping',
    caption: 'System architecture, interface prototyping, and technical strategy.',
  },
  {
    image: '/images/approach-engineering.webp',
    imageSrcSet: '/images/approach-engineering-640w.webp 640w, /images/approach-engineering.webp 1200w',
    alt: 'Software engineers implementing modular systems and integrating required technologies',
    caption: 'Modular software engineering and systems integration.',
  },
  {
    image: '/images/capabilities/cloud-devops.webp',
    imageSrcSet: '/images/capabilities/cloud-devops-640w.webp 640w, /images/capabilities/cloud-devops.webp 1200w',
    alt: 'Automated testing, validation, and resilient cloud release delivery',
    caption: 'Software testing, validation, and resilient production deployment.',
  },
  {
    image: '/images/capabilities/data-analytics.webp',
    imageSrcSet: '/images/capabilities/data-analytics-640w.webp 640w, /images/capabilities/data-analytics.webp 1200w',
    alt: 'Continuous system monitoring, telemetry, and operational optimisation',
    caption: 'Continuous monitoring, maintenance, and operational optimisation.',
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
  const stepRefs = useRef<Array<HTMLLIElement | null>>([])

  useEffect(() => {
    preloadImages(STAGE_VISUALS.map((v) => v.image))
  }, [])

  // Synchronise active stage with viewport scroll position via IntersectionObserver
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const nodes = stepRefs.current.filter((el): el is HTMLLIElement => Boolean(el))
    if (nodes.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx: number | null = null
        let bestRatio = -1
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const idxAttr = entry.target.getAttribute('data-stage-index')
          const idx = idxAttr ? Number(idxAttr) : NaN
          if (Number.isNaN(idx)) continue
          if (entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio
            bestIdx = idx
          }
        }
        if (bestIdx !== null) {
          setActiveIndex((prev) => (prev === bestIdx ? prev : bestIdx))
        }
      },
      {
        rootMargin: '-28% 0px -42% 0px',
        threshold: [0.1, 0.35, 0.6],
      },
    )

    for (const node of nodes) {
      observer.observe(node)
    }
    return () => observer.disconnect()
  }, [steps.length])

  const safeIndex = Math.min(activeIndex, Math.max(steps.length - 1, 0))
  const activeStep = steps[safeIndex] ?? steps[0]
  const activeVisual = STAGE_VISUALS[safeIndex] ?? STAGE_VISUALS[0]
  const progressRatio = steps.length > 1 ? safeIndex / (steps.length - 1) : 1

  const handleSelectStage = (idx: number) => {
    setActiveIndex(idx)
    const target = stepRefs.current[idx]
    if (target) {
      target.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'center',
      })
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault()
      handleSelectStage((idx + 1) % steps.length)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault()
      handleSelectStage((idx - 1 + steps.length) % steps.length)
    }
  }

  return (
    <section
      className="ent-section ent-journey-section surface-porcelain has-atmosphere"
      id="approach"
      aria-labelledby="engineering-journey-heading"
    >
      <SectionAtmosphere variant="porcelain-grid" />
      <div className="ent-container">
        <header className="ent-journey-header">
          <span className="ent-partner-eyebrow">ENGINEERING METHODOLOGY</span>
          <h2 id="engineering-journey-heading">{heading}</h2>
          <p className="ent-journey-lead">{lead}</p>
        </header>

        <div className="ent-journey-grid">
          {/* Left Column: Vertical Engineering Timeline */}
          <div className="ent-journey-timeline-col">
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
                      ref={(el) => {
                        stepRefs.current[idx] = el
                      }}
                      data-stage-index={idx}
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
                        onClick={() => handleSelectStage(idx)}
                        onKeyDown={(e) => handleKeyDown(e, idx)}
                      >
                        <span className="ent-journey-node" aria-hidden="true">
                          {isCompleted ? <Check size={12} strokeWidth={2.6} /> : <span className="ent-journey-node-dot" />}
                        </span>

                        <div className="ent-journey-step-content">
                          <div className="ent-journey-step-meta">
                            <span className="ent-journey-step-num mono-text">{step.n}</span>
                            <strong>{step.title}</strong>
                          </div>
                          <p>{step.desc}</p>

                          {/* Inline compact visual for mobile (< 860px) */}
                          <div className="ent-journey-mobile-media">
                            <img
                              src={visual.image}
                              srcSet={visual.imageSrcSet}
                              sizes="92vw"
                              alt={visual.alt}
                              width={1200}
                              height={900}
                              loading={idx <= 1 ? 'eager' : 'lazy'}
                              decoding="async"
                            />
                          </div>
                        </div>
                      </button>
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

          {/* Right Column: Sticky Inset Visual Panel (Desktop & Tablet) */}
          <aside className="ent-journey-sticky-col" aria-label="Active engineering stage preview">
            <div className="ent-journey-sticky-card">
              <div className="ent-journey-inset-frame">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={activeVisual.image}
                    src={activeVisual.image}
                    srcSet={activeVisual.imageSrcSet}
                    sizes="(max-width: 1100px) 44vw, 560px"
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
                <div className="ent-journey-panel-top">
                  <span className="ent-journey-panel-badge mono-text">
                    STAGE {activeStep?.n ?? '01'} / 0{steps.length}
                  </span>
                  <span className="ent-journey-panel-caption-label">Engineering Journey</span>
                </div>
                <h3>{activeStep?.title}</h3>
                <p>{activeVisual.caption}</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
