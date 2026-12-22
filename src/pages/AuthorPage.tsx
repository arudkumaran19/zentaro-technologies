import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ExternalLink, Linkedin, ShieldCheck } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { findAuthorProfileUrl, getAuthorBasePath, isLeadershipSlugOrName, siteConfig } from '../config/site'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { cmsApi, type CmsArticle, type CmsAuthor } from '../lib/api'
import { scrollToTop, setupScrollReveal } from '../lib/motion'
import { buildBreadcrumbJsonLd, buildPersonJsonLd, buildWebPageJsonLd, useSeoMeta } from '../lib/seo'

export default function AuthorPage() {
  const { slug } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const reducedMotion = Boolean(useReducedMotion())
  const pageRef = useRef<HTMLDivElement>(null)
  const { locale, localizePath } = useI18n()
  const { ui } = useLocalizedData()

  const isLeadershipRoute = location.pathname.includes('/leadership')

  const [authors, setAuthors] = useState<CmsAuthor[]>([])
  const [author, setAuthor] = useState<CmsAuthor | null>(null)
  const [articles, setArticles] = useState<CmsArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const isDirectory = !slug
  const isLeadershipDirectory = isDirectory && isLeadershipRoute

  useEffect(() => {
    scrollToTop(true)
    setLoading(true)
    setError('')
    setAuthor(null)
    setArticles([])

    if (isDirectory) {
      cmsApi
        .getPublicAuthors()
        .then((res) => {
          setAuthors(Array.isArray(res?.authors) ? res.authors : [])
          setLoading(false)
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Unable to load author directory.')
          setLoading(false)
        })
    } else if (slug) {
      cmsApi
        .getPublicAuthor(slug)
        .then((res) => {
          setAuthor(res.author)
          setArticles(Array.isArray(res?.articles) ? res.articles : [])
          setLoading(false)
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Author profile not found.')
          setLoading(false)
        })
    }
  }, [slug, isDirectory])

  const expertiseList = useMemo(() => {
    if (!author?.expertise) return []
    return author.expertise
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }, [author?.expertise])

  const externalLinks = useMemo(() => {
    if (!author) return []
    const links: string[] = []
    const li = author.linkedin_url || findAuthorProfileUrl(author.name)
    if (li) links.push(li)
    if (author.website_url) links.push(author.website_url)
    return links
  }, [author])

  const displayedAuthors = useMemo(() => {
    const sorted = [...authors].sort((a, b) => {
      const aLeader = Boolean(a.is_leadership) || isLeadershipSlugOrName(a.slug)
      const bLeader = Boolean(b.is_leadership) || isLeadershipSlugOrName(b.slug)
      if (aLeader !== bLeader) return aLeader ? -1 : 1
      return 0
    })
    if (isLeadershipDirectory) {
      const leaders = sorted.filter((a) => Boolean(a.is_leadership) || isLeadershipSlugOrName(a.slug))
      return leaders.length > 0 ? leaders : sorted
    }
    return sorted
  }, [authors, isLeadershipDirectory])

  const seoMeta = useMemo(() => {
    if (isDirectory) {
      const dirPath = isLeadershipDirectory ? '/leadership' : '/authors'
      const title = isLeadershipDirectory
        ? 'Leadership & Founding Team | Zentaro Technologies'
        : 'Authors & Engineering Leadership | Zentaro Technologies'
      const description = isLeadershipDirectory
        ? 'Meet the founder-led executive and engineering leadership team guiding Zentaro Technologies across AI, software engineering, and cybersecurity.'
        : 'Verified leadership and engineering authors contributing technical guides, AI architecture notes, and security perspectives at Zentaro Technologies.'
      const root = (siteConfig.siteUrl || siteConfig.canonicalOrigin).replace(/\/+$/, '')
      const dirUrl = `${root}${localizePath(dirPath)}`
      const collectionJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${dirUrl}#webpage`,
        url: dirUrl,
        name: title,
        description,
        inLanguage: locale,
        isPartOf: { '@id': `${root}/#website` },
        ...(displayedAuthors.length > 0
          ? {
              mainEntity: {
                '@type': 'ItemList',
                itemListElement: displayedAuthors.map((a, index) => {
                  const isLeader = Boolean(a.is_leadership) || isLeadershipSlugOrName(a.slug)
                  const profileUrl = `${root}${getAuthorBasePath(a.slug, isLeader)}`
                  return {
                    '@type': 'ListItem',
                    position: index + 1,
                    item: {
                      '@type': 'Person',
                      '@id': `${profileUrl}#person`,
                      name: a.name,
                      ...(a.designation ? { jobTitle: a.designation } : {}),
                      url: profileUrl,
                      ...(a.avatar_url ? { image: `${root}${a.avatar_url}` } : {}),
                      worksFor: { '@id': `${root}/#organization` },
                    },
                  }
                }),
              },
            }
          : {}),
      }
      return {
        title,
        description,
        canonicalPath: dirPath,
        noindex: false,
        jsonLd: [
          buildWebPageJsonLd({ title, description, path: localizePath(dirPath), inLanguage: locale }),
          collectionJsonLd,
          buildBreadcrumbJsonLd([
            { name: siteConfig.companyName, path: localizePath('/') },
            { name: isLeadershipDirectory ? 'Leadership' : 'Authors', path: localizePath(dirPath) },
          ]),
        ],
      }
    }

    if (author) {
      const isLeader = Boolean(author.is_leadership) || isLeadershipSlugOrName(author.slug)
      const canonicalProfilePath = getAuthorBasePath(author.slug, isLeader)
      const title = `${author.name}${author.designation ? ` - ${author.designation}` : ''} | Zentaro Technologies`
      const description =
        author.biography ||
        `${author.name} is a contributor at Zentaro Technologies covering AI engineering, software architecture, and digital systems.`
      return {
        title,
        description,
        canonicalPath: canonicalProfilePath,
        ogImage: author.avatar_url || '/images/zentaro-mark.webp',
        noindex: false,
        jsonLd: [
          buildPersonJsonLd({
            name: author.name,
            slug: author.slug,
            designation: author.designation,
            description,
            image: author.avatar_url || '/images/zentaro-mark.webp',
            expertise: expertiseList,
            sameAs: externalLinks,
            isLeadership: isLeader,
          }),
          buildBreadcrumbJsonLd([
            { name: siteConfig.companyName, path: localizePath('/') },
            {
              name: isLeader ? 'Leadership' : 'Authors',
              path: localizePath(isLeader ? '/leadership' : '/authors'),
            },
            { name: author.name, path: localizePath(canonicalProfilePath) },
          ]),
        ],
      }
    }

    return {
      title: isLeadershipRoute ? 'Leadership | Zentaro Technologies' : 'Author Profile | Zentaro Technologies',
      description: 'Verified leadership and contributor profile at Zentaro Technologies.',
      canonicalPath: slug ? getAuthorBasePath(slug, isLeadershipRoute) : isLeadershipRoute ? '/leadership' : '/authors',
      noindex: Boolean(error),
      jsonLd: undefined,
    }
  }, [isDirectory, isLeadershipDirectory, isLeadershipRoute, displayedAuthors, author, slug, error, localizePath, locale, expertiseList, externalLinks])

  useSeoMeta(seoMeta)

  useEffect(() => {
    if (!isLeadershipRoute && author && (Boolean(author.is_leadership) || isLeadershipSlugOrName(author.slug))) {
      navigate(localizePath(`/leadership/${author.slug}`), { replace: true })
    }
  }, [isLeadershipRoute, author, localizePath, navigate])

  useEffect(() => {
    if (loading) return
    return setupScrollReveal(pageRef.current, reducedMotion)
  }, [loading, isDirectory, author?.id, reducedMotion])

  return (
    <div className="ent-shell" ref={pageRef}>
      <Navbar />

      <main className="insights-hub" id="main">
        <section className="insights-hero surface-navy has-atmosphere">
          <SectionAtmosphere variant="navy-grid" />
          <div className="ent-container">
            <Link
              className="article-back-link on-dark"
              to={localizePath(isDirectory ? '/insights' : isLeadershipRoute ? '/leadership' : '/authors')}
            >
              <ArrowLeft size={15} aria-hidden="true" />{' '}
              {isDirectory
                ? ui.articlePage.allInsights
                : isLeadershipRoute
                  ? 'All Leadership & Founding Team'
                  : 'All Authors & Leadership'}
            </Link>

            {loading && (
              <p className="insights-hero-lead">
                {isLeadershipRoute ? 'Loading verified leadership profile...' : 'Loading verified contributor profile...'}
              </p>
            )}

            {!loading && error && (
              <div className="gsap-reveal-head">
                <h1>{isLeadershipRoute ? 'Leadership Profile Not Found' : 'Author Profile Not Found'}</h1>
                <p className="insights-hero-lead">{error}</p>
                <Link className="ent-pill-primary" to={localizePath(isLeadershipRoute ? '/leadership' : '/authors')}>
                  {isLeadershipRoute ? 'Browse Leadership Team' : 'Browse All Authors'}{' '}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            )}

            {!loading && isDirectory && !error && (
              <div className="gsap-reveal-head">
                <span className="mono-badge">
                  {isLeadershipDirectory
                    ? 'ZENTARO TECHNOLOGIES · FOUNDING LEADERSHIP'
                    : 'VERIFIED LEADERSHIP & ENGINEERING CONTRIBUTORS'}
                </span>
                <h1>{isLeadershipDirectory ? 'Leadership & Founding Team' : 'Authors & Editorial Contributors'}</h1>
                <p className="insights-hero-lead">
                  {isLeadershipDirectory
                    ? 'Meet the founder-led executive and engineering team guiding Zentaro Technologies across business strategy, applied AI, software architecture, and information security.'
                    : 'Every article published on Zentaro Insights is authored by identified co-founders or engineering team members with transparent credentials, engineering background, and topical focus.'}
                </p>
                <div className="author-hero-links">
                  <Link
                    className="ent-pill-outline"
                    to={localizePath(isLeadershipDirectory ? '/authors' : '/leadership')}
                  >
                    {isLeadershipDirectory ? 'All Authors & Contributors' : 'View Founding Leadership'}
                  </Link>
                  <Link className="ent-pill-primary" to={`${localizePath('/')}#contact`}>
                    Discuss an Engineering Initiative <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}

            {!loading && !isDirectory && author && (
              <div className="author-hero-profile gsap-reveal-head">
                <img
                  src={author.avatar_url || '/images/zentaro-mark.webp'}
                  alt={author.name}
                  className="author-hero-avatar"
                  width="112"
                  height="112"
                  decoding="async"
                />
                <div className="author-hero-copy">
                  <span className="mono-badge">
                    {author.is_leadership || isLeadershipSlugOrName(author.slug)
                      ? 'ZENTARO TECHNOLOGIES · LEADERSHIP PROFILE'
                      : 'ZENTARO TECHNOLOGIES · CONTRIBUTOR PROFILE'}
                  </span>
                  <h1>{author.name}</h1>
                  {author.designation && <p className="author-hero-role">{author.designation}</p>}
                  {author.biography && <p className="insights-hero-lead">{author.biography}</p>}
                  <div className="author-hero-links">
                    {findAuthorProfileUrl(author.name) || author.linkedin_url ? (
                      <a
                        className="ent-pill-outline"
                        href={author.linkedin_url || findAuthorProfileUrl(author.name) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Linkedin size={15} aria-hidden="true" /> Verified LinkedIn Profile
                      </a>
                    ) : null}
                    {author.website_url && (
                      <a className="ent-pill-outline" href={author.website_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink size={15} aria-hidden="true" /> Official Website
                      </a>
                    )}
                    <Link className="ent-pill-primary" to={`${localizePath('/')}#contact`}>
                      Discuss an Engineering Initiative <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {!loading && !error && (
          <section className="insights-body surface-porcelain has-atmosphere">
            <SectionAtmosphere variant="porcelain-grid" />
            <div className="ent-container">
              {isDirectory ? (
                <div className="author-directory-grid gsap-reveal-group">
                  {displayedAuthors.map((a) => {
                    const li = a.linkedin_url || findAuthorProfileUrl(a.name)
                    const skills = a.expertise
                      ? a.expertise
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                      : []
                    return (
                      <article key={a.id} className="author-directory-card">
                        <div className="author-directory-top">
                          <img
                            src={a.avatar_url || '/images/zentaro-mark.webp'}
                            alt={a.name}
                            width="68"
                            height="68"
                            loading="lazy"
                            decoding="async"
                          />
                          <div>
                            <h2>
                              <Link
                                to={localizePath(getAuthorBasePath(a.slug, a.is_leadership))}
                                className="ent-cms-title-link"
                              >
                                {a.name}
                              </Link>
                            </h2>
                            {a.designation && <p className="author-directory-role">{a.designation}</p>}
                          </div>
                        </div>

                        {a.biography && <p className="author-directory-bio">{a.biography}</p>}

                        {skills.length > 0 && (
                          <div className="author-directory-tags">
                            {skills.slice(0, 4).map((skill) => (
                              <span key={skill} className="mono-badge">
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="author-directory-footer">
                          <span className="mono-text">
                            <BookOpen size={13} aria-hidden="true" /> {a.article_count ?? 0} published articles
                          </span>
                          <div className="author-directory-actions">
                            {li && (
                              <a
                                className="author-directory-linkedin"
                                href={li}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${a.name} LinkedIn`}
                                title={`${a.name} on LinkedIn`}
                              >
                                <Linkedin size={15} aria-hidden="true" />
                              </a>
                            )}
                            <Link
                              className="archive-read-cta"
                              to={localizePath(getAuthorBasePath(a.slug, a.is_leadership))}
                            >
                              Profile <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              ) : (
                author && (
                  <div className="author-profile-details">
                    {(author.background || expertiseList.length > 0) && (
                      <div className="author-credentials-grid gsap-reveal-group">
                        {author.background && (
                          <article className="author-cred-card">
                            <span className="mono-text">ENGINEERING BACKGROUND &amp; FOCUS</span>
                            <h2>Practice Focus</h2>
                            <p>{author.background}</p>
                          </article>
                        )}
                        {expertiseList.length > 0 && (
                          <article className="author-cred-card">
                            <span className="mono-text">VERIFIED AREAS OF EXPERTISE</span>
                            <h2>Technical Domains</h2>
                            <ul className="author-expertise-list">
                              {expertiseList.map((skill) => (
                                <li key={skill}>
                                  <CheckCircle2 size={15} aria-hidden="true" />
                                  <span>{skill}</span>
                                </li>
                              ))}
                            </ul>
                          </article>
                        )}
                      </div>
                    )}

                    <div className="author-trust-note" role="note">
                      <ShieldCheck size={16} aria-hidden="true" />
                      <span>
                        All technical perspectives published by {author.name} reflect engineering analysis and documented
                        practice areas at {siteConfig.companyName}, without fabricated certifications or undisclosed
                        client claims.
                      </span>
                    </div>

                    <h2 className="insights-grid-heading">
                      Published Insights by {author.name} ({articles.length})
                    </h2>

                    {articles.length > 0 ? (
                      <div className="insights-archive-grid gsap-reveal-group">
                        {articles.map((item) => (
                          <article className="archive-article-card" key={item.id}>
                            {item.featured_image_url && (
                              <Link
                                className="archive-card-thumb"
                                to={localizePath(`/insights/${item.slug}`)}
                                aria-label={`${ui.common.readArticle}: ${item.title}`}
                              >
                                <img
                                  src={item.featured_image_url}
                                  alt={item.featured_image_alt || item.title}
                                  style={{ objectPosition: item.featured_image_position || 'center center' }}
                                  width="1280"
                                  height="720"
                                  loading="lazy"
                                  decoding="async"
                                />
                              </Link>
                            )}
                            <div className="archive-card-inner">
                              <div className="archive-card-meta">
                                <span className="mono-badge">{item.category_name || ui.insightsPage.defaultCategory}</span>
                                <span className="mono-text">
                                  {item.reading_time_minutes} {ui.common.minRead}
                                </span>
                              </div>
                              <h3>
                                <Link to={localizePath(`/insights/${item.slug}`)} className="ent-cms-title-link">
                                  {item.title}
                                </Link>
                              </h3>
                              <p>{item.excerpt}</p>
                              <Link className="archive-read-cta" to={localizePath(`/insights/${item.slug}`)}>
                                {ui.insightsPage.readArrow} <ArrowRight size={14} aria-hidden="true" />
                              </Link>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="insights-state-box">
                        <p>No published articles are currently assigned to this profile.</p>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  )
}
