import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Clock,
  Linkedin,
  Mail,
  MessageCircle,
  Pause,
  Play,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import NeuralCanvas from '../components/three/NeuralCanvas'
import PartnerEcosystemSection from '../components/home/PartnerEcosystemSection'
import DisciplinesStackSection from '../components/home/DisciplinesStackSection'
import EngineeringJourneySection from '../components/home/EngineeringJourneySection'
import ProjectEnquiryForm from '../components/contact/ProjectEnquiryForm'
import { PhilosophySymbol, SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { findAuthorProfileUrl } from '../config/site'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { cmsApi, type CmsArticle, type CmsAuthor } from '../lib/api'
import { trackEvent } from '../lib/analytics'
import { EASE_EDITORIAL, scrollToSection, setupScrollReveal, SPRING_PILL } from '../lib/motion'
import {
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildWebPageJsonLd,
  buildWebsiteJsonLd,
  resolveAbsoluteUrl,
  slugifyAuthorName,
  useSeoMeta,
} from '../lib/seo'

const HeroScene = lazy(() => import('../components/three/HeroScene'))

interface HomePageProps {
  activeCapability: number
  setActiveCapability: React.Dispatch<React.SetStateAction<number>>
  activeIndustry: number | null
  setActiveIndustry: React.Dispatch<React.SetStateAction<number | null>>
}

type LeadershipPerson = {
  name: string
  slug: string
  role: string
  portrait: string
  portraitWidth: number
  portraitHeight: number
  intro: string
  focus: string
  linkedin: string
}

/**
 * Builds the custom SVG bay-cutout card path using a true concentric circular
 * arc around the upper-right portrait with smooth tangential entry/exit curves.
 */
function buildZentaroCardPath(w: number, h: number, compact: boolean, centerNotch = false): string {
  const safeW = Math.max(w, 260)
  const safeH = Math.max(h, 240)
  const r = compact ? 16 : 18

  if (centerNotch) {
    const avatarR = 44
    const cx = +(safeW / 2).toFixed(2)
    const cy = 0
    const rc = avatarR + 10
    const startRad = (170 * Math.PI) / 180
    const endRad = (10 * Math.PI) / 180
    const ax1 = +(cx + rc * Math.cos(startRad)).toFixed(2)
    const ay1 = +(cy + rc * Math.sin(startRad)).toFixed(2)
    const ax2 = +(cx + rc * Math.cos(endRad)).toFixed(2)
    const ay2 = +(cy + rc * Math.sin(endRad)).toFixed(2)
    const bayLeft = Math.max(r + 12, +(ax1 - 22).toFixed(2))
    const bayRight = Math.min(safeW - r - 12, +(ax2 + 22).toFixed(2))

    return [
      `M 0,${r}`,
      `Q 0,0 ${r},0`,
      `L ${bayLeft},0`,
      `C ${+(bayLeft + 14).toFixed(2)},0 ${+(ax1 - 2).toFixed(2)},2 ${ax1},${ay1}`,
      `A ${rc},${rc} 0 0,0 ${ax2},${ay2}`,
      `C ${+(ax2 + 2).toFixed(2)},2 ${+(bayRight - 14).toFixed(2)},0 ${bayRight},0`,
      `L ${safeW - r},0`,
      `Q ${safeW},0 ${safeW},${r}`,
      `L ${safeW},${safeH - r}`,
      `Q ${safeW},${safeH} ${safeW - r},${safeH}`,
      `L ${r},${safeH}`,
      `Q 0,${safeH} 0,${safeH - r}`,
      'Z',
    ].join(' ')
  }

  const rightInset = compact ? 16 : 20
  const avatarR = compact ? 43 : 52
  const avatarTop = compact ? -24 : -28
  const cx = safeW - rightInset - avatarR
  const cy = avatarTop + avatarR
  const rc = avatarR + (compact ? 10 : 11)

  // Exact concentric arc start (~174 deg, left side) & end (~48 deg, lower-right)
  const startRad = (174 * Math.PI) / 180
  const endRad = (48 * Math.PI) / 180
  const ax1 = +(cx + rc * Math.cos(startRad)).toFixed(2)
  const ay1 = +(cy + rc * Math.sin(startRad)).toFixed(2)
  const ax2 = +(cx + rc * Math.cos(endRad)).toFixed(2)
  const ay2 = +(cy + rc * Math.sin(endRad)).toFixed(2)

  const bayStart = Math.max(r + 12, +(ax1 - (compact ? 26 : 32)).toFixed(2))
  const rightEndY = +(ay2 + (compact ? 18 : 22)).toFixed(2)

  return [
    `M 0,${r}`,
    `Q 0,0 ${r},0`,
    `L ${bayStart},0`,
    `C ${+(bayStart + (compact ? 16 : 20)).toFixed(2)},0 ${+(ax1 + 1).toFixed(2)},${Math.max(4, +(ay1 - 18).toFixed(2))} ${ax1},${ay1}`,
    `A ${rc},${rc} 0 0,0 ${ax2},${ay2}`,
    `C ${+(ax2 + (safeW - ax2) * 0.45).toFixed(2)},${+(ay2 - 4).toFixed(2)} ${safeW},${+(ay2 + 4).toFixed(2)} ${safeW},${rightEndY}`,
    `L ${safeW},${safeH - r}`,
    `Q ${safeW},${safeH} ${safeW - r},${safeH}`,
    `L ${r},${safeH}`,
    `Q 0,${safeH} 0,${safeH - r}`,
    'Z',
  ].join(' ')
}

function LeadershipCard({
  person,
  index,
  authorHref,
  focusLabel,
  linkedinAria,
}: {
  person: LeadershipPerson
  index: number
  authorHref: string
  focusLabel: string
  linkedinAria: string
}) {
  const cardRef = useRef<HTMLElement>(null)
  const [cardSize, setCardSize] = useState<{ w: number; h: number; compact: boolean; centerNotch: boolean }>({
    w: 384,
    h: 360,
    compact: false,
    centerNotch: false,
  })

  useEffect(() => {
    const el = cardRef.current
    if (!el) return

    const update = () => {
      const rect = el.getBoundingClientRect()
      const w = Math.round(rect.width)
      const h = Math.round(rect.height)
      if (w > 0 && h > 0) {
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
        const compact = vw <= 430
        const centerNotch = vw <= 767
        setCardSize((prev) =>
          prev.w === w && prev.h === h && prev.compact === compact && prev.centerNotch === centerNotch
            ? prev
            : { w, h, compact, centerNotch },
        )
      }
    }

    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <article ref={cardRef} className="ent-leader-card">
      <svg
        aria-hidden="true"
        className="ent-leader-svg-surface"
        viewBox={`0 0 ${cardSize.w} ${cardSize.h}`}
        preserveAspectRatio="none"
      >
        <path
          className="ent-leader-svg-path"
          d={buildZentaroCardPath(cardSize.w, cardSize.h, cardSize.compact, cardSize.centerNotch)}
        />
      </svg>

      <div className="ent-leader-avatar-overlap">
        <img
          className={`ent-leader-photo ent-leader-photo-${(index % 3) + 1}`}
          src={person.portrait}
          alt={`${person.name}, ${person.role} at Zentaro Technologies`}
          width={person.portraitWidth}
          height={person.portraitHeight}
          loading="lazy"
          decoding="async"
        />
      </div>

      <div className="ent-leader-body">
        <div className="ent-leader-top-text">
          <span className="ent-leader-role mono-text">{person.role}</span>
          <div className="ent-leader-name-block">
            <h3>
              <Link className="ent-leader-name-link" to={authorHref}>
                {person.name}
              </Link>
            </h3>
            <span className="ent-leader-divider" aria-hidden="true" />
          </div>
        </div>

        <p className="ent-leader-intro">{person.intro}</p>

        <div className="ent-leader-focus">
          <span className="mono-text">{focusLabel}</span>
          <small>{person.focus}</small>
        </div>

        {person.linkedin && (
          <div className="ent-leader-actions">
            <a
              className="ent-leader-linkedin"
              href={person.linkedin}
              target="_blank"
              rel="noreferrer"
              aria-label={`${person.name} ${linkedinAria}`}
            >
              <Linkedin size={16} aria-hidden="true" />
              <span className="ent-leader-linkedin-label">
                {' '}LinkedIn <ArrowUpRight size={13} aria-hidden="true" />
              </span>
            </a>
          </div>
        )}
      </div>
    </article>
  )
}

export default function HomePage({
  activeCapability,
  setActiveCapability,
  activeIndustry,
  setActiveIndustry,
}: HomePageProps) {
  const reducedMotion = Boolean(useReducedMotion())
  const location = useLocation()
  const navigate = useNavigate()
  const pageRef = useRef<HTMLDivElement>(null)
  const stickyTrackRef = useRef<HTMLDivElement>(null)

  const { locale, localizePath } = useI18n()
  const {
    ui,
    site,
    heroSlides,
    services,
    industries,
    principles,
    whyChooseZentaro,
    approachSteps,
    technologyGroups,
    leadership,
    fallbackInsights,
    faqs,
    stickyAnchors,
  } = useLocalizedData()

  const [heroIndex, setHeroIndex] = useState(0)
  const [heroPaused, setHeroPaused] = useState(() => reducedMotion)
  const [capabilityPaused, setCapabilityPaused] = useState(true)
  const [heroInView, setHeroInView] = useState(true)
  const [capInView, setCapInView] = useState(true)
  const [tabVisible, setTabVisible] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState !== 'hidden' : true,
  )
  const heroSectionRef = useRef<HTMLElement>(null)
  const capSectionRef = useRef<HTMLElement>(null)
  const [activeAnchor, setActiveAnchor] = useState('#about')
  const [openFaqs, setOpenFaqs] = useState<Set<number>>(() => new Set())

  const [cmsArticles, setCmsArticles] = useState<CmsArticle[]>([])
  const [articlesLoaded, setArticlesLoaded] = useState(false)
  const [cmsLeadership, setCmsLeadership] = useState<CmsAuthor[] | null>(null)

  const [selectedService, setSelectedService] = useState('')

  useSeoMeta({
    title: ui.seo.homeTitle,
    description: ui.seo.homeDescription,
    canonicalPath: '/',
    ogImage: '/images/zentaro-og-card.png',
    jsonLd: [
      buildOrganizationJsonLd({
        description: ui.seo.homeDescription,
        email: site.contactEmail,
        sameAs: leadership.map((p) => p.linkedin).filter((href): href is string => Boolean(href)),
        founders: leadership.map((p) => ({
          name: p.name,
          role: p.role,
          linkedin: p.linkedin,
          focus: p.focus,
        })),
      }),
      buildWebsiteJsonLd({
        description: ui.seo.homeDescription,
        inLanguage: locale,
      }),
      buildWebPageJsonLd({
        title: ui.seo.homeTitle,
        description: ui.seo.homeDescription,
        path: localizePath('/'),
        inLanguage: locale,
      }),
      buildFaqJsonLd(faqs),
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Zentaro Technologies Integrated Engineering Disciplines',
        itemListElement: services.map((s, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Service',
            name: s.title,
            description: s.line,
            url: resolveAbsoluteUrl(`/services/${s.id}`),
            provider: { '@id': `${resolveAbsoluteUrl('/').replace(/\/+$/, '')}/#organization` },
          },
        })),
      },
    ],
  })

  const whatsappUrl = (message: string) =>
    `https://wa.me/${site.whatsappNumber}?text=${encodeURIComponent(message)}`

  useEffect(() => {
    let active = true
    cmsApi
      .getPublicArticles({ limit: 4 })
      .then((res) => {
        if (active) {
          setCmsArticles(Array.isArray(res?.articles) ? res.articles : [])
          setArticlesLoaded(true)
        }
      })
      .catch(() => {
        if (active) setArticlesLoaded(true)
      })
    cmsApi
      .getPublicLeadership()
      .then((res) => {
        if (active && Array.isArray(res?.leadership) && res.leadership.length > 0) {
          setCmsLeadership(res.leadership)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  // Sync pause controls with OS reduced-motion setting & pause offscreen/hidden-tab intervals
  useEffect(() => {
    if (reducedMotion) {
      setHeroPaused(true)
      setCapabilityPaused(true)
    }
  }, [reducedMotion])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const onVisibility = () => setTabVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const heroEl = heroSectionRef.current
    const capEl = capSectionRef.current
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === heroEl) setHeroInView(entry.isIntersecting)
          if (entry.target === capEl) setCapInView(entry.isIntersecting)
        }
      },
      { threshold: 0.05 },
    )
    if (heroEl) observer.observe(heroEl)
    if (capEl) observer.observe(capEl)
    return () => observer.disconnect()
  }, [])

  // Hero slideshow timer (resets cleanly whenever heroIndex changes manually)
  useEffect(() => {
    if (heroPaused || reducedMotion || !heroInView || !tabVisible || heroSlides.length <= 1) return
    const timer = window.setTimeout(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length)
    }, 7200)
    return () => window.clearTimeout(timer)
  }, [heroPaused, reducedMotion, heroInView, tabVisible, heroIndex, heroSlides.length])

  // Capability slideshow timer (resets cleanly whenever activeCapability changes manually)
  useEffect(() => {
    if (capabilityPaused || reducedMotion || !capInView || !tabVisible || services.length <= 1) return
    const timer = window.setTimeout(() => {
      setActiveCapability((prev) => (prev + 1) % services.length)
    }, 6200)
    return () => window.clearTimeout(timer)
  }, [capabilityPaused, reducedMotion, capInView, tabVisible, activeCapability, setActiveCapability, services.length])

  // Restrained GSAP + IntersectionObserver scroll entrance choreography
  useEffect(() => setupScrollReveal(pageRef.current, reducedMotion), [reducedMotion, articlesLoaded])

  // Sticky sub-nav deterministic active section tracker (syncs with distinct in-page anchors)
  useEffect(() => {
    const spySections = [
      '#about',
      '#industries',
      '#capabilities',
      '#principles',
      '#why-zentaro',
      '#approach',
      '#technology',
      '#leadership',
      '#insights',
      '#faq',
    ]
    const stickySet = new Set(stickyAnchors.map((item) => item.href))
    const targets = spySections
      .map((href) => ({ href, el: document.querySelector<HTMLElement>(href) }))
      .filter((item): item is { href: string; el: HTMLElement } => Boolean(item.el))

    if (targets.length === 0) return

    let rafId = 0
    const updateActiveAnchor = () => {
      rafId = 0
      const headerHeight = document.querySelector<HTMLElement>('.ent-header')?.getBoundingClientRect().height ?? 64
      const subnavHeight = document.querySelector<HTMLElement>('.ent-sticky-subnav')?.getBoundingClientRect().height ?? 36
      const probeY = headerHeight + subnavHeight + 76

      let matchedHref = targets[0].href
      for (const item of targets) {
        if (item.el.getBoundingClientRect().top <= probeY) {
          matchedHref = item.href
        }
      }

      const nextAnchor = stickySet.has(matchedHref) ? matchedHref : ''
      setActiveAnchor((prev) => (prev === nextAnchor ? prev : nextAnchor))
    }

    const scheduleUpdate = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(updateActiveAnchor)
    }

    updateActiveAnchor()
    window.addEventListener('scroll', scheduleUpdate, { passive: true })
    window.addEventListener('resize', scheduleUpdate)
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
    }
  }, [stickyAnchors])

  // Keep active floating sub-nav item visible within its scrollable rail on compact viewports
  useEffect(() => {
    const track = stickyTrackRef.current
    if (!track) return
    const activeEl = track.querySelector<HTMLElement>('.ent-sticky-link.active')
    if (!activeEl) return
    const nextLeft = activeEl.offsetLeft - track.clientWidth / 2 + activeEl.offsetWidth / 2
    track.scrollTo({ left: Math.max(0, nextLeft), behavior: reducedMotion ? 'auto' : 'smooth' })
  }, [activeAnchor, reducedMotion])

  const toggleIndustry = (idx: number) => {
    setActiveIndustry((prev) => (prev === idx ? null : idx))
  }

  const preselectAndScrollToContact = (serviceIdOrTitle: string) => {
    const matchedCapability = services.find((s) => s.id === serviceIdOrTitle || s.title === serviceIdOrTitle)
    const resolvedTitle = matchedCapability?.title ?? ''
    setSelectedService(resolvedTitle)
    trackEvent('cta_click', {
      label: `preselect:${resolvedTitle || serviceIdOrTitle}`,
      category: 'enquiry',
      capabilitySlug: matchedCapability?.id,
      section: 'capabilities',
    })
    if (typeof window !== 'undefined' && window.innerWidth <= 767) {
      navigate(localizePath('/contact'), {
        state: { preselectedService: resolvedTitle || undefined },
      })
      return
    }
    scrollToSection('#contact', reducedMotion)
  }

  const explorePartnerAndScrollToContact = (categoryTitle: string) => {
    trackEvent('cta_click', {
      label: `partner:${categoryTitle}`,
      category: 'enquiry',
      section: 'who-zentaro-serves',
    })
    if (typeof window !== 'undefined' && window.innerWidth <= 767) {
      navigate(localizePath('/contact'))
      return
    }
    scrollToSection('#contact', reducedMotion)
  }

  useEffect(() => {
    const state = location.state as { preselectedService?: string } | null
    if (state?.preselectedService) {
      setSelectedService(state.preselectedService)
    }
  }, [location.state])

  useEffect(() => {
    if (!location.hash) return
    const timer = window.setTimeout(() => scrollToSection(location.hash, true), 60)
    return () => window.clearTimeout(timer)
  }, [location.hash])

  const currentHero = heroSlides[heroIndex]
  const currentService = services[activeCapability]

  return (
    <div className="ent-shell" id="top" ref={pageRef}>
      <a className="skip-link" href="#main">
        {ui.common.skipToMain}
      </a>

      <Navbar onSelectCapability={setActiveCapability} onSelectIndustry={setActiveIndustry} />

      <main id="main">
        {/* 1. MIDNIGHT INK HERO CAROUSEL */}
        <section ref={heroSectionRef} className="ent-hero" aria-label={ui.hero.sectionAria}>
          <NeuralCanvas paused={heroPaused} reducedMotion={reducedMotion} />

          <div className="ent-hero-inner">
            <div className="ent-hero-copy">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={currentHero.id}
                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                >
                  <motion.h1
                    className="ent-hero-title"
                    initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.38, ease: EASE_EDITORIAL }}
                  >
                    {currentHero.headlineTop}
                    <br />
                    <span>{currentHero.headlineBottom}</span>
                  </motion.h1>
                  <motion.p
                    className="ent-hero-summary"
                    initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.38, delay: 0.05, ease: EASE_EDITORIAL }}
                  >
                    {currentHero.summary}
                  </motion.p>
                  <motion.div
                    className="ent-hero-actions"
                    initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.38, delay: 0.09, ease: EASE_EDITORIAL }}
                  >
                    <a
                      className="ent-pill-primary hero-primary-cta"
                      href={currentHero.primaryHref}
                      onClick={(event) => {
                        trackEvent('cta_click', { label: `hero_primary:${currentHero.id}`, category: 'hero' })
                        if (currentHero.primaryHref.startsWith('#')) {
                          event.preventDefault()
                          scrollToSection(currentHero.primaryHref, reducedMotion)
                        }
                      }}
                    >
                      {currentHero.primaryLabel} <ArrowRight size={16} aria-hidden="true" />
                    </a>
                    {currentHero.secondaryHref.startsWith('#') ? (
                      <a
                        className="ent-pill-outline"
                        href={currentHero.secondaryHref}
                        onClick={(event) => {
                          event.preventDefault()
                          trackEvent('cta_click', { label: `hero_secondary:${currentHero.id}`, category: 'hero' })
                          scrollToSection(currentHero.secondaryHref, reducedMotion)
                        }}
                      >
                        {currentHero.secondaryLabel}
                      </a>
                    ) : (
                      <Link
                        className="ent-pill-outline"
                        to={currentHero.secondaryHref}
                        onClick={() =>
                          trackEvent('cta_click', { label: `hero_secondary:${currentHero.id}`, category: 'hero' })
                        }
                      >
                        {currentHero.secondaryLabel}
                      </Link>
                    )}
                  </motion.div>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="ent-hero-stage">
              <Suspense
                fallback={
                  <div className="ent-hero-fallback" aria-label={ui.brand.markAlt}>
                    <svg viewBox="0 0 770 505" width="180" height="118" aria-hidden="true">
                      <defs>
                        <linearGradient id="zentaro-suspense-grad" x1="8%" y1="92%" x2="94%" y2="28%">
                          <stop offset="0%" stopColor="#00A8FF" />
                          <stop offset="46%" stopColor="#005EF9" />
                          <stop offset="78%" stopColor="#42BFF8" />
                          <stop offset="100%" stopColor="#CBEFFF" />
                        </linearGradient>
                      </defs>
                      <polygon points="105,107 511,107 320,351 483,351 766,2 187,2" fill="#F8FAFF" />
                      <polygon
                        points="2,503 660,503 765,368 232,404 426,151 281,147"
                        fill="url(#zentaro-suspense-grad)"
                      />
                    </svg>
                  </div>
                }
              >
                <HeroScene
                  paused={heroPaused}
                  reducedMotion={reducedMotion}
                  onSelectCapability={setActiveCapability}
                />
              </Suspense>
            </div>
          </div>

          <div className="ent-hero-controls">
            <div className="ent-carousel-dots-group">
              <button
                type="button"
                className="ent-circle-control"
                onClick={() => setHeroPaused((prev) => !prev)}
                aria-pressed={heroPaused}
                title={heroPaused ? ui.hero.playAria : ui.hero.pauseAria}
                aria-label={heroPaused ? ui.hero.playAria : ui.hero.pauseAria}
              >
                {heroPaused ? <Play size={13} fill="currentColor" aria-hidden="true" /> : <Pause size={13} fill="currentColor" aria-hidden="true" />}
              </button>
              <div className="ent-dots" role="tablist" aria-label={ui.hero.slideSelectorAria}>
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={heroIndex === idx}
                    aria-label={`${ui.hero.slidePrefix} ${idx + 1}: ${slide.headlineTop}`}
                    className={heroIndex === idx ? 'ent-dot active' : 'ent-dot'}
                    onClick={() => setHeroIndex(idx)}
                  />
                ))}
              </div>
            </div>

            <div className="ent-carousel-arrows">
              <button
                type="button"
                className="ent-circle-control"
                onClick={() => setHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)}
                aria-label={ui.hero.prevAria}
              >
                <ArrowLeft size={14} />
              </button>
              <button
                type="button"
                className="ent-circle-control"
                onClick={() => setHeroIndex((prev) => (prev + 1) % heroSlides.length)}
                aria-label={ui.hero.nextAria}
              >
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>

        {/* 2â€“9. SCOPED SECTION NAVIGATOR REGION (OVERVIEW THROUGH FAQ) */}
        <div className="ent-subnav-region">
          <nav className="ent-sticky-subnav" aria-label={ui.subnav.ariaLabel}>
            <div className="ent-sticky-track" ref={stickyTrackRef}>
              {stickyAnchors.map((anchor) => {
                const isActive = activeAnchor === anchor.href
                return (
                  <a
                    key={anchor.href}
                    href={anchor.href}
                    aria-current={isActive ? 'location' : undefined}
                    className={isActive ? 'ent-sticky-link active' : 'ent-sticky-link'}
                    onClick={(event) => {
                      event.preventDefault()
                      trackEvent('nav_engagement', { label: anchor.href, category: 'subnav' })
                      scrollToSection(anchor.href, reducedMotion)
                    }}
                  >
                    <span className="ent-sticky-label">{anchor.label}</span>
                    {isActive && !reducedMotion && (
                      <motion.span
                        layoutId="sticky-nav-indicator"
                        className="ent-sticky-pill-bg"
                        transition={SPRING_PILL}
                      />
                    )}
                  </a>
                )
              })}
            </div>
          </nav>

          {/* 2. PORCELAIN CENTERED THESIS + WHO ZENTARO SERVES + CONCEPT HIGHLIGHTS */}
          <section className="ent-thesis-section surface-porcelain has-atmosphere" id="about">
            <SectionAtmosphere variant="porcelain-grid" />
            <div className="ent-container ent-thesis-center gsap-reveal-head">
              <h2>{site.supportingTagline}</h2>
              <p className="ent-thesis-lead">{site.valueProposition}</p>
              <p className="ent-thesis-body gsap-reveal-text">{site.extendedIntro}</p>
              <a
                className="ent-pill-primary"
                href="#capabilities"
                onClick={(event) => {
                  event.preventDefault()
                  scrollToSection('#capabilities', reducedMotion)
                }}
              >
                {ui.about.cta} <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>

            <PartnerEcosystemSection
              embedded
              onExplorePartner={(categoryTitle) => explorePartnerAndScrollToContact(categoryTitle)}
            />
          </section>

          {/* 4. MIDNIGHT INK & DEEP SLATE INDUSTRIES ACCORDION */}
          <section className="ent-section ent-chapter-industries surface-navy has-atmosphere" id="industries">
            <SectionAtmosphere variant="navy-grid" />
            <div className="ent-container ent-industries-split">
              <div className="ent-industries-left gsap-reveal-head">
                <h2>
                  <span className="text-cobalt-light">{ui.industriesSection.headingHighlight}</span>{' '}
                  {ui.industriesSection.headingRest}
                </h2>
                <p>{ui.industriesSection.summary}</p>
                <button
                  type="button"
                  className="ent-pill-primary"
                  onClick={() => preselectAndScrollToContact(currentService.title)}
                >
                  {ui.industriesSection.cta} <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>

              <div className="ent-industries-accordion gsap-reveal-group">
                {industries.map((item, idx) => {
                  const Icon = item.icon
                  const isOpen = activeIndustry === idx
                  const triggerId = `industry-trigger-${item.id}`
                  const panelId = `industry-panel-${item.id}`
                  return (
                    <div className={isOpen ? 'ent-ind-item active' : 'ent-ind-item'} key={item.id}>
                      <button
                        type="button"
                        id={triggerId}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        className="ent-ind-trigger"
                        onClick={() => toggleIndustry(idx)}
                      >
                        <span className="ent-ind-icon">
                          <Icon size={20} aria-hidden="true" />
                        </span>
                        <span className="ent-ind-title">{item.title}</span>
                        <ChevronDown
                          size={18}
                          className={isOpen ? 'ent-ind-chevron open' : 'ent-ind-chevron'}
                          aria-hidden="true"
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            id={panelId}
                            className="ent-ind-panel"
                            role="region"
                            aria-labelledby={triggerId}
                            initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
                            transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                          >
                            <p>{item.detail}</p>
                            <dl className="ent-ind-details">
                              <div>
                                <dt>{ui.industriesSection.challengeLabel}</dt>
                                <dd>{item.challenges}</dd>
                              </div>
                              <div>
                                <dt>{ui.industriesSection.applicationsLabel}</dt>
                                <dd>{item.applications.join(' Â· ')}</dd>
                              </div>
                              <div>
                                <dt>{ui.industriesSection.outcomeLabel}</dt>
                                <dd>{item.outcome}</dd>
                              </div>
                            </dl>
                            <div className="ent-ind-chips">
                              {item.relevantCapabilities.map((cap) => (
                                <Link key={cap.id} to={localizePath(`/services/${cap.id}`)}>
                                  {cap.label}
                                </Link>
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

          {/* 5. SOLVE THE RIGHT PROBLEM. BUILD WHAT FITS. (STACKED CARD SLIDER) */}
          <DisciplinesStackSection
            id="capabilities"
            activeIndex={activeCapability}
            onSelectIndex={setActiveCapability}
            onDiscussDiscipline={(disciplineTitle) => preselectAndScrollToContact(disciplineTitle)}
          />

          {/* 6. PORCELAIN PHILOSOPHY + VISION & MISSION + WHY CHOOSE US + OBJECTIVES */}
          <section className="ent-section ent-chapter-stage surface-porcelain has-atmosphere" id="principles">
            <SectionAtmosphere variant="porcelain-grid" />
            <div className="ent-container">
              <div className="ent-center-head gsap-reveal-head">
                <h2>{ui.principlesSection.heading}</h2>
                <p>{ui.principlesSection.subheading}</p>
              </div>

              <div className="ent-pillars-grid gsap-reveal-group">
                {principles.map((p) => (
                  <article className="ent-pillar-card" key={p.number}>
                    <PhilosophySymbol kind={p.symbol} />
                    <div className="ent-pillar-body">
                      <h3>
                        <span className="ent-pillar-num mono-text">{p.number}.</span>{' '}
                        <span>{p.title}</span>
                      </h3>
                      <p>{p.description}</p>
                    </div>
                    <div className="ent-pillar-meta">
                      <span className="ent-pillar-craft mono-text">{p.howItShapes}</span>
                    </div>
                  </article>
                ))}
              </div>

              <blockquote className="ent-philosophy-statement gsap-reveal-text">
                {(() => {
                  const raw = ui.principlesSection.quote.trim()
                  const splitAt = raw.indexOf('. ')
                  if (splitAt > 0 && splitAt < raw.length - 4) {
                    const lead = raw.slice(0, splitAt + 1)
                    const rest = raw.slice(splitAt + 2)
                    return (
                      <>
                        <p className="ent-philosophy-lead">{lead}</p>
                        <p className="ent-philosophy-sub">{rest}</p>
                      </>
                    )
                  }
                  return <p>{raw}</p>
                })()}
              </blockquote>

              <div className="ent-identity-banner gsap-reveal-group" id="vision-mission">
                <div className="ent-identity-lead">
                  <span className="ent-box-tag mono-text">{ui.principlesSection.standsForTag}</span>
                  <h3>
                    {ui.principlesSection.standsForTitle
                      .split(/(?<=\.)\s+/)
                      .map((part, idx) => (
                        <span key={idx} className="ent-stands-line">
                          {part}
                        </span>
                      ))}
                  </h3>
                </div>

                <div className="ent-identity-vm">
                  <div className="ent-vm-item">
                    <span className="ent-box-tag mono-text">{ui.principlesSection.visionTag}</span>
                    <h4>{ui.principlesSection.visionTitle}</h4>
                  </div>
                  <div className="ent-vm-item">
                    <span className="ent-box-tag mono-text">{ui.principlesSection.missionTag}</span>
                    <h4>{ui.principlesSection.missionTitle}</h4>
                  </div>
                </div>
              </div>

              <div className="ent-why-band gsap-reveal-group" id="why-zentaro">
                <div className="ent-why-header">
                  <div className="ent-why-heading">
                    <span className="ent-box-tag mono-text">{ui.principlesSection.whyTag}</span>
                    <h3>{ui.principlesSection.whyTitle}</h3>
                  </div>
                  <p className="ent-why-intro">{ui.principlesSection.whyIntro}</p>
                </div>

                <div className="ent-commitments-grid">
                  {whyChooseZentaro.map((item, idx) => (
                    <article className="ent-commitment-cell" key={item.title}>
                      <h4>
                        <span className="ent-commitment-index mono-text">0{idx + 1}</span> {item.title}
                      </h4>
                      <p>{item.desc}</p>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 7. SCROLL-DRIVEN ENGINEERING JOURNEY + TECHNOLOGY STACK */}
          <EngineeringJourneySection
            heading={ui.approachSection.heading}
            lead={ui.approachSection.lead}
            ctaLabel={ui.approachSection.cta}
            steps={approachSteps}
            onCtaClick={() => {
              trackEvent('cta_click', { label: 'approach_cta', category: 'approach', section: 'approach' })
              scrollToSection('#contact', reducedMotion)
            }}
          />

          <section className="ent-section ent-chapter-stage surface-navy has-atmosphere" id="technology">
            <SectionAtmosphere variant="navy-beam" />
            <div className="ent-container">
              <div className="ent-tech-header gsap-reveal-head">
                <h3>{ui.approachSection.techTitle}</h3>
                <p>{ui.approachSection.techDisclaimer}</p>
              </div>
              <div className="ent-tech-grid gsap-reveal-group">
                {technologyGroups.map((group, idx) => (
                  <article className="ent-tech-card" key={group.category}>
                    <div className="ent-tech-card-top">
                      <span className="ent-tech-num mono-text">0{idx + 1}</span>
                      {group.linkHref && (
                        <Link
                          className="ent-tech-card-link"
                          to={localizePath(group.linkHref)}
                          aria-label={`${ui.approachSection.techCardAriaPrefix ?? 'Explore full specification for'} ${group.category}`}
                          title={`${ui.approachSection.techCardAriaPrefix ?? 'Explore full specification for'} ${group.category}`}
                        >
                          <ArrowUpRight size={16} aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                    <h4>{group.category}</h4>
                    {group.summary && <p className="ent-tech-summary">{group.summary}</p>}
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

          {/* 8. COOL MIST FOUNDING LEADERSHIP */}
          <section className="ent-section surface-mist has-atmosphere" id="leadership">
            <SectionAtmosphere variant="mist-matrix" />
            <div className="ent-container">
              <div className="ent-center-head gsap-reveal-head">
                <h2>{ui.leadershipSection.heading}</h2>
                <p>{ui.leadershipSection.subheading}</p>
              </div>

              <div className="ent-leadership-grid gsap-reveal-group">
                {(cmsLeadership && cmsLeadership.length > 0
                  ? cmsLeadership.map((au) => {
                      const staticMatch = leadership.find(
                        (s) => s.name.toLowerCase() === au.name.trim().toLowerCase(),
                      )
                      return {
                        name: au.name,
                        slug: au.slug,
                        role: locale !== 'en' ? staticMatch?.role || au.designation || '' : au.designation || staticMatch?.role || '',
                        portrait: au.avatar_url || staticMatch?.portrait || '/images/zentaro-mark.webp',
                        portraitWidth: staticMatch?.portraitWidth ?? 600,
                        portraitHeight: staticMatch?.portraitHeight ?? 600,
                        intro: staticMatch?.intro || au.background || au.biography || '',
                        focus: staticMatch?.focus || au.expertise || au.background || '',
                        linkedin: au.linkedin_url || staticMatch?.linkedin || '',
                      }
                    })
                  : leadership.map((p) => ({
                      ...p,
                      slug: slugifyAuthorName(p.name),
                    }))
                ).map((person, index) => (
                  <LeadershipCard
                    key={person.name}
                    person={person}
                    index={index}
                    authorHref={localizePath(`/leadership/${person.slug}`)}
                    focusLabel={ui.leadershipSection.focusLabel}
                    linkedinAria={ui.leadershipSection.linkedinAria}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* 9. SOFT WHITE CHAPTER: INSIGHTS */}
          <section className="ent-section surface-pearl has-atmosphere" id="insights">
            <SectionAtmosphere variant="pearl-grid" />
            <div className="ent-container">
              <div className="ent-insights-section-head gsap-reveal-head">
                <div>
                  <h2>{ui.insightsHome.heading}</h2>
                  <p>{ui.insightsHome.subheading}</p>
                </div>
                <Link className="ent-pill-outline-dark" to={localizePath('/insights')}>
                  {ui.insightsHome.exploreAllCta} <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>

              {articlesLoaded && cmsArticles.length > 0 ? (
                <div className="ent-cms-home-grid gsap-reveal-group">
                  {cmsArticles.map((article) => {
                    const authorUrl = findAuthorProfileUrl(article.author_name)
                    return (
                      <article className="ent-cms-card" key={article.id}>
                        {article.featured_image_url && (
                          <Link
                            className="ent-cms-card-thumb"
                            to={localizePath(`/insights/${article.slug}`)}
                            aria-label={`${ui.common.readArticle}: ${article.title}`}
                          >
                            <img
                              src={article.featured_image_url}
                              alt={article.featured_image_alt || article.title}
                              style={{ objectPosition: article.featured_image_position || 'center center' }}
                              width="1280"
                              height="720"
                              loading="lazy"
                              decoding="async"
                            />
                          </Link>
                        )}
                        <div className="ent-cms-card-body">
                          <div className="ent-cms-card-top">
                            <span className="mono-badge">
                              {article.category_name || ui.insightsPage.defaultCategory}
                            </span>
                            <span className="ent-read-time mono-text">
                              <Clock size={12} aria-hidden="true" />
                              {article.reading_time_minutes} {ui.common.minRead}
                            </span>
                          </div>
                          <h3>
                            <Link to={localizePath(`/insights/${article.slug}`)} className="ent-cms-title-link">
                              {article.title}
                            </Link>
                          </h3>
                          <p className="ent-cms-excerpt">{article.excerpt}</p>
                          <div className="ent-cms-card-foot">
                            <div className="ent-author-chip">
                              <img
                                src={article.author_avatar || '/images/zentaro-mark.webp'}
                                alt={article.author_name}
                                width="28"
                                height="28"
                                loading="lazy"
                                decoding="async"
                              />
                              <div className="ent-author-meta">
                                {article.author?.slug ? (
                                  <Link to={`${localizePath('/insights')}?author=${encodeURIComponent(article.author.slug)}`}>
                                    {article.author_name}
                                  </Link>
                                ) : authorUrl ? (
                                  <a href={authorUrl} target="_blank" rel="noopener noreferrer">
                                    {article.author_name}
                                  </a>
                                ) : (
                                  <a href="#leadership">{article.author_name}</a>
                                )}
                                {article.author_role && <small>{article.author_role}</small>}
                              </div>
                            </div>
                            <Link className="ent-card-read-link" to={localizePath(`/insights/${article.slug}`)}>
                              {ui.insightsHome.readCta} <ArrowUpRight size={14} aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              ) : (
                <div className="ent-insights-grid gsap-reveal-group">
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

          {/* 10. MIST SLATE CHAPTER: CORPORATE FREQUENTLY ASKED QUESTIONS SECTION */}
          <section
            className="ent-section ent-faq-section surface-mist has-atmosphere"
            id="faq"
            aria-labelledby="faq-section-heading"
          >
            <SectionAtmosphere variant="mist-matrix" />
            <div className="ent-container ent-faq-layout">
              <div className="ent-faq-intro gsap-reveal-head">
                <div className="ent-faq-intro-copy">
                  <div className="ent-faq-rule" aria-hidden="true" />
                  <span className="mono-text ent-faq-kicker">{ui.contactSection.faqKicker}</span>
                  <h2 id="faq-section-heading">{ui.nav.mega.company.faq}</h2>
                </div>

                <div className="ent-faq-intro-actions">
                  <a
                    className="ent-pill-primary"
                    href="#contact"
                    onClick={(event) => {
                      event.preventDefault()
                      trackEvent('cta_click', { label: 'faq_to_contact', category: 'navigation' })
                      scrollToSection('#contact', reducedMotion)
                    }}
                  >
                    {ui.nav.letsTalk} <ArrowRight size={16} aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="ent-faq-frame gsap-reveal-group" aria-label={ui.contactSection.faqKicker}>
                {(() => {
                  const mid = Math.ceil(faqs.length / 2)
                  const leftFaqs = faqs.slice(0, mid)
                  const rightFaqs = faqs.slice(mid)
                  const renderFaqItem = (faq: (typeof faqs)[number], idx: number) => {
                    const isFaqOpen = openFaqs.has(idx)
                    const faqTriggerId = `faq-trigger-${idx}`
                    const faqPanelId = `faq-panel-${idx}`
                    return (
                      <div key={faq.question} className={isFaqOpen ? 'ent-faq-card open' : 'ent-faq-card'}>
                        <button
                          type="button"
                          id={faqTriggerId}
                          className="ent-faq-trigger"
                          aria-expanded={isFaqOpen}
                          aria-controls={faqPanelId}
                          onClick={() => {
                            setOpenFaqs((prev) => {
                              const next = new Set(prev)
                              if (next.has(idx)) next.delete(idx)
                              else next.add(idx)
                              return next
                            })
                            trackEvent('nav_engagement', { label: `faq_${idx + 1}`, category: 'faq' })
                          }}
                        >
                          <span className="mono-text ent-faq-num">{String(idx + 1).padStart(2, '0')}</span>
                          <span className="ent-faq-q">{faq.question}</span>
                          <span
                            className={isFaqOpen ? 'ent-faq-chevron-badge open' : 'ent-faq-chevron-badge'}
                            aria-hidden="true"
                          >
                            <ChevronDown size={15} className={isFaqOpen ? 'ent-faq-chevron open' : 'ent-faq-chevron'} />
                          </span>
                        </button>
                        <AnimatePresence initial={false}>
                          {isFaqOpen && (
                            <motion.div
                              id={faqPanelId}
                              className="ent-faq-panel"
                              role="region"
                              aria-labelledby={faqTriggerId}
                              initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
                              transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                            >
                              <div className="ent-faq-panel-inner">
                                <p>{faq.answer}</p>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )
                  }
                  return (
                    <div className="ent-faq-columns">
                      <div className="ent-faq-col">
                        {leftFaqs.map((faq, i) => renderFaqItem(faq, i))}
                      </div>
                      <div className="ent-faq-col">
                        {rightFaqs.map((faq, i) => renderFaqItem(faq, mid + i))}
                      </div>
                    </div>
                  )
                })()}
              </div>
            </div>
          </section>

          {/* 11. SOFT WHITE CHAPTER: PROJECT ENQUIRY & ENGAGEMENT */}
          <section className="ent-section surface-pearl has-atmosphere" id="contact">
            <SectionAtmosphere variant="pearl-grid" />
            <div className="ent-container ent-contact-grid">
              <div className="ent-contact-copy">
                <div className="gsap-reveal-head">
                  <h2>{ui.contactSection.heading}</h2>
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

                <div className="ent-contact-mobile-cta">
                  <Link
                    className="ent-pill-primary"
                    to={localizePath('/contact')}
                    state={{ preselectedService: selectedService || undefined }}
                    onClick={() =>
                      trackEvent('cta_click', { label: 'mobile_open_enquiry_page', category: 'contact' })
                    }
                  >
                    {ui.nav.letsTalk} <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="ent-contact-desktop-form">
                <ProjectEnquiryForm
                  selectedService={selectedService}
                  onSelectService={setSelectedService}
                  defaultSourceContext="home_contact"
                />
              </div>
            </div>
          </section>
          </div>
      </main>

      <Footer onSelectCapability={setActiveCapability} />
    </div>
  )
}
