import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { SectionAtmosphere } from '../backgrounds/SectionAtmosphere'
import { preloadImages } from '../../lib/imagePreload'

export interface PartnerCategory {
  number: string
  id: string
  title: string
  description: string
  focusTags: string[]
  image: string
  imageSrcSet?: string
  imageAlt: string
}

const PARTNER_CATEGORIES: PartnerCategory[] = [
  {
    number: '01',
    id: 'startups-entrepreneurs',
    title: 'Startups & Entrepreneurs',
    description:
      'Technology foundations, MVP development and digital product engineering to help turn ideas into practical solutions.',
    focusTags: [
      'Technology foundations',
      'MVP development',
      'Digital product engineering',
      'SaaS platforms',
      'Technical architecture',
    ],
    image: '/images/partners/partner-startups.webp',
    imageAlt: 'Sunlit minimalist founder studio desk with laptop wireframe, sketch notebooks, and brass pencil',
  },
  {
    number: '02',
    id: 'smes',
    title: 'Small & Medium-sized Enterprises',
    description:
      'Integrated technology solutions that improve operations, efficiency and digital capabilities.',
    focusTags: [
      'Integrated technology',
      'Operational efficiency',
      'Custom software',
      'Digital platforms',
      'Cloud adoption',
    ],
    image: '/images/partners/partner-smb.webp',
    imageAlt: 'Calm contemporary boutique office workspace with oak tables, slate-blue chairs, and clean desktop display',
  },
  {
    number: '03',
    id: 'growing-businesses',
    title: 'Growing Businesses',
    description:
      'Scalable software, automation and infrastructure that support increasing operational demands.',
    focusTags: [
      'Scalable software',
      'Workflow automation',
      'Cloud infrastructure',
      'Data & analytics',
      'Operational systems',
    ],
    image: '/images/partners/partner-midmarket.webp',
    imageAlt: 'Light-filled modern engineering floor with aligned dual-monitor workstations and navy acoustic panels',
  },
  {
    number: '04',
    id: 'established-organisations',
    title: 'Established Organisations',
    description:
      'Reliable technology engineering, integration and modernisation for existing business environments.',
    focusTags: [
      'System integration',
      'Legacy modernisation',
      'Reliable engineering',
      'Data governance',
      'Security hardening',
    ],
    image: '/images/partners/partner-established.webp',
    imageAlt: 'Classic pale limestone atrium seamlessly connected by a modern glass-and-steel architectural corridor',
  },
  {
    number: '05',
    id: 'enterprise-teams',
    title: 'Enterprise Teams',
    description:
      'Collaborative engineering, enterprise platforms and technology solutions designed around organisational requirements.',
    focusTags: [
      'Enterprise platforms',
      'AI integration',
      'Cloud architecture',
      'Cybersecurity',
      'Collaborative delivery',
    ],
    image: '/images/partners/partner-enterprise.webp',
    imageAlt: 'Executive architecture briefing room with travertine stone wall, oak table, and city skyline windows',
  },
  {
    number: '06',
    id: 'digital-transformation',
    title: 'Digital Transformation Initiatives',
    description:
      'Practical support for modernising processes, integrating systems and adopting appropriate technologies.',
    focusTags: [
      'Process modernisation',
      'System integration',
      'Applied AI adoption',
      'Architecture advisory',
      'Change enablement',
    ],
    image: '/images/partners/partner-transformation.webp',
    imageAlt: 'Modern systems integration studio with glass architectural flow board and travertine stone console',
  },
  {
    number: '07',
    id: 'external-partners',
    title: 'External Technology Partners',
    description:
      'Engineering collaboration, technical delivery and specialist development support for complementary technology teams.',
    focusTags: [
      'Engineering collaboration',
      'Technical delivery',
      'Specialist development',
      'API & platform integration',
      'Shared standards',
    ],
    image: '/images/partners/partner-external.webp',
    imageAlt: 'Twin-bay engineering collaboration studio with facing dark-slate workbenches joined by an oak central table',
  },
]

interface PartnerEcosystemSectionProps {
  onExplorePartner: (categoryTitle: string) => void
  embedded?: boolean
}

export default function PartnerEcosystemSection({ onExplorePartner, embedded = false }: PartnerEcosystemSectionProps) {
  const reducedMotion = Boolean(useReducedMotion())
  const [activeIndex, setActiveIndex] = useState(0)
  const [isMobile, setIsMobile] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mobileTabsRef = useRef<HTMLDivElement | null>(null)
  const mobileTabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const manualLockUntilRef = useRef(0)
  const activeIndexRef = useRef(0)

  activeIndexRef.current = activeIndex

  // Keep the active mobile category tab centered in the horizontal tab strip
  // whenever activeIndex advances (via scroll sync, tap, or prev/next controls).
  useEffect(() => {
    if (!isMobile) return
    const strip = mobileTabsRef.current
    const activeTab = mobileTabRefs.current[activeIndex]
    if (!strip || !activeTab) return
    const targetLeft = Math.max(
      0,
      activeTab.offsetLeft - strip.clientWidth / 2 + activeTab.clientWidth / 2,
    )
    strip.scrollTo({
      left: targetLeft,
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }, [activeIndex, isMobile, reducedMotion])

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 960)
    check()
    window.addEventListener('resize', check, { passive: true })
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => {
    preloadImages(PARTNER_CATEGORIES.map((c) => c.image))
  }, [])

  // Mobile-only passive scroll-progress sync: stages Who Zentaro Serves smoothly once centered, with hysteresis to prevent jitter
  useEffect(() => {
    if (!isMobile || reducedMotion || typeof window === 'undefined') return
    const el = containerRef.current
    if (!el) return

    let rafId = 0
    const syncFromScroll = () => {
      rafId = 0
      if (Date.now() < manualLockUntilRef.current) return
      const rect = el.getBoundingClientRect()
      const vh = window.visualViewport?.height || window.innerHeight
      if (rect.bottom <= vh * 0.2 || rect.top >= vh * 0.62) return
      const totalTravel = Math.max(1, rect.height * 0.92 + vh * 0.24)
      const progressed = Math.min(totalTravel, Math.max(0, vh * 0.56 - rect.top))
      const rawIdx = (progressed / totalTravel) * PARTNER_CATEGORIES.length
      const current = activeIndexRef.current
      if (Math.abs(rawIdx - (current + 0.5)) < 0.68) return
      const nextIdx = Math.min(PARTNER_CATEGORIES.length - 1, Math.max(0, Math.floor(rawIdx)))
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

  const activeCategory = PARTNER_CATEGORIES[activeIndex] ?? PARTNER_CATEGORIES[0]

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((idx + 1) % PARTNER_CATEGORIES.length)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((idx - 1 + PARTNER_CATEGORIES.length) % PARTNER_CATEGORIES.length)
    } else if (e.key === 'Home') {
      e.preventDefault()
      setActiveIndex(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      setActiveIndex(PARTNER_CATEGORIES.length - 1)
    }
  }

  const innerContent = (
    <div
      ref={containerRef}
      className={embedded ? 'ent-container ent-serves-band' : 'ent-container'}
      id={embedded ? 'who-zentaro-serves' : undefined}
    >
        <div className="ent-partner-head-row">
          <div className="ent-partner-head-copy">
            <span className="ent-partner-eyebrow">WHO ZENTARO SERVES</span>
            <h2 id="partner-ecosystem-heading">Technology for every stage of growth.</h2>
          </div>
          <p className="ent-partner-subcopy">
            We work with organisations at different stages of growth, helping them navigate technology decisions, build
            dependable digital solutions and strengthen their capabilities.
          </p>
        </div>

        {!isMobile ? (
          <div
            className="ent-haccordion"
            role="tablist"
            aria-label="Partner organisation categories"
          >
            {PARTNER_CATEGORIES.map((cat, idx) => {
              const isActive = idx === activeIndex
              const panelId = `partner-panel-${cat.id}`
              const tabId = `partner-tab-${cat.id}`

              return (
                <div
                  key={cat.id}
                  className={isActive ? 'ent-hacc-item is-active' : 'ent-hacc-item'}
                >
                  {!isActive ? (
                    <button
                      type="button"
                      id={tabId}
                      role="tab"
                      aria-selected={false}
                      aria-controls={panelId}
                      className="ent-hacc-collapsed-btn"
                      data-tooltip={`View how we can help ${cat.title}`}
                      onClick={() => {
                        manualLockUntilRef.current = Date.now() + 3500
                        setActiveIndex(idx)
                      }}
                      onKeyDown={(e) => handleKeyDown(e, idx)}
                    >
                      <span className="ent-hacc-vertical-title">{cat.title}</span>
                      <span className="ent-hacc-num-badge mono-text">{cat.number}</span>
                    </button>
                  ) : (
                    <motion.div
                      id={panelId}
                      role="tabpanel"
                      aria-labelledby={tabId}
                      className="ent-hacc-expanded"
                      initial={reducedMotion ? false : { opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={
                        reducedMotion
                          ? { duration: 0.01 }
                          : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
                      }
                    >
                      <motion.div
                        className="ent-hacc-expanded-media"
                        initial={reducedMotion ? false : { opacity: 0, scale: 1.03 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={
                          reducedMotion
                            ? { duration: 0.01 }
                            : { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
                        }
                      >
                        <img
                          src={cat.image}
                          srcSet={cat.imageSrcSet}
                          sizes="(max-width: 959px) 92vw, 480px"
                          alt={cat.imageAlt}
                          width={1200}
                          height={800}
                          loading="eager"
                          fetchPriority="high"
                          decoding="async"
                        />
                      </motion.div>

                      <div className="ent-hacc-expanded-copy">
                        <div className="ent-hacc-expanded-top">
                          <span className="ent-hacc-num-badge is-active mono-text">{cat.number}</span>
                          <span className="ent-hacc-help-label">How we can help</span>
                        </div>

                        <h3>{cat.title}</h3>
                        <p>{cat.description}</p>

                        <ul className="ent-hacc-tags" aria-label={`Focus areas for ${cat.title}`}>
                          {cat.focusTags.map((tag, tagIdx) => (
                            <motion.li
                              key={tag}
                              initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={
                                reducedMotion
                                  ? { duration: 0.01 }
                                  : { duration: 0.22, delay: 0.04 + tagIdx * 0.025, ease: [0.2, 0, 0, 1] }
                              }
                            >
                              {tag}
                            </motion.li>
                          ))}
                        </ul>

                        <div className="ent-hacc-actions">
                          <button
                            type="button"
                            className="ent-pill-primary"
                            data-tooltip={`Discuss a project for ${cat.title}`}
                            onClick={() => onExplorePartner(cat.title)}
                          >
                            <span>Explore How We Help</span>
                            <ArrowRight size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="ent-partner-mobile">
            <div className="ent-partner-mobile-nav-row">
              <div
                ref={mobileTabsRef}
                className="ent-partner-mobile-tabs"
                role="tablist"
                aria-label="Partner organisation categories"
              >
                {PARTNER_CATEGORIES.map((cat, idx) => {
                  const isActive = idx === activeIndex
                  return (
                    <button
                      key={cat.id}
                      ref={(el) => {
                        mobileTabRefs.current[idx] = el
                      }}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={isActive ? 'ent-partner-mobile-tab is-active' : 'ent-partner-mobile-tab'}
                      onClick={() => {
                        manualLockUntilRef.current = Date.now() + 2400
                        setActiveIndex(idx)
                      }}
                    >
                      <span className="mono-text">{cat.number}</span>
                      <span>{cat.title}</span>
                    </button>
                  )
                })}
              </div>

              <div className="ent-partner-mobile-arrows" aria-label="Step partner categories">
                <button
                  type="button"
                  className="ent-partner-mobile-arrow"
                  aria-label="Previous partner category"
                  disabled={activeIndex === 0}
                  onClick={() => {
                    manualLockUntilRef.current = Date.now() + 2400
                    setActiveIndex((prev) => Math.max(0, prev - 1))
                  }}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                </button>
                <span className="ent-partner-mobile-counter mono-text">
                  {activeCategory.number}/{String(PARTNER_CATEGORIES.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  className="ent-partner-mobile-arrow"
                  aria-label="Next partner category"
                  disabled={activeIndex === PARTNER_CATEGORIES.length - 1}
                  onClick={() => {
                    manualLockUntilRef.current = Date.now() + 2400
                    setActiveIndex((prev) => Math.min(PARTNER_CATEGORIES.length - 1, prev + 1))
                  }}
                >
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.article
                key={activeCategory.id}
                className="ent-partner-mobile-card"
                role="tabpanel"
                drag="x"
                dragDirectionLock
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.14}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -48 || info.velocity.x < -280) {
                    manualLockUntilRef.current = Date.now() + 3500
                    setActiveIndex((prev) => Math.min(PARTNER_CATEGORIES.length - 1, prev + 1))
                  } else if (info.offset.x > 48 || info.velocity.x > 280) {
                    manualLockUntilRef.current = Date.now() + 3500
                    setActiveIndex((prev) => Math.max(0, prev - 1))
                  }
                }}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={
                  reducedMotion
                    ? { duration: 0.01 }
                    : { duration: 0.26, ease: [0.22, 1, 0.36, 1] }
                }
              >
                <motion.div
                  className="ent-partner-mobile-media"
                  initial={reducedMotion ? false : { scale: 1.03 }}
                  animate={{ scale: 1 }}
                  transition={
                    reducedMotion
                      ? { duration: 0.01 }
                      : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                  }
                >
                  <img
                    src={activeCategory.image}
                    srcSet={activeCategory.imageSrcSet}
                    sizes="(max-width: 959px) 92vw, 480px"
                    alt={activeCategory.imageAlt}
                    width={1200}
                    height={800}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                  />
                </motion.div>
                <div className="ent-partner-mobile-body">
                  <div className="ent-hacc-expanded-top">
                    <span className="ent-hacc-num-badge is-active mono-text">{activeCategory.number}</span>
                    <span className="ent-hacc-help-label">How we can help</span>
                  </div>
                  <h3>{activeCategory.title}</h3>
                  <p>{activeCategory.description}</p>
                  <ul className="ent-hacc-tags">
                    {activeCategory.focusTags.map((tag, tagIdx) => (
                      <motion.li
                        key={tag}
                        initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={
                          reducedMotion
                            ? { duration: 0.01 }
                            : { duration: 0.2, delay: 0.04 + tagIdx * 0.025, ease: [0.2, 0, 0, 1] }
                        }
                      >
                        {tag}
                      </motion.li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="ent-pill-primary"
                    onClick={() => onExplorePartner(activeCategory.title)}
                  >
                    <span>Explore How We Help</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </motion.article>
            </AnimatePresence>
          </div>
        )}
    </div>
  )

  if (embedded) return innerContent

  return (
    <section
      className="ent-section surface-pearl has-atmosphere ent-partner-section"
      id="who-we-partner-with"
      aria-labelledby="partner-ecosystem-heading"
    >
      <SectionAtmosphere variant="pearl-grid" />
      {innerContent}
    </section>
  )
}
