import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Fingerprint,
  Globe2,
  Handshake,
  Landmark,
  Layers,
  Linkedin,
  Mail,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import NeuralCanvas from '../components/three/NeuralCanvas'
import { PhilosophySymbol, SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { findAuthorProfileUrl } from '../config/site'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { cmsApi, type CmsArticle, type CmsAuthor } from '../lib/api'
import { recordReplayFormStage, trackEvent } from '../lib/analytics'
import { EASE_EDITORIAL, EASE_UI, scrollToSection, setupScrollReveal, SPRING_PILL } from '../lib/motion'
import { buildFaqJsonLd, buildOrganizationJsonLd, buildWebPageJsonLd, buildWebsiteJsonLd, slugifyAuthorName, useSeoMeta } from '../lib/seo'

const HeroScene = lazy(() => import('../components/three/HeroScene'))

interface HomePageProps {
  activeCapability: number
  setActiveCapability: React.Dispatch<React.SetStateAction<number>>
  activeIndustry: number | null
  setActiveIndustry: React.Dispatch<React.SetStateAction<number | null>>
}

const SERVE_ICONS: Record<string, typeof Rocket> = {
  'startups-entrepreneurs': Rocket,
  smes: Building2,
  'growing-businesses': TrendingUp,
  'established-organisations': Landmark,
  'enterprise-teams': Layers,
  'digital-transformation': RefreshCw,
  'external-partners': Handshake,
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
function buildZentaroCardPath(w: number, h: number, compact: boolean): string {
  const safeW = Math.max(w, 260)
  const safeH = Math.max(h, 240)
  const r = compact ? 14 : 18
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
  const [cardSize, setCardSize] = useState<{ w: number; h: number; compact: boolean }>({
    w: 384,
    h: 360,
    compact: false,
  })

  useEffect(() => {
    const el = cardRef.current
    if (!el) return

    const update = () => {
      const rect = el.getBoundingClientRect()
      const w = Math.round(rect.width)
      const h = Math.round(rect.height)
      if (w > 0 && h > 0) {
        const compact = typeof window !== 'undefined' && window.innerWidth <= 430
        setCardSize((prev) =>
          prev.w === w && prev.h === h && prev.compact === compact ? prev : { w, h, compact },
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
        className="ent-leader-svg-card"
        viewBox={`0 0 ${cardSize.w} ${cardSize.h}`}
        preserveAspectRatio="none"
      >
        <path
          className="ent-leader-svg-path"
          d={buildZentaroCardPath(cardSize.w, cardSize.h, cardSize.compact)}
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
              <Linkedin size={14} aria-hidden="true" /> LinkedIn{' '}
              <ArrowUpRight size={13} aria-hidden="true" />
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
    companyObjectives,
    whoWeServeCards,
    engagementTypes,
    conceptHighlights,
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
  const [formState, setFormState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [formMessage, setFormMessage] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'name' | 'email' | 'company' | 'service' | 'description', string>>>({})
  const [descLength, setDescLength] = useState(0)
  const formLoadedAtRef = useRef<number>(Date.now())
  const lastSubmittedRef = useRef<string>('')
  const formStartedRef = useRef<boolean>(false)
  const formSubmittedRef = useRef<boolean>(false)
  const selectedServiceRef = useRef<string>('')

  selectedServiceRef.current = selectedService

  useEffect(() => {
    const emitAbandon = () => {
      if (formStartedRef.current && !formSubmittedRef.current) {
        formStartedRef.current = false
        trackEvent('form_abandon', {
          label: 'project_enquiry',
          category: 'enquiry',
          section: 'contact',
          metadata: { selectedService: selectedServiceRef.current || 'none' },
        })
        recordReplayFormStage('#contact', 'abandoned')
      }
    }
    window.addEventListener('pagehide', emitAbandon)
    return () => {
      window.removeEventListener('pagehide', emitAbandon)
      emitAbandon()
    }
  }, [])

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

  function validateEnquiryPayload(payload: {
    name: string
    email: string
    company: string
    service: string
    description: string
  }) {
    const v = ui.contactSection.validation
    const errs: Partial<Record<'name' | 'email' | 'company' | 'service' | 'description', string>> = {}
    if (payload.name.length < 2 || payload.name.length > 120) {
      errs.name = v.nameMin
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email) || payload.email.length > 160) {
      errs.email = v.emailInvalid
    }
    if (payload.company.length < 2 || payload.company.length > 160) {
      errs.company = v.companyMin
    }
    if (!payload.service) {
      errs.service = v.serviceRequired
    }
    if (payload.description.length < 15 || payload.description.length > 4000) {
      errs.description = v.descriptionMin
    }
    return errs
  }

  async function submitInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (formState === 'submitting') return
    if (!site.contactEndpoint) {
      setFormState('error')
      setFormMessage(ui.contactSection.validation.submitErrorFallback)
      return
    }
    const form = event.currentTarget
    const data = new FormData(form)
    const payload = {
      name: String(data.get('name') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      company: String(data.get('company') ?? '').trim(),
      companyWebsite: String(data.get('companyWebsite') ?? '').trim(),
      industry: String(data.get('industry') ?? '').trim(),
      service: String(data.get('service') ?? '').trim(),
      budget: String(data.get('budget') ?? '').trim(),
      timeline: String(data.get('timeline') ?? '').trim(),
      preferredContact: String(data.get('preferredContact') ?? '').trim(),
      contactNumber: String(data.get('contactNumber') ?? '').trim(),
      description: String(data.get('description') ?? '').trim(),
      hp_company_ref: String(data.get('hp_company_ref') ?? '').trim(),
      sourcePage: location.pathname,
      sourceContext:
        (location.state as { sourceContext?: string } | null)?.sourceContext ||
        (selectedService ? `capability:${selectedService}` : 'home_contact'),
      submittedAfterMs: Math.max(0, Date.now() - formLoadedAtRef.current),
    }

    const clientErrors = validateEnquiryPayload(payload)
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      setFormState('error')
      setFormMessage(ui.contactSection.validation.fixFields)
      trackEvent('form_validation_error', {
        label: Object.keys(clientErrors).join(','),
        category: 'enquiry',
        section: 'contact',
        metadata: { fields: Object.keys(clientErrors).join(','), source: 'client' },
      })
      recordReplayFormStage('#contact', 'validation_error')
      return
    }

    const submissionFingerprint = `${payload.email.toLowerCase()}::${payload.service}::${payload.description}`
    if (lastSubmittedRef.current === submissionFingerprint) {
      setFormState('error')
      setFormMessage(ui.contactSection.validation.duplicateError)
      return
    }

    setFieldErrors({})
    setFormState('submitting')
    setFormMessage('')
    try {
      const response = await fetch(site.contactEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (body.fieldErrors && typeof body.fieldErrors === 'object') {
          setFieldErrors(body.fieldErrors)
        }
        trackEvent('form_validation_error', {
          label:
            body.fieldErrors && typeof body.fieldErrors === 'object'
              ? Object.keys(body.fieldErrors).join(',')
              : 'server_error',
          category: 'enquiry',
          section: 'contact',
          metadata: { status: response.status, source: 'server' },
        })
        throw new Error(body.error || ui.contactSection.validation.submitErrorFallback)
      }
      lastSubmittedRef.current = submissionFingerprint
      formSubmittedRef.current = true
      const matchedCapability = services.find((s) => s.title === payload.service)
      setFormState('success')
      setFormMessage(
        typeof body.message === 'string' && body.message.trim()
          ? body.message
          : ui.contactSection.validation.submitSuccessFallback,
      )
      trackEvent('enquiry_submit', {
        label: payload.service,
        category: 'enquiry',
        capabilitySlug: matchedCapability?.id,
        section: 'contact',
      })
      recordReplayFormStage('#contact', 'submitted')
      form.reset()
      setSelectedService('')
      setDescLength(0)
      formLoadedAtRef.current = Date.now()
    } catch (err) {
      setFormState('error')
      setFormMessage(err instanceof Error ? err.message : ui.contactSection.validation.submitErrorFallback)
    }
  }

  const preselectAndScrollToContact = (serviceTitle: string) => {
    setSelectedService(serviceTitle)
    setFieldErrors((prev) => ({ ...prev, service: undefined }))
    const matchedCapability = services.find((s) => s.title === serviceTitle)
    trackEvent('cta_click', {
      label: `preselect:${serviceTitle}`,
      category: 'enquiry',
      capabilitySlug: matchedCapability?.id,
      section: 'capabilities',
    })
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

        {/* 2–9. SCOPED SECTION NAVIGATOR REGION (OVERVIEW THROUGH FAQ) */}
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

            <div className="ent-container ent-serves-band" id="who-zentaro-serves" aria-labelledby="who-serves-heading">
              <div className="ent-serves-head gsap-reveal-head">
                <span className="mono-text ent-audience-label">{ui.about.whoWeServeLabel}</span>
                <h2 id="who-serves-heading">{ui.about.whoWeServeTitle}</h2>
                <p>{ui.about.whoWeServeSub}</p>
              </div>
              <div className="ent-serves-grid gsap-reveal-group">
                {whoWeServeCards.map((segment, idx) => {
                  const Icon = SERVE_ICONS[segment.id] ?? Building2
                  return (
                    <article className="ent-serve-card" key={segment.id}>
                      <div className="ent-serve-card-top">
                        <span className="ent-serve-icon" aria-hidden="true">
                          <Icon size={18} />
                        </span>
                        <span className="mono-text ent-serve-num">{String(idx + 1).padStart(2, '0')}</span>
                      </div>
                      <h3>{segment.title}</h3>
                      <p>{segment.desc}</p>
                    </article>
                  )
                })}
              </div>
            </div>

            <div className="ent-container ent-highlights-wrap">
              <div className="ent-highlights-head gsap-reveal-head">
                <h2 className="ent-subsection-title">{ui.about.highlightsTitle}</h2>
                <p className="ent-subsection-sub">{ui.about.highlightsSub}</p>
              </div>
              <div className="ent-highlights-strip gsap-reveal-group">
                {conceptHighlights.map((item) => (
                  <Link className="ent-highlight-row" to={item.href} key={item.id}>
                    <div className="ent-highlight-thumb">
                      <img
                        src={item.image}
                        alt={item.imageAlt}
                        width="168"
                        height="112"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <div className="ent-highlight-copy">
                      <span className="mono-text">{item.tag}</span>
                      <strong>{item.title}</strong>
                      <p>{item.summary}</p>
                      <span className="ent-highlight-cta">
                        {item.ctaLabel} <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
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
                <p className="ent-footnote">{ui.industriesSection.imageCaption}</p>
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
                                <dd>{item.applications.join(' · ')}</dd>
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

          {/* 5. COOL MIST SPLIT CAPABILITIES EXPLORER */}
          <section ref={capSectionRef} className="ent-section ent-chapter-stage surface-mist has-atmosphere" id="capabilities">
            <SectionAtmosphere variant="cobalt-horizon" />
            <div className="ent-container">
              <div className="ent-center-head gsap-reveal-head">
                <h2>{ui.capabilitiesSection.heading}</h2>
                <p>{ui.capabilitiesSection.subheading}</p>
              </div>

              <div className="ent-cap-tabs" role="tablist" aria-label={ui.capabilitiesSection.tablistAria}>
                {services.map((service, idx) => {
                  const isSelected = activeCapability === idx
                  return (
                    <button
                      key={service.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      className={isSelected ? 'ent-cap-tab active' : 'ent-cap-tab'}
                      onClick={() => {
                        setCapabilityPaused(true)
                        setActiveCapability(idx)
                        trackEvent('service_explore', {
                          label: service.id,
                          category: 'capabilities_tab',
                          capabilitySlug: service.id,
                          section: 'capabilities',
                        })
                      }}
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

              <motion.div
                key={currentService.id}
                className="ent-split-showcase"
                role="tabpanel"
                aria-label={currentService.title}
                initial={reducedMotion ? false : { opacity: 0.88, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: EASE_UI }}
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
                      <strong>{ui.capabilitiesSection.outcomePrefix}</strong> {currentService.value}
                    </p>

                    <div className="ent-split-actions">
                      <button
                        type="button"
                        className="ent-pill-primary"
                        onClick={() => preselectAndScrollToContact(currentService.title)}
                      >
                        {ui.capabilitiesSection.discussCta} <ArrowRight size={16} aria-hidden="true" />
                      </button>
                      <Link className="ent-pill-outline-dark" to={localizePath(`/services/${currentService.id}`)}>
                        {ui.capabilitiesSection.specCta}
                      </Link>
                    </div>
                  </div>

                  <div className="ent-split-right ent-split-right-media">
                    <div className="ent-cap-image-frame gsap-reveal-media">
                      <img
                        src={currentService.image}
                        srcSet={currentService.imageSrcSet}
                        sizes="(max-width: 767px) 92vw, (max-width: 1100px) 88vw, 660px"
                        alt={currentService.imageAlt}
                        style={{ objectPosition: currentService.imagePosition ?? 'center center' }}
                        width="1200"
                        height="896"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <div className="ent-cap-caption">
                      <span>{currentService.imageCaption}</span>
                      <Link className="ent-cap-arch-link" to={localizePath(`/services/${currentService.id}`)}>
                        {ui.capabilitiesSection.archLink} <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
              </motion.div>

              <div className="ent-carousel-bar">
                <div className="ent-carousel-dots-group">
                  <button
                    type="button"
                    className="ent-circle-control ent-circle-obsidian"
                    onClick={() => setCapabilityPaused((prev) => !prev)}
                    aria-pressed={capabilityPaused}
                    title={
                      capabilityPaused ? ui.capabilitiesSection.autoPlayAria : ui.capabilitiesSection.autoPauseAria
                    }
                    aria-label={
                      capabilityPaused ? ui.capabilitiesSection.autoPlayAria : ui.capabilitiesSection.autoPauseAria
                    }
                  >
                    {capabilityPaused ? (
                      <Play size={14} fill="currentColor" aria-hidden="true" />
                    ) : (
                      <Pause size={14} fill="currentColor" aria-hidden="true" />
                    )}
                  </button>
                  <div className="ent-dots ent-dots-dark">
                    {services.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-label={s.title}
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
                    aria-label={ui.capabilitiesSection.prevAria}
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <button
                    type="button"
                    className="ent-circle-control ent-circle-obsidian"
                    onClick={() => setActiveCapability((prev) => (prev + 1) % services.length)}
                    aria-label={ui.capabilitiesSection.nextAria}
                  >
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </section>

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
                <p>{ui.principlesSection.quote}</p>
              </blockquote>

              <div className="ent-identity-banner gsap-reveal-group" id="vision-mission">
                <div className="ent-identity-lead">
                  <span className="ent-box-tag mono-text">{ui.principlesSection.standsForTag}</span>
                  <h3>{ui.principlesSection.standsForTitle}</h3>
                </div>

                <div className="ent-identity-vm">
                  <div className="ent-vm-item">
                    <span className="ent-box-tag mono-text">{ui.principlesSection.visionTag}</span>
                    <h4>{ui.principlesSection.visionTitle}</h4>
                    <p>{ui.principlesSection.visionBody}</p>
                  </div>
                  <div className="ent-vm-item">
                    <span className="ent-box-tag mono-text">{ui.principlesSection.missionTag}</span>
                    <h4>{ui.principlesSection.missionTitle}</h4>
                    <p>{ui.principlesSection.missionBody}</p>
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
                      <span className="ent-commitment-index mono-text">0{idx + 1}</span>
                      <h4>{item.title}</h4>
                      <p>{item.desc}</p>
                    </article>
                  ))}
                </div>
              </div>

              <div className="ent-diff-objectives-split gsap-reveal-group">
                <article className="ent-diff-column">
                  <span className="ent-box-tag mono-text">{ui.principlesSection.diffTag}</span>
                  <h3>{ui.principlesSection.diffTitle}</h3>
                  <ul className="ent-diff-list gsap-reveal-list">
                    {ui.principlesSection.diffPoints.map((point) => (
                      <li key={point}>
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>

                <article className="ent-objectives-column">
                  <span className="ent-box-tag mono-text">{ui.principlesSection.objectivesTag}</span>
                  <h3>{ui.principlesSection.objectivesTitle}</h3>
                  <ol className="ent-objectives-list gsap-reveal-list">
                    {companyObjectives.map((goal) => (
                      <li key={goal}>{goal}</li>
                    ))}
                  </ol>
                </article>
              </div>
            </div>
          </section>

          {/* 7. DEEP MIDNIGHT NAVY APPROACH SPOTLIGHT + PHOTOGRAPHY + TECH MATRIX */}
          <section className="ent-section ent-chapter-stage surface-navy has-atmosphere" id="approach">
            <SectionAtmosphere variant="navy-beam" />
            <div className="ent-container ent-spotlight-grid">
              <div className="ent-spotlight-copy">
                <h2 className="gsap-reveal-head">{ui.approachSection.heading}</h2>
                <p className="ent-spotlight-lead gsap-reveal-text">{ui.approachSection.lead}</p>

                <div className="ent-process-steps gsap-reveal-group">
                  {approachSteps.map((step) => (
                    <div className="ent-process-row" key={step.n}>
                      <span className="ent-step-num mono-text">{step.n}</span>
                      <strong>{step.title}</strong>
                      <p>{step.desc}</p>
                    </div>
                  ))}
                </div>

                <div className="ent-commitments gsap-reveal-group">
                  <div>
                    <ShieldCheck size={18} aria-hidden="true" />
                    <span>{ui.approachSection.commitments[0]}</span>
                  </div>
                  <div>
                    <Fingerprint size={18} aria-hidden="true" />
                    <span>{ui.approachSection.commitments[1]}</span>
                  </div>
                  <div>
                    <Globe2 size={18} aria-hidden="true" />
                    <span>{ui.approachSection.commitments[2]}</span>
                  </div>
                </div>

                <a
                  className="ent-pill-primary"
                  href="#contact"
                  onClick={(event) => {
                    event.preventDefault()
                    scrollToSection('#contact', reducedMotion)
                  }}
                >
                  {ui.approachSection.cta} <ArrowRight size={16} aria-hidden="true" />
                </a>
              </div>

              <div className="ent-approach-media">
                <figure className="ent-approach-photo-frame">
                  <div className="ent-approach-img-wrap gsap-reveal-media">
                    <img
                      src="/images/approach-engineering.webp"
                      srcSet="/images/approach-engineering-640w.webp 640w, /images/approach-engineering.webp 1200w"
                      sizes="(max-width: 767px) 92vw, (max-width: 1100px) 88vw, 660px"
                      alt={ui.approachSection.photoAlt}
                      width="1200"
                      height="896"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <figcaption
                    className="ent-approach-caption mono-text"
                    aria-label={ui.approachSection.photoCaption}
                  >
                    {ui.approachSection.photoCaption.split(' · ').map((stage, idx, arr) => (
                      <span key={stage} className="ent-approach-stage">
                        <span>{stage}</span>
                        {idx < arr.length - 1 && (
                          <span className="ent-approach-sep" aria-hidden="true">
                            ·
                          </span>
                        )}
                      </span>
                    ))}
                  </figcaption>
                </figure>
              </div>
            </div>

            <div className="ent-container ent-tech-wrap" id="technology">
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
                <div className="ent-faq-rule" aria-hidden="true" />
                <span className="mono-text ent-faq-kicker">{ui.contactSection.faqKicker}</span>
                <h2 id="faq-section-heading">{ui.nav.mega.company.faq}</h2>
                <p>{ui.contactSection.faqSubtitle || ui.contactSection.intro}</p>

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
                <div className="ent-faq-accordion">
                  {faqs.map((faq, idx) => {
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
                  })}
                </div>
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

                <div className="ent-engagement-strip" aria-label={ui.contactSection.engagementLabel}>
                  <span className="mono-text ent-faq-kicker">{ui.contactSection.engagementLabel}</span>
                  <div className="ent-engagement-chips">
                    {engagementTypes.map((type) => (
                      <span key={type} className="ent-engagement-chip">
                        {type}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <form
                className="ent-contact-form"
                data-clarity-mask="true"
                onFocusCapture={() => {
                  if (!formStartedRef.current && formState !== 'success') {
                    formStartedRef.current = true
                    formSubmittedRef.current = false
                    trackEvent('form_start', {
                      label: 'project_enquiry',
                      category: 'enquiry',
                      section: 'contact',
                    })
                    recordReplayFormStage('#contact', 'started')
                  }
                }}
                onSubmit={submitInquiry}
                noValidate
              >
                  <div className="ent-form-header">
                    <h3>{ui.contactSection.formTitle}</h3>
                    <p>{ui.contactSection.formSubtitle}</p>
                  </div>

                  {/* Honeypot anti-spam field */}
                  <div className="ent-honeypot" aria-hidden="true">
                    <label htmlFor="enquiry-hp-ref">Reference</label>
                    <input id="enquiry-hp-ref" name="hp_company_ref" type="text" tabIndex={-1} autoComplete="off" />
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="enquiry-name">
                      {ui.contactSection.labels.name}
                      <input
                        id="enquiry-name"
                        name="name"
                        autoComplete="name"
                        placeholder={ui.contactSection.placeholders.name}
                        required
                        minLength={2}
                        maxLength={120}
                        aria-invalid={Boolean(fieldErrors.name)}
                        aria-describedby={fieldErrors.name ? 'enquiry-name-error' : undefined}
                        onChange={() => fieldErrors.name && setFieldErrors((p) => ({ ...p, name: undefined }))}
                      />
                      {fieldErrors.name && (
                        <span id="enquiry-name-error" className="ent-field-error">
                          {fieldErrors.name}
                        </span>
                      )}
                    </label>
                    <label htmlFor="enquiry-email">
                      {ui.contactSection.labels.email}
                      <input
                        id="enquiry-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder={ui.contactSection.placeholders.email}
                        required
                        maxLength={160}
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={[
                          'enquiry-email-helper',
                          fieldErrors.email ? 'enquiry-email-error' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onChange={() => fieldErrors.email && setFieldErrors((p) => ({ ...p, email: undefined }))}
                      />
                      <span id="enquiry-email-helper" className="ent-field-helper">
                        {ui.contactSection.helpers?.email ??
                          'Used solely to respond to your enquiry. Never subscribed to marketing lists.'}
                      </span>
                      {fieldErrors.email && (
                        <span id="enquiry-email-error" className="ent-field-error">
                          {fieldErrors.email}
                        </span>
                      )}
                    </label>
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="enquiry-company">
                      {ui.contactSection.labels.company}
                      <input
                        id="enquiry-company"
                        name="company"
                        autoComplete="organization"
                        placeholder={ui.contactSection.placeholders.company}
                        required
                        minLength={2}
                        maxLength={160}
                        aria-invalid={Boolean(fieldErrors.company)}
                        aria-describedby={fieldErrors.company ? 'enquiry-company-error' : undefined}
                        onChange={() => fieldErrors.company && setFieldErrors((p) => ({ ...p, company: undefined }))}
                      />
                      {fieldErrors.company && (
                        <span id="enquiry-company-error" className="ent-field-error">
                          {fieldErrors.company}
                        </span>
                      )}
                    </label>
                    <label htmlFor="enquiry-website">
                      <span>
                        {ui.contactSection.labels.website}{' '}
                        <span className="ent-optional">{ui.common.optional}</span>
                      </span>
                      <input
                        id="enquiry-website"
                        name="companyWebsite"
                        type="url"
                        autoComplete="url"
                        placeholder={ui.contactSection.placeholders.website}
                        maxLength={240}
                      />
                    </label>
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="enquiry-industry">
                      <span>
                        {ui.contactSection.labels.industry}{' '}
                        <span className="ent-optional">{ui.common.optional}</span>
                      </span>
                      <select id="enquiry-industry" name="industry" defaultValue="">
                        <option value="">{ui.contactSection.selects.industryDefault}</option>
                        {industries.map((ind) => (
                          <option key={ind.id} value={ind.title}>
                            {ind.title}
                          </option>
                        ))}
                        <option value="Other">{ui.contactSection.selects.otherIndustry}</option>
                      </select>
                    </label>
                    <label htmlFor="enquiry-service">
                      {ui.contactSection.labels.service}
                      <select
                        id="enquiry-service"
                        name="service"
                        required
                        value={selectedService}
                        aria-invalid={Boolean(fieldErrors.service)}
                        aria-describedby={fieldErrors.service ? 'enquiry-service-error' : undefined}
                        onChange={(event) => {
                          setSelectedService(event.currentTarget.value)
                          if (fieldErrors.service) setFieldErrors((p) => ({ ...p, service: undefined }))
                        }}
                      >
                        <option value="" disabled>
                          {ui.contactSection.selects.serviceDefault}
                        </option>
                        {services.map((service) => (
                          <option key={service.n} value={service.title}>
                            {service.title}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.service && (
                        <span id="enquiry-service-error" className="ent-field-error">
                          {fieldErrors.service}
                        </span>
                      )}
                    </label>
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="enquiry-budget">
                      <span>
                        {ui.contactSection.labels.budget}{' '}
                        <span className="ent-optional">{ui.common.optional}</span>
                      </span>
                      <select id="enquiry-budget" name="budget" defaultValue="">
                        <option value="">{ui.contactSection.selects.notDecided}</option>
                        <option value="Below LKR 350,000">{ui.contactSection.selects.budgetBelow350}</option>
                        <option value="LKR 350,000–1,650,000">{ui.contactSection.selects.budget350to1650}</option>
                        <option value="LKR 1,650,001–5,000,000">{ui.contactSection.selects.budget1650to5000}</option>
                        <option value="Above LKR 5,000,000">{ui.contactSection.selects.budgetAbove5000}</option>
                        <option value="Prefer to discuss">{ui.contactSection.selects.preferDiscuss}</option>
                      </select>
                    </label>
                    <label htmlFor="enquiry-timeline">
                      <span>
                        {ui.contactSection.labels.timeline}{' '}
                        <span className="ent-optional">{ui.common.optional}</span>
                      </span>
                      <select id="enquiry-timeline" name="timeline" defaultValue="">
                        <option value="">{ui.contactSection.selects.notDecided}</option>
                        <option value="Immediately">{ui.contactSection.selects.timelineImmediate}</option>
                        <option value="Within 1 month">{ui.contactSection.selects.timeline1Month}</option>
                        <option value="1–3 months">{ui.contactSection.selects.timeline1to3Months}</option>
                        <option value="3–6 months">{ui.contactSection.selects.timeline3to6Months}</option>
                        <option value="Exploring / planning">{ui.contactSection.selects.timelineExploring}</option>
                      </select>
                    </label>
                  </div>

                  <div className="ent-form-row">
                    <label htmlFor="enquiry-preferred-contact">
                      <span>
                        {ui.contactSection.labels.preferredContact}{' '}
                        <span className="ent-optional">{ui.common.optional}</span>
                      </span>
                      <select id="enquiry-preferred-contact" name="preferredContact" defaultValue="">
                        <option value="">{ui.contactSection.selects.contactEmailDefault}</option>
                        <option value="Email">{ui.contactSection.selects.contactEmail}</option>
                        <option value="Discovery video call">{ui.contactSection.selects.contactCall}</option>
                        <option value="Either email or call">{ui.contactSection.selects.contactEither}</option>
                      </select>
                    </label>
                    <label htmlFor="enquiry-contact-number">
                      <span>
                        {ui.contactSection.labels.contactNumber ?? 'Contact number'}{' '}
                        <span className="ent-optional">{ui.common.optional}</span>
                      </span>
                      <input
                        id="enquiry-contact-number"
                        name="contactNumber"
                        type="tel"
                        autoComplete="tel"
                        maxLength={40}
                        aria-describedby="enquiry-contact-number-helper"
                        placeholder={
                          ui.contactSection.placeholders.contactNumber ?? '+94 ... or international number'
                        }
                      />
                      <span id="enquiry-contact-number-helper" className="ent-field-helper">
                        {ui.contactSection.helpers?.contactNumber ??
                          'Provided only if you prefer a phone or WhatsApp follow-up.'}
                      </span>
                    </label>
                  </div>

                  <label htmlFor="enquiry-description">
                    <span className="ent-label-split">
                      <span>{ui.contactSection.labels.description}</span>
                      <span className="ent-char-count mono-text">{descLength}/4000</span>
                    </span>
                    <textarea
                      id="enquiry-description"
                      name="description"
                      placeholder={ui.contactSection.placeholders.description}
                      required
                      minLength={15}
                      maxLength={4000}
                      rows={4}
                      aria-invalid={Boolean(fieldErrors.description)}
                      aria-describedby={[
                        'enquiry-description-helper',
                        fieldErrors.description ? 'enquiry-description-error' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onChange={(e) => {
                        setDescLength(e.currentTarget.value.length)
                        if (fieldErrors.description) setFieldErrors((p) => ({ ...p, description: undefined }))
                      }}
                    />
                    <span id="enquiry-description-helper" className="ent-field-helper">
                      {ui.contactSection.helpers?.description ??
                        'Include context, goals, or constraints. Do not enter passwords or sensitive credentials.'}
                    </span>
                    {fieldErrors.description && (
                      <span id="enquiry-description-error" className="ent-field-error">
                        {fieldErrors.description}
                      </span>
                    )}
                  </label>

                  <button
                    className="ent-pill-primary ent-form-submit"
                    type="submit"
                    disabled={formState === 'submitting'}
                    aria-busy={formState === 'submitting'}
                  >
                    {formState === 'submitting' ? ui.contactSection.submitBusy : ui.contactSection.submitIdle}{' '}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>

                  {formMessage && (
                    <p
                      className={formState === 'error' ? 'ent-form-feedback error' : 'ent-form-feedback'}
                      role={formState === 'error' ? 'alert' : 'status'}
                      aria-live="polite"
                    >
                      {formMessage}
                    </p>
                  )}

                  <small className="ent-form-privacy">
                    {ui.contactSection.privacyNotePre}
                    <Link to={localizePath('/privacy-policy')}>{ui.contactSection.privacyLink}</Link>.{' '}
                    {ui.contactSection.privacyNotePost}
                  </small>
                </form>
              </div>
            </section>
          </div>
      </main>

      <Footer onSelectCapability={setActiveCapability} />
    </div>
  )
}
