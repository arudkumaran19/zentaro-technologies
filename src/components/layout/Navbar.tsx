import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, ChevronDown, Globe, Menu, Search, X } from 'lucide-react'
import { getAuthorBasePath } from '../../config/site'
import { extractLocaleFromPath } from '../../i18n/config'
import { useI18n } from '../../i18n/I18nContext'
import { useLocalizedData } from '../../i18n/useLocalizedData'
import { EASE_EDITORIAL, EASE_UI, scrollToSection, scrollToTop, SPRING_PILL } from '../../lib/motion'
import { trackEvent } from '../../lib/analytics'
import { cmsApi, type CmsArticle, type CmsAuthor } from '../../lib/api'

interface SearchCatalogEntry {
  title: string
  group: string
  detail: string
  href: string
  serviceIndex?: number
  industryIndex?: number
  searchText?: string
  priorityBoost?: number
}

let cachedNavArticles: CmsArticle[] = []
let cachedNavAuthors: CmsAuthor[] = []
let cachedNavFetchedAt = 0

type MenuKey = 'capabilities' | 'industries' | 'company' | 'language' | null

interface NavbarProps {
  onSelectCapability?: (index: number) => void
  onSelectIndustry?: (index: number) => void
}

export default function Navbar({ onSelectCapability, onSelectIndustry }: NavbarProps) {
  const reducedMotion = Boolean(useReducedMotion())
  const { locale, localeMeta, supportedLocales, setLocale, localizePath } = useI18n()
  const { ui, services, industries, searchCatalog } = useLocalizedData()

  const [openMenu, setOpenMenu] = useState<MenuKey>(null)
  const [hoveredNav, setHoveredNav] = useState<'capabilities' | 'industries' | 'company' | 'insights' | 'academy' | 'impact' | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [liveArticles, setLiveArticles] = useState<CmsArticle[]>(cachedNavArticles)
  const [liveAuthors, setLiveAuthors] = useState<CmsAuthor[]>(cachedNavAuthors)
  const headerRef = useRef<HTMLElement>(null)
  const activeTriggerRef = useRef<HTMLButtonElement | null>(null)
  const lastTrackedQueryRef = useRef<string>('')
  const navigate = useNavigate()
  const location = useLocation()

  const { basePath } = extractLocaleFromPath(location.pathname)
  const isHomeRoute = basePath === '/'

  useEffect(() => {
    const now = Date.now()
    if (cachedNavArticles.length > 0 && now - cachedNavFetchedAt < 60_000) return
    let active = true
    Promise.all([
      cmsApi.getPublicArticles({ limit: 50 }).catch(() => null),
      cmsApi.getPublicAuthors().catch(() => null),
    ]).then(([artRes, auRes]) => {
      if (!active) return
      if (artRes?.articles) {
        cachedNavArticles = artRes.articles
        setLiveArticles(artRes.articles)
      }
      if (auRes?.authors) {
        cachedNavAuthors = auRes.authors
        setLiveAuthors(auRes.authors)
      }
      cachedNavFetchedAt = Date.now()
    })
    return () => {
      active = false
    }
  }, [])

  const unifiedCatalog = useMemo<SearchCatalogEntry[]>(() => {
    const articleEntries: SearchCatalogEntry[] = liveArticles.map((article) => {
      const tagNames = article.tags?.map((t) => `${t.name} ${t.slug}`).join(' ') ?? ''
      const categoryLabel = article.category_name || ui.nav.searchGroups.editorial
      return {
        title: article.title,
        group: `${ui.nav.insights} · ${categoryLabel}`,
        detail: `By ${article.author_name}${article.author_role ? ` (${article.author_role})` : ''} · ${article.reading_time_minutes} ${ui.common.minRead}`,
        href: `/insights/${article.slug}`,
        priorityBoost: 25,
        searchText: [
          article.title,
          article.excerpt,
          article.seo_title,
          article.seo_description,
          article.focus_keyword ?? '',
          article.secondary_keywords ?? '',
          tagNames,
          article.category_name ?? '',
          article.category_slug ?? '',
          article.author_name,
          article.author_role,
          article.author?.designation ?? '',
          article.author?.expertise ?? '',
          'zentaro technologies insights article blog guide',
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase(),
      }
    })

    const authorEntries: SearchCatalogEntry[] = liveAuthors.map((au) => ({
      title: au.name,
      group: au.is_leadership ? 'Leadership' : 'Author',
      detail: `${au.designation || 'Contributor'}${au.expertise ? ` · ${au.expertise}` : ''}`,
      href: getAuthorBasePath(au.slug, au.is_leadership),
      priorityBoost: 20,
      searchText: [
        au.name,
        au.slug,
        au.designation,
        au.expertise,
        au.biography,
        au.background,
        'zentaro technologies author leadership contributor',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    }))

    const staticEntries: SearchCatalogEntry[] = [
      ...searchCatalog.map((item) => ({
        ...item,
        priorityBoost: 10,
        searchText: `${item.title} ${item.group} ${item.detail} zentaro technologies`.toLowerCase(),
      })),
      {
        title: ui.nav.mega.company.academy ?? 'Zentaro Academy (Coming Soon)',
        group: 'Education',
        detail: 'Planned technology & AI education programmes, delivery models, and launch updates.',
        href: '/academy',
        priorityBoost: 18,
        searchText:
          'zentaro academy coming soon courses learning ai machine learning software engineering cybersecurity cloud design launch updates',
      },
      {
        title: 'Zentaro Impact (Coming Soon)',
        group: 'Social Impact',
        detail: 'Planned initiatives in digital education, youth empowerment, technology for good, and community welfare.',
        href: '/impact',
        priorityBoost: 18,
        searchText:
          'zentaro impact coming soon social responsibility digital education youth empowerment technology for good community welfare',
      },
    ]

    return [...articleEntries, ...authorEntries, ...staticEntries]
  }, [liveArticles, liveAuthors, searchCatalog, ui.common.minRead, ui.nav.insights, ui.nav.searchGroups.editorial])

  const searchResults = useMemo(() => {
    const raw = searchQuery.trim().toLowerCase()
    if (!raw) {
      const topArticles = unifiedCatalog.filter((c) => c.href.startsWith('/insights/')).slice(0, 3)
      const topCapabilities = unifiedCatalog.filter((c) => c.href === '#capabilities').slice(0, 3)
      return [...topArticles, ...topCapabilities]
    }

    const tokens = raw
      .replace(/[^\p{L}\p{N}\s/+-]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean)
    if (tokens.length === 0) return unifiedCatalog.slice(0, 6)

    const scored: Array<{ entry: SearchCatalogEntry; score: number }> = []
    for (const entry of unifiedCatalog) {
      const hay = entry.searchText ?? `${entry.title} ${entry.group} ${entry.detail}`.toLowerCase()
      if (!tokens.every((t) => hay.includes(t))) continue

      const titleLow = entry.title.toLowerCase()
      const detailLow = entry.detail.toLowerCase()
      let score = entry.priorityBoost ?? 0
      if (titleLow.includes(raw)) score += 100
      for (const tok of tokens) {
        if (titleLow.includes(tok)) score += 35
        if (detailLow.includes(tok)) score += 20
      }
      scored.push({ entry, score })
    }

    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((s) => s.entry)
  }, [unifiedCatalog, searchQuery])

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null)
        setSearchFocused(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const hadOpen = openMenu !== null
        setOpenMenu(null)
        setSearchFocused(false)
        setMobileOpen(false)
        if (hadOpen) {
          activeTriggerRef.current?.focus()
        }
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openMenu])

  // Close menus on route changes
  useEffect(() => {
    setOpenMenu(null)
    setSearchFocused(false)
    setMobileOpen(false)
  }, [location.pathname])

  // Track debounced navbar search queries without PII/noise
  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (trimmed.length < 3 || trimmed === lastTrackedQueryRef.current) return
    const timer = window.setTimeout(() => {
      lastTrackedQueryRef.current = trimmed
      trackEvent('search_query', {
        label: trimmed.slice(0, 80),
        searchQuery: trimmed.slice(0, 120),
        locale,
        category: 'navbar_search',
        metadata: { resultCount: searchResults.length },
      })
    }, 650)
    return () => window.clearTimeout(timer)
  }, [locale, searchQuery, searchResults.length])

  const toggleMenu = (key: Exclude<MenuKey, null>, triggerEl?: HTMLButtonElement | null) => {
    setSearchFocused(false)
    setMobileOpen(false)
    if (triggerEl) activeTriggerRef.current = triggerEl
    setOpenMenu((prev) => {
      const next = prev === key ? null : key
      if (next) {
        trackEvent('nav_engagement', { label: next, category: 'navbar_menu' })
      }
      return next
    })
  }

  const jumpTo = (href: string, options?: { capabilityIndex?: number; industryIndex?: number }) => {
    if (typeof options?.capabilityIndex === 'number') onSelectCapability?.(options.capabilityIndex)
    if (typeof options?.industryIndex === 'number') onSelectIndustry?.(options.industryIndex)
    setOpenMenu(null)
    setSearchFocused(false)
    setMobileOpen(false)

    if (href.startsWith('/')) {
      navigate(localizePath(href))
      return
    }

    if (!isHomeRoute) {
      navigate(`${localizePath('/')}${href}`)
      return
    }

    scrollToSection(href, reducedMotion)
  }

  const panelMotion = reducedMotion
    ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 } }
    : {
        initial: {
          opacity: 0,
          y: -10,
          scaleY: 0.96,
          clipPath: 'inset(0% 0% 100% 0% round 0px 0px 18px 18px)',
        },
        animate: {
          opacity: 1,
          y: 0,
          scaleY: 1,
          clipPath: 'inset(0% 0% 0% 0% round 0px 0px 18px 18px)',
          transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const },
        },
        exit: {
          opacity: 0,
          y: -8,
          scaleY: 0.97,
          clipPath: 'inset(0% 0% 100% 0% round 0px 0px 18px 18px)',
          transition: { duration: 0.18, ease: [0.4, 0, 1, 1] as const },
        },
      }

  return (
    <header className="ent-header" ref={headerRef}>
      <div className="ent-topbar">
        <div className="ent-topbar-left">
          <Link
            className="ent-brand"
            to={localizePath('/')}
            aria-label={ui.brand.ariaHome}
            onClick={() => {
              setOpenMenu(null)
              if (isHomeRoute) scrollToTop(reducedMotion)
            }}
          >
            <img
              src="/images/zentaro-mark.webp"
              alt={ui.brand.markAlt}
              width="44"
              height="30"
              loading="eager"
              decoding="async"
            />
            <span className="ent-brand-wordmark">
              <strong>ZENTARO</strong>
              <small>{ui.brand.subname}</small>
            </span>
          </Link>

          <div className="ent-search-wrap">
            <label className="ent-search-pill" aria-label={ui.nav.searchAria}>
              <Search size={15} className="ent-search-icon" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => {
                  setSearchFocused(true)
                  setOpenMenu(null)
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setSearchFocused(true)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const q = searchQuery.trim()
                    if (q) {
                      e.preventDefault()
                      setSearchFocused(false)
                      setMobileOpen(false)
                      navigate(`${localizePath('/insights')}?search=${encodeURIComponent(q)}`)
                    }
                  }
                }}
                placeholder={ui.nav.searchPlaceholder}
                aria-expanded={searchFocused}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ent-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label={ui.nav.searchClearAria}
                >
                  <X size={13} />
                </button>
              )}
            </label>

            <AnimatePresence>
              {searchFocused && (
                <motion.div
                  className="ent-search-dropdown"
                  data-lenis-prevent="true"
                  role="region"
                  aria-label={ui.nav.searchMatching}
                  initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: 4 }}
                  transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                >
                  <div className="ent-search-meta">
                    <span>{searchQuery ? ui.nav.searchMatching : ui.nav.searchQuickJump}</span>
                    <small>{ui.nav.searchEscHint}</small>
                  </div>
                  {searchResults.length > 0 ? (
                    <>
                      <ul className="ent-search-list">
                        {searchResults.map((item) => (
                          <li key={`${item.group}-${item.title}-${item.href}`}>
                            <button
                              type="button"
                              onClick={() => {
                                trackEvent('nav_engagement', {
                                  label: item.title,
                                  category: 'navbar_search_select',
                                  metadata: { group: item.group },
                                })
                                jumpTo(item.href, {
                                  capabilityIndex: item.serviceIndex,
                                  industryIndex: item.industryIndex,
                                })
                              }}
                            >
                              <span className="ent-search-badge">{item.group}</span>
                              <strong>{item.title}</strong>
                              <small>{item.detail}</small>
                            </button>
                          </li>
                        ))}
                      </ul>
                      {searchQuery.trim().length >= 2 && (
                        <button
                          type="button"
                          className="ent-search-footer-action"
                          onClick={() => {
                            const q = searchQuery.trim()
                            setSearchFocused(false)
                            setMobileOpen(false)
                            navigate(`${localizePath('/insights')}?search=${encodeURIComponent(q)}`)
                          }}
                        >
                          <span>Search all Insights for &ldquo;{searchQuery.trim()}&rdquo;</span>
                          <ArrowRight size={13} aria-hidden="true" />
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="ent-search-empty">{ui.nav.searchEmpty}</p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <nav
          className="ent-nav"
          aria-label={ui.nav.primaryAria}
          onMouseLeave={() => setHoveredNav(null)}
        >
          {(() => {
            const activeNavKey =
              hoveredNav ??
              (openMenu === 'capabilities' || openMenu === 'industries' || openMenu === 'company'
                ? openMenu
                : basePath.startsWith('/insights')
                  ? 'insights'
                  : basePath.startsWith('/academy')
                    ? 'academy'
                    : basePath.startsWith('/impact')
                      ? 'impact'
                      : null)
            return (
              <>
                <button
                  type="button"
                  className={openMenu === 'capabilities' ? 'ent-nav-trigger active' : 'ent-nav-trigger'}
                  aria-expanded={openMenu === 'capabilities'}
                  aria-controls="ent-megamenu-panel"
                  data-tooltip="Explore core engineering and AI capabilities"
                  data-tooltip-placement="bottom"
                  onMouseEnter={() => setHoveredNav('capabilities')}
                  onFocus={() => setHoveredNav('capabilities')}
                  onClick={(e) => toggleMenu('capabilities', e.currentTarget)}
                >
                  {activeNavKey === 'capabilities' && !reducedMotion && (
                    <motion.span
                      layoutId="navbar-top-pill"
                      className="ent-nav-sliding-pill"
                      transition={SPRING_PILL}
                      aria-hidden="true"
                    />
                  )}
                  <span className="ent-nav-label">
                    {ui.nav.capabilities} <ChevronDown size={14} className="ent-chevron" aria-hidden="true" />
                  </span>
                </button>
                <button
                  type="button"
                  className={openMenu === 'industries' ? 'ent-nav-trigger active' : 'ent-nav-trigger'}
                  aria-expanded={openMenu === 'industries'}
                  aria-controls="ent-megamenu-panel"
                  data-tooltip="Browse industries and sector solutions"
                  data-tooltip-placement="bottom"
                  onMouseEnter={() => setHoveredNav('industries')}
                  onFocus={() => setHoveredNav('industries')}
                  onClick={(e) => toggleMenu('industries', e.currentTarget)}
                >
                  {activeNavKey === 'industries' && !reducedMotion && (
                    <motion.span
                      layoutId="navbar-top-pill"
                      className="ent-nav-sliding-pill"
                      transition={SPRING_PILL}
                      aria-hidden="true"
                    />
                  )}
                  <span className="ent-nav-label">
                    {ui.nav.industries} <ChevronDown size={14} className="ent-chevron" aria-hidden="true" />
                  </span>
                </button>
                <button
                  type="button"
                  className={openMenu === 'company' ? 'ent-nav-trigger active' : 'ent-nav-trigger'}
                  aria-expanded={openMenu === 'company'}
                  aria-controls="ent-megamenu-panel"
                  data-tooltip="About Zentaro, leadership, careers, and approach"
                  data-tooltip-placement="bottom"
                  onMouseEnter={() => setHoveredNav('company')}
                  onFocus={() => setHoveredNav('company')}
                  onClick={(e) => toggleMenu('company', e.currentTarget)}
                >
                  {activeNavKey === 'company' && !reducedMotion && (
                    <motion.span
                      layoutId="navbar-top-pill"
                      className="ent-nav-sliding-pill"
                      transition={SPRING_PILL}
                      aria-hidden="true"
                    />
                  )}
                  <span className="ent-nav-label">
                    {ui.nav.company} <ChevronDown size={14} className="ent-chevron" aria-hidden="true" />
                  </span>
                </button>
                <Link
                  className={basePath.startsWith('/insights') ? 'ent-nav-link active' : 'ent-nav-link'}
                  to={localizePath('/insights')}
                  data-tooltip="Read technical articles and engineering insights"
                  data-tooltip-placement="bottom"
                  onMouseEnter={() => setHoveredNav('insights')}
                  onFocus={() => setHoveredNav('insights')}
                  onClick={() => setOpenMenu(null)}
                >
                  {activeNavKey === 'insights' && !reducedMotion && (
                    <motion.span
                      layoutId="navbar-top-pill"
                      className="ent-nav-sliding-pill"
                      transition={SPRING_PILL}
                      aria-hidden="true"
                    />
                  )}
                  <span className="ent-nav-label">{ui.nav.insights}</span>
                </Link>
                <Link
                  className={basePath.startsWith('/academy') ? 'ent-nav-link active' : 'ent-nav-link'}
                  to={localizePath('/academy')}
                  data-tooltip="Explore Zentaro Academy (Coming Soon)"
                  data-tooltip-placement="bottom"
                  onMouseEnter={() => setHoveredNav('academy')}
                  onFocus={() => setHoveredNav('academy')}
                  onClick={() => setOpenMenu(null)}
                >
                  {activeNavKey === 'academy' && !reducedMotion && (
                    <motion.span
                      layoutId="navbar-top-pill"
                      className="ent-nav-sliding-pill"
                      transition={SPRING_PILL}
                      aria-hidden="true"
                    />
                  )}
                  <span className="ent-nav-label">{ui.nav.academy ?? 'Academy'}</span>
                </Link>
                <Link
                  className={basePath.startsWith('/impact') ? 'ent-nav-link active' : 'ent-nav-link'}
                  to={localizePath('/impact')}
                  data-tooltip="Explore Zentaro Impact (Coming Soon)"
                  data-tooltip-placement="bottom"
                  onMouseEnter={() => setHoveredNav('impact')}
                  onFocus={() => setHoveredNav('impact')}
                  onClick={() => setOpenMenu(null)}
                >
                  {activeNavKey === 'impact' && !reducedMotion && (
                    <motion.span
                      layoutId="navbar-top-pill"
                      className="ent-nav-sliding-pill"
                      transition={SPRING_PILL}
                      aria-hidden="true"
                    />
                  )}
                  <span className="ent-nav-label">Impact</span>
                </Link>
              </>
            )
          })()}
        </nav>

        <div className="ent-topbar-right">
          <button
            type="button"
            className={openMenu === 'language' ? 'ent-lang-trigger active' : 'ent-lang-trigger'}
            aria-expanded={openMenu === 'language'}
            aria-controls="ent-megamenu-panel"
            aria-label={`${ui.nav.languageAria}: ${localeMeta.nativeName} (${localeMeta.shortCode})`}
            data-tooltip-placement="bottom"
            onClick={(e) => toggleMenu('language', e.currentTarget)}
          >
            <Globe size={14} className="ent-lang-globe" aria-hidden="true" />
            <span className="ent-lang-code">{localeMeta.shortCode}</span>
            <ChevronDown size={13} className="ent-chevron" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="ent-cta-pill"
            data-tooltip="Start a project enquiry or consultation"
            data-tooltip-placement="bottom"
            onClick={() => jumpTo('#contact')}
          >
            {ui.nav.letsTalk}
          </button>

          <button
            type="button"
            className="ent-mobile-toggle"
            aria-label={mobileOpen ? ui.nav.closeMenuAria : ui.nav.openMenuAria}
            aria-expanded={mobileOpen}
            onClick={() => {
              setOpenMenu(null)
              setMobileOpen((prev) => !prev)
            }}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {openMenu && (
          <motion.div
            id="ent-megamenu-panel"
            className={openMenu === 'language' ? 'ent-megamenu is-language' : 'ent-megamenu'}
            role="region"
            aria-label={openMenu === 'language' ? ui.nav.languagePanel.ariaLabel : `${openMenu} menu`}
            style={{ transformOrigin: 'top center' }}
            {...panelMotion}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={openMenu}
                className="ent-megamenu-inner"
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              >
              {openMenu === 'capabilities' && (
                <>
                  <div className="ent-mega-columns-area">
                    <div className="ent-mega-col">
                      <div className="ent-mega-heading">{ui.nav.mega.capabilities.col1Heading}</div>
                      <ul>
                        {services.slice(0, 4).map((s, idx) => (
                          <li key={s.id}>
                            <button type="button" onClick={() => jumpTo('#capabilities', { capabilityIndex: idx })}>
                              <span className="ent-mega-item-title">{s.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="ent-mega-col">
                      <div className="ent-mega-heading">{ui.nav.mega.capabilities.col2Heading}</div>
                      <ul>
                        {services.slice(4).map((s, idx) => (
                          <li key={s.id}>
                            <button type="button" onClick={() => jumpTo('#capabilities', { capabilityIndex: idx + 4 })}>
                              <span className="ent-mega-item-title">{s.title}</span>
                            </button>
                          </li>
                        ))}
                        <li>
                          <button type="button" onClick={() => jumpTo('#technology')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.capabilities.techLink}</span>
                          </button>
                        </li>
                      </ul>
                    </div>
                    <div className="ent-mega-footer-bar">
                      <button
                        type="button"
                        className="ent-mega-footer-link"
                        onClick={() => jumpTo('#capabilities')}
                      >
                        <span>{ui.nav.mega.capabilities.allLink}</span>
                        <ArrowRight size={14} className="ent-mega-footer-arrow" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="ent-mega-divider" aria-hidden="true" />
                  <div className="ent-mega-card">
                    <div className="ent-mega-card-visual">
                      <span>{ui.nav.mega.capabilities.cardTag}</span>
                      <strong>{ui.nav.mega.capabilities.cardTitle}</strong>
                    </div>
                    <div className="ent-mega-card-body">
                      <p>{ui.nav.mega.capabilities.cardLabel}</p>
                      <button type="button" onClick={() => jumpTo('#capabilities')}>
                        {ui.nav.mega.capabilities.cardCta} <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {openMenu === 'industries' && (
                <>
                  <div className="ent-mega-columns-area">
                    <div className="ent-mega-col">
                      <div className="ent-mega-heading">{ui.nav.mega.industries.col1Heading}</div>
                      <ul>
                        {industries.slice(0, 4).map((ind, idx) => (
                          <li key={ind.id}>
                            <button type="button" onClick={() => jumpTo('#industries', { industryIndex: idx })}>
                              <span className="ent-mega-item-title">{ind.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="ent-mega-col">
                      <div className="ent-mega-heading">{ui.nav.mega.industries.col2Heading}</div>
                      <ul>
                        {industries.slice(4).map((ind, idx) => (
                          <li key={ind.id}>
                            <button type="button" onClick={() => jumpTo('#industries', { industryIndex: idx + 4 })}>
                              <span className="ent-mega-item-title">{ind.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="ent-mega-footer-bar">
                      <button
                        type="button"
                        className="ent-mega-footer-link"
                        onClick={() => jumpTo('#industries')}
                      >
                        <span>{ui.nav.mega.industries.allLink}</span>
                        <ArrowRight size={14} className="ent-mega-footer-arrow" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="ent-mega-divider" aria-hidden="true" />
                  <div className="ent-mega-card">
                    <div className="ent-mega-card-visual">
                      <span>{ui.nav.mega.industries.cardTag}</span>
                      <strong>{ui.nav.mega.industries.cardTitle}</strong>
                    </div>
                    <div className="ent-mega-card-body">
                      <p>{ui.nav.mega.industries.cardLabel}</p>
                      <button type="button" onClick={() => jumpTo('#industries')}>
                        {ui.nav.mega.industries.cardCta} <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {openMenu === 'company' && (
                <>
                  <div className="ent-mega-columns-area">
                    <div className="ent-mega-col">
                      <div className="ent-mega-heading">{ui.nav.mega.company.col1Heading}</div>
                      <ul>
                        <li>
                          <button type="button" onClick={() => jumpTo('#about')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.about}</span>
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => jumpTo('#principles')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.philosophy}</span>
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => jumpTo('#why-zentaro')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.whyZentaro}</span>
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => jumpTo('#leadership')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.leadership}</span>
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => jumpTo('/careers')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.careers}</span>
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => jumpTo('/academy')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.academy ?? 'Zentaro Academy (Coming Soon)'}</span>
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => jumpTo('/impact')}>
                            <span className="ent-mega-item-title">Zentaro Impact (Coming Soon)</span>
                          </button>
                        </li>
                      </ul>
                    </div>
                    <div className="ent-mega-col">
                      <div className="ent-mega-heading">{ui.nav.mega.company.col2Heading}</div>
                      <ul>
                        <li>
                          <button type="button" onClick={() => jumpTo('#approach')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.approach}</span>
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => jumpTo('#technology')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.expertise}</span>
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => jumpTo('#faq')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.faq}</span>
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => jumpTo('/insights')}>
                            <span className="ent-mega-item-title">{ui.nav.mega.company.insights}</span>
                          </button>
                        </li>
                      </ul>
                    </div>
                    <div className="ent-mega-footer-bar">
                      <button type="button" className="ent-mega-footer-link" onClick={() => jumpTo('#contact')}>
                        <span>{ui.nav.mega.company.footerCta}</span>
                        <ArrowRight size={14} className="ent-mega-footer-arrow" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="ent-mega-divider" aria-hidden="true" />
                  <div className="ent-mega-card">
                    <div className="ent-mega-card-visual">
                      <span>{ui.nav.mega.company.cardTag}</span>
                      <strong>{ui.nav.mega.company.cardTitle}</strong>
                    </div>
                    <div className="ent-mega-card-body">
                      <p>{ui.nav.mega.company.cardLabel}</p>
                      <button type="button" onClick={() => jumpTo('#leadership')}>
                        {ui.nav.mega.company.cardCta} <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {openMenu === 'language' && (
                <div className="ent-lang-panel-shell">
                  <div className="ent-lang-panel-head">
                    <span className="ent-lang-kicker mono-text">{ui.nav.languagePanel.kicker}</span>
                    <div className="ent-lang-head-row">
                      <strong>{ui.nav.languagePanel.heading}</strong>
                      <p>{ui.nav.languagePanel.subheading}</p>
                    </div>
                  </div>
                  <div className="ent-lang-grid" role="group" aria-label={ui.nav.languagePanel.ariaLabel}>
                    {supportedLocales.map((item) => {
                      const isSelected = item.code === locale
                      return (
                        <button
                          key={item.code}
                          type="button"
                          className={isSelected ? 'ent-lang-option selected' : 'ent-lang-option'}
                          aria-pressed={isSelected}
                          aria-current={isSelected ? 'true' : undefined}
                          onClick={() => {
                            if (item.code !== locale) {
                              trackEvent('language_change', {
                                label: item.code,
                                locale: item.code,
                                category: 'locale',
                                metadata: { from: locale, to: item.code },
                              })
                            }
                            setLocale(item.code)
                            setOpenMenu(null)
                          }}
                        >
                          <div className="ent-lang-option-copy">
                            <span className="ent-lang-short mono-text">{item.shortCode}</span>
                            <strong className="ent-lang-native">{item.nativeName}</strong>
                            <small className="ent-lang-en">{item.englishName}</small>
                          </div>
                          {isSelected && (
                            <span className="ent-lang-check" aria-label={ui.nav.languagePanel.currentBadge}>
                              <Check size={16} strokeWidth={2.4} aria-hidden="true" />
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="ent-mobile-drawer"
            role="dialog"
            aria-label={ui.nav.mobileAria}
            initial={reducedMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_UI }}
          >
          <div className="ent-mobile-lang-block">
            <span className="mono-text ent-mobile-lang-kicker">{ui.nav.languagePanel.kicker}</span>
            <div className="ent-mobile-lang-grid">
              {supportedLocales.map((item) => {
                const isSelected = item.code === locale
                return (
                  <button
                    key={item.code}
                    type="button"
                    className={isSelected ? 'ent-mobile-lang-btn selected' : 'ent-mobile-lang-btn'}
                    aria-pressed={isSelected}
                    onClick={() => {
                      if (item.code !== locale) {
                        trackEvent('language_change', {
                          label: item.code,
                          locale: item.code,
                          category: 'locale_mobile',
                          metadata: { from: locale, to: item.code },
                        })
                      }
                      setLocale(item.code)
                      setMobileOpen(false)
                    }}
                  >
                    <span className="mono-text">{item.shortCode}</span>
                    <strong>{item.nativeName}</strong>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="ent-mobile-links">
            <button type="button" onClick={() => jumpTo('#about')}>{ui.nav.mega.company.about}</button>
            <button type="button" onClick={() => jumpTo('#industries')}>{ui.nav.industries}</button>
            <button type="button" onClick={() => jumpTo('#capabilities')}>{ui.nav.capabilities}</button>
            <button type="button" onClick={() => jumpTo('#principles')}>{ui.subnav.items.philosophy}</button>
            <button type="button" onClick={() => jumpTo('#approach')}>{ui.subnav.items.approach}</button>
            <button type="button" onClick={() => jumpTo('#leadership')}>{ui.subnav.items.leadership}</button>
            <button type="button" onClick={() => jumpTo('#faq')}>{ui.subnav.items.faq}</button>
            <Link to={localizePath('/insights')} onClick={() => setMobileOpen(false)}>{ui.nav.insights}</Link>
            <Link to={localizePath('/careers')} onClick={() => setMobileOpen(false)}>{ui.nav.mega.company.careers}</Link>
            <Link to={localizePath('/academy')} onClick={() => setMobileOpen(false)}>{ui.nav.mega.company.academy ?? 'Zentaro Academy (Coming Soon)'}</Link>
            <Link to={localizePath('/impact')} onClick={() => setMobileOpen(false)}>Zentaro Impact (Coming Soon)</Link>
          </div>
          <button type="button" className="ent-cta-pill ent-mobile-cta" onClick={() => jumpTo('#contact')}>
            {ui.nav.letsTalk} <ArrowRight size={16} aria-hidden="true" />
          </button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
