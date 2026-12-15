import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { SectionAtmosphere } from '../backgrounds/SectionAtmosphere'

export interface PartnerCategory {
  number: string
  id: string
  title: string
  description: string
  focusTags: string[]
  image: string
  imageAlt: string
}

const PARTNER_CATEGORIES: PartnerCategory[] = [
  {
    number: '01',
    id: 'startups-founders',
    title: 'Startups & Founders',
    description:
      'From early-stage concepts to scalable digital products, we help founders transform ideas into reliable technology solutions.',
    focusTags: [
      'MVP engineering',
      'Product development',
      'SaaS platforms',
      'AI-powered products',
      'Technical architecture',
    ],
    image: '/images/partners/partner-startups.webp',
    imageAlt: 'Startup founders and a lead engineer collaborating over architectural sketches and a laptop',
  },
  {
    number: '02',
    id: 'small-growing-businesses',
    title: 'Small & Growing Businesses',
    description:
      'We help growing businesses streamline operations, modernise their digital infrastructure and build technology that supports their next stage of growth.',
    focusTags: [
      'Business process automation',
      'Custom software',
      'Websites and digital platforms',
      'Cloud adoption',
      'Operational systems',
    ],
    image: '/images/partners/partner-smb.webp',
    imageAlt: 'Small business owner and operations lead reviewing digital workflow tools together',
  },
  {
    number: '03',
    id: 'mid-market-organisations',
    title: 'Mid-Market Organisations',
    description:
      'We work with growing organisations to connect systems, improve operational efficiency and establish scalable technology foundations.',
    focusTags: [
      'System integration',
      'Enterprise applications',
      'Data and analytics',
      'Workflow automation',
      'Infrastructure modernisation',
    ],
    image: '/images/partners/partner-midmarket.webp',
    imageAlt: 'Cross-functional engineering and operations leads aligning system architecture around a table',
  },
  {
    number: '04',
    id: 'enterprises',
    title: 'Enterprises',
    description:
      'We support complex technology environments through thoughtful engineering, integration, security and long-term architectural planning.',
    focusTags: [
      'Enterprise software',
      'AI integration',
      'Cloud architecture',
      'Cybersecurity',
      'Digital transformation',
    ],
    image: '/images/partners/partner-enterprise.webp',
    imageAlt: 'Senior enterprise technology architects discussing cloud and security strategy in a sunlit boardroom',
  },
  {
    number: '05',
    id: 'institutions-education',
    title: 'Institutions & Education',
    description:
      'We aim to help educational and institutional organisations explore modern technology, improve digital operations and expand their capabilities.',
    focusTags: [
      'Learning platforms',
      'Digital infrastructure',
      'Custom institutional systems',
      'Data management',
      'Technology enablement',
    ],
    image: '/images/partners/partner-education.webp',
    imageAlt: 'University faculty and institutional technology leads reviewing digital learning platform layouts',
  },
  {
    number: '06',
    id: 'nonprofits-social',
    title: 'Nonprofits & Social Organisations',
    description:
      'We seek opportunities to help mission-driven organisations use technology to improve accessibility, operations and community outcomes.',
    focusTags: [
      'Digital platforms',
      'Website development',
      'Process automation',
      'Technology accessibility',
      'Digital transformation guidance',
    ],
    image: '/images/partners/partner-nonprofit.webp',
    imageAlt: 'Nonprofit programme coordinators and a software engineer planning accessible digital tools together',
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

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 960)
    check()
    window.addEventListener('resize', check, { passive: true })
    return () => window.removeEventListener('resize', check)
  }, [])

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
    <div className={embedded ? 'ent-container ent-serves-band' : 'ent-container'} id={embedded ? 'who-zentaro-serves' : undefined}>
        <div className="ent-partner-head-row">
          <div className="ent-partner-head-copy">
            <span className="ent-partner-eyebrow">PARTNER ECOSYSTEM</span>
            <h2 id="partner-ecosystem-heading">Who We Partner With</h2>
          </div>
          <p className="ent-partner-subcopy">
            Every organisation has different challenges, ambitions and technical requirements. We collaborate with teams
            at different stages of growth to design and deliver technology that fits their needs.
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
                      onClick={() => setActiveIndex(idx)}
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
                      initial={reducedMotion ? false : { opacity: 0.72 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
                    >
                      <div className="ent-hacc-expanded-copy">
                        <div className="ent-hacc-expanded-top">
                          <span className="ent-hacc-num-badge is-active mono-text">{cat.number}</span>
                          <span className="ent-hacc-help-label">How we can help</span>
                        </div>

                        <h3>{cat.title}</h3>
                        <p>{cat.description}</p>

                        <ul className="ent-hacc-tags" aria-label={`Focus areas for ${cat.title}`}>
                          {cat.focusTags.map((tag) => (
                            <li key={tag}>{tag}</li>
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

                      <div className="ent-hacc-expanded-media">
                        <img
                          src={cat.image}
                          alt={cat.imageAlt}
                          width={1200}
                          height={800}
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                    </motion.div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="ent-partner-mobile">
            <div className="ent-partner-mobile-tabs" role="tablist" aria-label="Partner organisation categories">
              {PARTNER_CATEGORIES.map((cat, idx) => {
                const isActive = idx === activeIndex
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={isActive ? 'ent-partner-mobile-tab is-active' : 'ent-partner-mobile-tab'}
                    onClick={() => setActiveIndex(idx)}
                  >
                    <span className="mono-text">{cat.number}</span>
                    <span>{cat.title}</span>
                  </button>
                )
              })}
            </div>

            <article className="ent-partner-mobile-card" role="tabpanel">
              <div className="ent-partner-mobile-media">
                <img
                  src={activeCategory.image}
                  alt={activeCategory.imageAlt}
                  width={1200}
                  height={800}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="ent-partner-mobile-body">
                <div className="ent-hacc-expanded-top">
                  <span className="ent-hacc-num-badge is-active mono-text">{activeCategory.number}</span>
                  <span className="ent-hacc-help-label">How we can help</span>
                </div>
                <h3>{activeCategory.title}</h3>
                <p>{activeCategory.description}</p>
                <ul className="ent-hacc-tags">
                  {activeCategory.focusTags.map((tag) => (
                    <li key={tag}>{tag}</li>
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
            </article>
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
