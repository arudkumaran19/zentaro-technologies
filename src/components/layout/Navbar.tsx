import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ChevronDown, Menu, Search, X } from 'lucide-react'
import { industries, searchCatalog, services } from '../../data/zentaroData'
import { EASE_EDITORIAL } from '../../lib/motion'

type MenuKey = 'capabilities' | 'industries' | 'company' | null

interface NavbarProps {
  onSelectCapability?: (index: number) => void
  onSelectIndustry?: (index: number) => void
}

export default function Navbar({ onSelectCapability, onSelectIndustry }: NavbarProps) {
  const [openMenu, setOpenMenu] = useState<MenuKey>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const navigate = useNavigate()
  const location = useLocation()

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return searchCatalog.slice(0, 5)
    return searchCatalog
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q) ||
          item.detail.toLowerCase().includes(q),
      )
      .slice(0, 6)
  }, [searchQuery])

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null)
        setSearchFocused(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null)
        setSearchFocused(false)
        setMobileOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const toggleMenu = (key: Exclude<MenuKey, null>) => {
    setSearchFocused(false)
    setOpenMenu((prev) => (prev === key ? null : key))
  }

  const jumpTo = (href: string, options?: { capabilityIndex?: number; industryIndex?: number }) => {
    if (typeof options?.capabilityIndex === 'number') onSelectCapability?.(options.capabilityIndex)
    if (typeof options?.industryIndex === 'number') onSelectIndustry?.(options.industryIndex)
    setOpenMenu(null)
    setSearchFocused(false)
    setMobileOpen(false)

    if (href.startsWith('/')) {
      navigate(href)
      return
    }

    if (location.pathname !== '/') {
      navigate(`/${href}`)
      return
    }

    const target = document.querySelector(href)
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <header className="ent-header" ref={headerRef}>
      <div className="ent-topbar">
        <div className="ent-topbar-left">
          <Link
            className="ent-brand"
            to="/"
            aria-label="ZENTARO Technologies home"
            onClick={() => {
              setOpenMenu(null)
              if (location.pathname === '/') window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          >
            <img
              src="/images/zentaro-logo.webp"
              alt="ZENTARO Technologies"
              width="148"
              height="48"
              loading="eager"
              decoding="async"
            />
          </Link>

          <div className="ent-search-wrap">
            <label className="ent-search-pill" aria-label="Search Zentaro capabilities and topics">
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
                placeholder="Search capabilities, insights..."
                aria-expanded={searchFocused}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ent-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </label>

            <AnimatePresence>
              {searchFocused && (
                <motion.div
                  className="ent-search-dropdown"
                  role="region"
                  aria-label="Search results"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                >
                  <div className="ent-search-meta">
                    <span>{searchQuery ? 'Matching topics' : 'Quick jump'}</span>
                    <small>Esc to close</small>
                  </div>
                  {searchResults.length > 0 ? (
                    <ul className="ent-search-list">
                      {searchResults.map((item) => (
                        <li key={`${item.group}-${item.title}`}>
                          <button
                            type="button"
                            onClick={() =>
                              jumpTo(item.href, {
                                capabilityIndex: item.serviceIndex,
                                industryIndex: item.industryIndex,
                              })
                            }
                          >
                            <span className="ent-search-badge">{item.group}</span>
                            <strong>{item.title}</strong>
                            <small>{item.detail}</small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="ent-search-empty">No matching topics found. Try AI, Security, Cloud, or Insights.</p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <nav className="ent-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={openMenu === 'capabilities' ? 'ent-nav-trigger active' : 'ent-nav-trigger'}
            aria-expanded={openMenu === 'capabilities'}
            onClick={() => toggleMenu('capabilities')}
          >
            Capabilities <ChevronDown size={14} className="ent-chevron" />
          </button>
          <button
            type="button"
            className={openMenu === 'industries' ? 'ent-nav-trigger active' : 'ent-nav-trigger'}
            aria-expanded={openMenu === 'industries'}
            onClick={() => toggleMenu('industries')}
          >
            Industries <ChevronDown size={14} className="ent-chevron" />
          </button>
          <button
            type="button"
            className={openMenu === 'company' ? 'ent-nav-trigger active' : 'ent-nav-trigger'}
            aria-expanded={openMenu === 'company'}
            onClick={() => toggleMenu('company')}
          >
            Company <ChevronDown size={14} className="ent-chevron" />
          </button>
          <Link
            className={location.pathname.startsWith('/insights') ? 'ent-nav-link active' : 'ent-nav-link'}
            to="/insights"
            onClick={() => setOpenMenu(null)}
          >
            Insights
          </Link>
        </nav>

        <div className="ent-topbar-right">
          <span className="ent-locale-pill" title="Asia / Colombo timezone">
            LK · UTC+5:30
          </span>
          <button type="button" className="ent-cta-pill" onClick={() => jumpTo('#contact')}>
            Let&apos;s Talk
          </button>
          <button
            type="button"
            className="ent-mobile-toggle"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {openMenu && (
          <motion.div
            className="ent-megamenu"
            role="region"
            aria-label={`${openMenu} menu`}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
          >
            <div className="ent-megamenu-inner">
              {openMenu === 'capabilities' && (
                <>
                  <div className="ent-mega-col">
                    <div className="ent-mega-heading">Core Engineering &amp; Data</div>
                    <ul>
                      {services.slice(0, 4).map((s, idx) => (
                        <li key={s.id}>
                          <button type="button" onClick={() => jumpTo('#capabilities', { capabilityIndex: idx })}>
                            <span>{s.title}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="ent-mega-footer-link"
                      onClick={() => jumpTo('#capabilities')}
                    >
                      Explore all 7 capabilities <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="ent-mega-col">
                    <div className="ent-mega-heading">Cloud, Growth &amp; Advisory</div>
                    <ul>
                      {services.slice(4).map((s, idx) => (
                        <li key={s.id}>
                          <button type="button" onClick={() => jumpTo('#capabilities', { capabilityIndex: idx + 4 })}>
                            <span>{s.title}</span>
                          </button>
                        </li>
                      ))}
                      <li>
                        <button type="button" onClick={() => jumpTo('#technology')}>
                          <span>Technology Landscape</span>
                        </button>
                      </li>
                    </ul>
                  </div>
                  <div className="ent-mega-feature-spacer" />
                  <div className="ent-mega-card">
                    <div className="ent-mega-card-visual">
                      <span>7 CORE DISCIPLINES</span>
                      <strong>From problem framing to resilient production systems</strong>
                    </div>
                    <div className="ent-mega-card-body">
                      <p>Capabilities Overview</p>
                      <button type="button" onClick={() => jumpTo('#capabilities')}>
                        Explore capabilities <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {openMenu === 'industries' && (
                <>
                  <div className="ent-mega-col">
                    <div className="ent-mega-heading">Regulated &amp; Enterprise</div>
                    <ul>
                      {industries.slice(0, 4).map((ind, idx) => (
                        <li key={ind.id}>
                          <button type="button" onClick={() => jumpTo('#industries', { industryIndex: idx })}>
                            <span>{ind.title}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button type="button" className="ent-mega-footer-link" onClick={() => jumpTo('#industries')}>
                      View all sectors <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="ent-mega-col">
                    <div className="ent-mega-heading">Operations &amp; Emerging Teams</div>
                    <ul>
                      {industries.slice(4).map((ind, idx) => (
                        <li key={ind.id}>
                          <button type="button" onClick={() => jumpTo('#industries', { industryIndex: idx + 4 })}>
                            <span>{ind.title}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="ent-mega-feature-spacer" />
                  <div className="ent-mega-card">
                    <div className="ent-mega-card-visual">
                      <span>SECTOR FIT</span>
                      <strong>Technology shaped around real operational workflows</strong>
                    </div>
                    <div className="ent-mega-card-body">
                      <p>Industry Applications</p>
                      <button type="button" onClick={() => jumpTo('#industries')}>
                        Explore industries <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {openMenu === 'company' && (
                <>
                  <div className="ent-mega-col">
                    <div className="ent-mega-heading">Organisation &amp; Culture</div>
                    <ul>
                      <li>
                        <button type="button" onClick={() => jumpTo('#about')}>
                          <span>About Zentaro</span>
                        </button>
                      </li>
                      <li>
                        <button type="button" onClick={() => jumpTo('#principles')}>
                          <span>Our Philosophy</span>
                        </button>
                      </li>
                      <li>
                        <button type="button" onClick={() => jumpTo('#leadership')}>
                          <span>Founding Leadership</span>
                        </button>
                      </li>
                      <li>
                        <button type="button" onClick={() => jumpTo('/careers')}>
                          <span>Careers &amp; Open Interests</span>
                        </button>
                      </li>
                    </ul>
                    <button type="button" className="ent-mega-footer-link" onClick={() => jumpTo('#contact')}>
                      Start a conversation <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="ent-mega-col">
                    <div className="ent-mega-heading">Methodology &amp; Perspectives</div>
                    <ul>
                      <li>
                        <button type="button" onClick={() => jumpTo('#approach')}>
                          <span>Our Engineering Approach</span>
                        </button>
                      </li>
                      <li>
                        <button type="button" onClick={() => jumpTo('#work')}>
                          <span>Working Concepts</span>
                        </button>
                      </li>
                      <li>
                        <button type="button" onClick={() => jumpTo('/insights')}>
                          <span>Insights &amp; Articles</span>
                        </button>
                      </li>
                      <li>
                        <button type="button" onClick={() => jumpTo('/admin')}>
                          <span>Editorial CMS Studio</span>
                        </button>
                      </li>
                    </ul>
                  </div>
                  <div className="ent-mega-feature-spacer" />
                  <div className="ent-mega-card">
                    <div className="ent-mega-card-visual">
                      <span>FOUNDER-LED</span>
                      <strong>Business direction, engineering &amp; security together</strong>
                    </div>
                    <div className="ent-mega-card-body">
                      <p>Founding Leadership</p>
                      <button type="button" onClick={() => jumpTo('#leadership')}>
                        Meet the founders <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {mobileOpen && (
        <div className="ent-mobile-drawer" role="dialog" aria-label="Mobile navigation">
          <div className="ent-mobile-links">
            <button type="button" onClick={() => jumpTo('#about')}>About Zentaro</button>
            <button type="button" onClick={() => jumpTo('#industries')}>Industries</button>
            <button type="button" onClick={() => jumpTo('#capabilities')}>Capabilities</button>
            <button type="button" onClick={() => jumpTo('#principles')}>Philosophy</button>
            <button type="button" onClick={() => jumpTo('#approach')}>Approach &amp; Stack</button>
            <button type="button" onClick={() => jumpTo('#work')}>Working Concepts</button>
            <button type="button" onClick={() => jumpTo('#leadership')}>Founding Leadership</button>
            <Link to="/insights" onClick={() => setMobileOpen(false)}>Insights &amp; Articles</Link>
            <Link to="/careers" onClick={() => setMobileOpen(false)}>Careers</Link>
          </div>
          <button type="button" className="ent-cta-pill ent-mobile-cta" onClick={() => jumpTo('#contact')}>
            Let&apos;s Talk <ArrowRight size={16} />
          </button>
        </div>
      )}
    </header>
  )
}
