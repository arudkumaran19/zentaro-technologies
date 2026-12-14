import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  CloudCog,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  GraduationCap,
  Layers,
  Palette,
  QrCode,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import {
  ApiError,
  cmsApi,
  type AcademyAnnouncement,
  type AcademyCategory,
  type AcademyCourse,
} from '../lib/api'
import { trackEvent } from '../lib/analytics'
import { scrollToTop, setupScrollReveal, SPRING_PILL } from '../lib/motion'
import { buildBreadcrumbJsonLd, buildWebPageJsonLd, useSeoMeta } from '../lib/seo'
import { siteConfig } from '../config/site'

const AcademyOrbitScene = lazy(() => import('../components/three/AcademyOrbitScene'))

const CATEGORY_ICON_MAP: Record<string, typeof Cpu> = {
  Cpu,
  BrainCircuit: Cpu,
  Code2,
  Database,
  ShieldCheck,
  CloudCog,
  Palette,
  Briefcase,
  BookOpen,
}

const SELF_PACED_FEATURES = [
  'Independent online learning',
  'Recorded lessons',
  'Practical exercises',
  'Learning resources',
  'Progress tracking',
]

const INSTRUCTOR_PACED_FEATURES = [
  'Structured online programmes',
  'Planned learning schedules',
  'Instructor guidance',
  'Assignments and feedback',
  'Practical projects',
]

const VERIFICATION_PILLARS = [
  {
    title: 'Unique Certificate Identification',
    description: 'Each issued credential will carry a tamper-evident, unique Zentaro Academy identifier.',
    icon: Award,
  },
  {
    title: 'Official Verification URLs',
    description: 'Employers and institutions will be able to inspect credential authenticity at an official zentarotechs.com URL.',
    icon: ExternalLink,
  },
  {
    title: 'QR-Code-Based Verification',
    description: 'Planned digital certificates will include a scannable QR code resolving directly to the verification record.',
    icon: QrCode,
  },
  {
    title: 'Public Credential Status Checks',
    description: 'Instant status confirmation showing holder name, programme title, and valid/revoked state when live.',
    icon: ShieldCheck,
  },
]

export default function AcademyPage() {
  const { slug } = useParams<{ slug?: string }>()
  const navigate = useNavigate()
  const { localizePath } = useI18n()
  const { ui } = useLocalizedData()
  const acUi = ui.academyPage
  const reducedMotion = Boolean(useReducedMotion())
  const pageRef = useRef<HTMLDivElement | null>(null)
  const coursesRef = useRef<HTMLElement | null>(null)
  const launchFormRef = useRef<HTMLElement | null>(null)

  const [categories, setCategories] = useState<AcademyCategory[]>([])
  const [courses, setCourses] = useState<AcademyCourse[]>([])
  const [announcements, setAnnouncements] = useState<AcademyAnnouncement[]>([])
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [catalogError, setCatalogError] = useState('')

  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Launch-interest form state
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [areaOfInterest, setAreaOfInterest] = useState('')
  const [learnerCategory, setLearnerCategory] = useState<'student' | 'professional' | 'organisation'>('student')
  const [consentLaunchUpdates, setConsentLaunchUpdates] = useState(false)
  const [honeypot, setHoneypot] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState<{ referenceCode: string; message: string } | null>(null)

  const selectedCourse = useMemo(() => {
    if (!slug) return null
    return courses.find((c) => c.slug === slug) ?? null
  }, [courses, slug])

  useSeoMeta({
    title: selectedCourse
      ? `${selectedCourse.title} (Coming Soon) | Zentaro Academy`
      : 'Zentaro Academy | Coming Soon — Technology & AI Education',
    description: selectedCourse
      ? `${selectedCourse.shortDescription} Planned programme at Zentaro Academy (Coming Soon).`
      : 'Zentaro Academy is preparing practical, industry-oriented technology education across AI & ML, software engineering, data, cybersecurity, cloud, design, and business technology.',
    canonicalPath: selectedCourse ? `/academy/${selectedCourse.slug}` : '/academy',
    jsonLd: [
      buildWebPageJsonLd({
        title: selectedCourse
          ? `${selectedCourse.title} | Zentaro Academy`
          : 'Zentaro Academy | Coming Soon',
        description: selectedCourse
          ? selectedCourse.shortDescription
          : 'Pre-launch overview of Zentaro Academy planned technology education programmes.',
        path: selectedCourse ? `/academy/${selectedCourse.slug}` : '/academy',
      }),
      buildBreadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Zentaro Academy', path: '/academy' },
        ...(selectedCourse ? [{ name: selectedCourse.title, path: `/academy/${selectedCourse.slug}` }] : []),
      ]),
    ],
  })

  useEffect(() => {
    scrollToTop()
  }, [slug])

  useEffect(() => {
    if (reducedMotion || !pageRef.current) return
    return setupScrollReveal(pageRef.current, reducedMotion)
  }, [reducedMotion])

  useEffect(() => {
    let cancelled = false
    setLoadingCatalog(true)
    cmsApi
      .getAcademyCatalog()
      .then((res) => {
        if (cancelled) return
        setCategories(res.categories || [])
        setCourses(res.courses || [])
        setAnnouncements(res.announcements || [])
        if (res.categories?.length && !areaOfInterest) {
          setAreaOfInterest(res.categories[0].name)
        }
        setCatalogError('')
      })
      .catch(() => {
        if (cancelled) return
        setCatalogError('Unable to load planned programmes right now. Please refresh to try again.')
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return courses.filter((course) => {
      if (activeCategory !== 'all' && course.categorySlug !== activeCategory) return false
      if (!q) return true
      const haystack = [
        course.title,
        course.shortDescription,
        course.categoryName,
        course.skillLevel,
        course.intendedAudience,
        ...course.learningTopics,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [courses, activeCategory, searchQuery])

  const groupedCourses = useMemo(() => {
    const map = new Map<string, { category: AcademyCategory; items: AcademyCourse[] }>()
    for (const cat of categories) {
      map.set(cat.slug, { category: cat, items: [] })
    }
    for (const course of filteredCourses) {
      const bucket = map.get(course.categorySlug)
      if (bucket) bucket.items.push(course)
    }
    return Array.from(map.values()).filter((g) => g.items.length > 0)
  }, [categories, filteredCourses])

  const activeCategoryIndex = useMemo(() => {
    if (activeCategory === 'all') return 0
    const idx = categories.findIndex((c) => c.slug === activeCategory)
    return idx >= 0 ? idx : 0
  }, [activeCategory, categories])

  const scrollToSection = (el: HTMLElement | null) => {
    if (!el) return
    el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
  }

  const handleLaunchInterestSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitError('')
    setSubmitSuccess(null)

    if (!fullName.trim() || fullName.trim().length < 2) {
      setSubmitError('Please enter your full name.')
      return
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setSubmitError('Please enter a valid email address.')
      return
    }
    if (!areaOfInterest.trim()) {
      setSubmitError('Please select an area of interest.')
      return
    }
    if (!consentLaunchUpdates) {
      setSubmitError('Please confirm consent to receive Zentaro Academy launch updates.')
      return
    }

    setSubmitting(true)
    try {
      const result = await cmsApi.submitAcademyLaunchInterest({
        fullName: fullName.trim(),
        email: email.trim(),
        areaOfInterest: areaOfInterest.trim(),
        learnerCategory,
        consentLaunchUpdates: true,
        website: honeypot,
        sourcePage: selectedCourse ? `/academy/${selectedCourse.slug}` : '/academy',
      })
      trackEvent('enquiry_submit', {
        category: learnerCategory,
        label: areaOfInterest.trim(),
      })
      setSubmitSuccess({
        referenceCode: result.referenceCode,
        message: result.message,
      })
      setFullName('')
      setEmail('')
      setConsentLaunchUpdates(false)
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message)
      } else {
        setSubmitError('Unable to submit launch interest right now. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="ent-shell" ref={pageRef}>
      <Navbar />

      <main className="academy-main">
        {/* HERO SECTION */}
        <section className="ent-section surface-pearl has-atmosphere academy-hero-section">
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container academy-container">
            <div className="academy-hero-grid">
              <div className="academy-hero-inner">
                <div className="academy-coming-soon-pill" role="status">
                  <Clock size={14} aria-hidden="true" />
                  <span>{acUi?.comingSoonBadge ?? 'ZENTARO ACADEMY IS COMING SOON'}</span>
                </div>

                <h1 className="academy-hero-title">{acUi?.heroTitle ?? 'Learn. Build. Become Future-Ready.'}</h1>

                <p className="academy-hero-desc">
                  {acUi?.heroDescription ??
                    'Zentaro Academy is preparing practical, industry-oriented technology education designed to help students, professionals and organisations develop relevant technical capabilities through structured learning and real-world application.'}
                </p>

                <div className="academy-hero-actions">
                  <button
                    type="button"
                    className="ent-pill-primary"
                    onClick={() => scrollToSection(launchFormRef.current)}
                  >
                    <span>{acUi?.ctaUpdates ?? 'Get Launch Updates'}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="ent-pill-outline-dark"
                    onClick={() => scrollToSection(coursesRef.current)}
                  >
                    <span>{acUi?.ctaCourses ?? 'Explore Planned Courses'}</span>
                  </button>
                </div>

                <p className="academy-prelaunch-note">
                  {acUi?.preLaunchNote ??
                    'Pre-launch preview: Courses listed below are planned programmes currently under curriculum preparation. Enrolment, pricing, and certificate issuance are not yet open.'}
                </p>
              </div>

              <div className="academy-hero-visual">
                <Suspense fallback={<div className="academy-3d-fallback" aria-hidden="true" />}>
                  <AcademyOrbitScene reducedMotion={reducedMotion} activeCategoryIndex={activeCategoryIndex} />
                </Suspense>
                <div className="academy-3d-caption">
                  <span>Interactive 3D Discipline Lattice</span>
                  <span>7 Planned Core Tracks</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* OPTIONAL PUBLISHED LAUNCH ANNOUNCEMENTS */}
        {announcements.length > 0 && (
          <section className="ent-section surface-porcelain academy-announcements-section" aria-label="Launch announcements">
            <div className="ent-container academy-container">
              <div className="academy-announcements-grid">
                {announcements.map((item) => (
                  <article key={item.id} className="academy-announcement-card">
                    <span className="ent-badge mono-text">{item.badge_label}</span>
                    <h2>{item.title}</h2>
                    <p>{item.body}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* PLANNED COURSE CATALOGUE */}
        <section
          className="ent-section surface-pearl has-atmosphere academy-catalog-section"
          id="planned-courses"
          ref={coursesRef}
        >
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container academy-container">
            <div className="academy-section-head">
              <h2>{acUi?.catalogTitle ?? 'Planned Course Portfolio'}</h2>
              <p>
                {acUi?.catalogSubtitle ??
                  'Structured across seven core technology disciplines. Every programme below carries a Coming Soon status while full syllabuses, instructors, and schedules are finalised.'}
              </p>
            </div>

            {/* Category Filter & Search Controls */}
            <div className="academy-controls-bar">
              <div className="academy-category-tabs" role="tablist" aria-label="Course categories">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === 'all'}
                  className={`academy-tab-btn${activeCategory === 'all' ? ' is-active' : ''}`}
                  onClick={() => setActiveCategory('all')}
                >
                  {activeCategory === 'all' && !reducedMotion && (
                    <motion.span
                      layoutId="academy-cat-pill"
                      className="academy-tab-pill-bg"
                      transition={SPRING_PILL}
                      aria-hidden="true"
                    />
                  )}
                  <span className="academy-tab-label">All Programmes ({courses.length})</span>
                </button>

                {categories.map((cat) => {
                  const IconComp = CATEGORY_ICON_MAP[cat.icon_name] ?? BookOpen
                  const isActive = activeCategory === cat.slug
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`academy-tab-btn${isActive ? ' is-active' : ''}`}
                      onClick={() => setActiveCategory(cat.slug)}
                    >
                      {isActive && !reducedMotion && (
                        <motion.span
                          layoutId="academy-cat-pill"
                          className="academy-tab-pill-bg"
                          transition={SPRING_PILL}
                          aria-hidden="true"
                        />
                      )}
                      <span className="academy-tab-label">
                        <IconComp size={14} aria-hidden="true" />
                        <span>{cat.name}</span>
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="academy-search-wrap">
                <Search size={16} aria-hidden="true" className="academy-search-icon" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by course title, topic, or audience..."
                  aria-label="Filter planned courses"
                  className="academy-search-input"
                />
              </div>
            </div>

            {/* Course Catalogue Grid */}
            {loadingCatalog ? (
              <div className="academy-status-box" role="status">
                Loading planned programmes...
              </div>
            ) : catalogError ? (
              <div className="academy-status-box is-error" role="alert">
                <ShieldAlert size={18} aria-hidden="true" />
                <span>{catalogError}</span>
              </div>
            ) : groupedCourses.length === 0 ? (
              <div className="academy-status-box">
                No planned programmes matched &ldquo;{searchQuery}&rdquo;. Try clearing your filter.
              </div>
            ) : (
              <div className="academy-category-groups">
                {groupedCourses.map(({ category, items }) => {
                  const CatIcon = CATEGORY_ICON_MAP[category.icon_name] ?? BookOpen
                  return (
                    <div key={category.id} className="academy-category-block">
                      <div className="academy-category-header">
                        <div className="academy-category-title-wrap">
                          <span className="academy-icon-chip">
                            <CatIcon size={18} aria-hidden="true" />
                          </span>
                          <div>
                            <h3>{category.name}</h3>
                            <p>{category.description}</p>
                          </div>
                        </div>
                        <span className="academy-count-tag">{items.length} planned</span>
                      </div>

                      <div className="academy-courses-grid">
                        {items.map((course) => (
                          <article key={course.id} className="academy-course-card">
                            <div className="academy-course-top">
                              <span className="academy-status-badge">Coming Soon</span>
                              <span className="academy-level-tag">{course.skillLevel}</span>
                            </div>

                            <h4 className="academy-course-title">{course.title}</h4>
                            <p className="academy-course-desc">{course.shortDescription}</p>

                            {course.intendedAudience && (
                              <p className="academy-course-audience">
                                <Users size={14} aria-hidden="true" />
                                <span>{course.intendedAudience}</span>
                              </p>
                            )}

                            {course.learningTopics.length > 0 && (
                              <ul className="academy-topic-chips" aria-label="Planned learning topics">
                                {course.learningTopics.slice(0, 4).map((topic) => (
                                  <li key={topic}>{topic}</li>
                                ))}
                              </ul>
                            )}

                            <div className="academy-course-footer">
                              <span className="academy-category-label">{course.categoryName}</span>
                              <button
                                type="button"
                                className="academy-preview-btn"
                                onClick={() => navigate(localizePath(`/academy/${course.slug}`))}
                              >
                                <span>Programme Preview</span>
                                <ArrowRight size={14} aria-hidden="true" />
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        {/* LEARNING DELIVERY MODEL */}
        <section className="ent-section surface-porcelain has-atmosphere academy-delivery-section">
          <SectionAtmosphere variant="porcelain-grid" />
          <div className="ent-container academy-container">
            <div className="academy-section-head">
              <h2>{acUi?.deliveryTitle ?? 'Planned Learning Delivery Model'}</h2>
              <p>
                {acUi?.deliverySubtitle ??
                  'Zentaro Academy is being engineered to support two complementary learning formats once programmes open. Both models are currently in preparation.'}
              </p>
            </div>

            <div className="academy-delivery-grid">
              <article className="academy-delivery-card">
                <div className="academy-delivery-head">
                  <span className="academy-icon-chip">
                    <BookOpen size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <span className="academy-status-badge">Planned Delivery Option</span>
                    <h3>{acUi?.selfPacedTitle ?? 'Self-Paced Learning'}</h3>
                  </div>
                </div>
                <p>
                  Designed for independent learners who need flexibility to build technical capability alongside study or
                  full-time work.
                </p>
                <ul className="academy-delivery-list">
                  {SELF_PACED_FEATURES.map((feat) => (
                    <li key={feat}>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </article>

              <article className="academy-delivery-card">
                <div className="academy-delivery-head">
                  <span className="academy-icon-chip">
                    <CalendarClock size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <span className="academy-status-badge">Planned Delivery Option</span>
                    <h3>{acUi?.instructorPacedTitle ?? 'Instructor-Paced Learning'}</h3>
                  </div>
                </div>
                <p>
                  Designed for cohorts and organisations seeking structured schedules, guided feedback, and applied
                  project delivery.
                </p>
                <ul className="academy-delivery-list">
                  {INSTRUCTOR_PACED_FEATURES.map((feat) => (
                    <li key={feat}>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* CERTIFICATE & VERIFICATION VISION */}
        <section className="ent-section surface-mist has-atmosphere academy-verification-section">
          <SectionAtmosphere variant="mist-matrix" />
          <div className="ent-container academy-container">
            <div className="academy-verification-layout">
              <div className="academy-verification-copy">
                <span className="academy-status-badge">Planned Credential Architecture</span>
                <h2>{acUi?.verificationTitle ?? 'Learn. Achieve. Get Verified.'}</h2>
                <p>
                  {acUi?.verificationBody ??
                    'Future eligible learners who complete assessed Zentaro Academy programmes will receive Zentaro-issued digital certificates designed for transparent verification by employers, universities, and clients.'}
                </p>
                <p className="academy-verification-disclaimer">
                  Pre-launch notice: Certificate issuance and public credential verification are not active during the
                  Coming Soon phase. No certificates have been issued yet.
                </p>

                <div className="academy-credential-specimen" aria-label="Pre-launch credential verification architecture preview">
                  <div className="academy-specimen-head">
                    <span className="academy-specimen-brand">ZENTARO ACADEMY</span>
                    <span className="academy-status-badge">Architecture Preview</span>
                  </div>
                  <div className="academy-specimen-body">
                    <div>
                      <div className="academy-specimen-label">Planned Credential Format</div>
                      <div className="academy-specimen-title">Digital Certificate &amp; Public Verification</div>
                      <div className="academy-specimen-url">zentarotechs.com/verify/[certificate-id]</div>
                    </div>
                    <div className="academy-specimen-qr" aria-hidden="true">
                      <QrCode size={42} strokeWidth={1.6} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="academy-verification-grid">
                {VERIFICATION_PILLARS.map((pillar) => {
                  const Icon = pillar.icon
                  return (
                    <article key={pillar.title} className="academy-verification-card">
                      <span className="academy-icon-chip">
                        <Icon size={17} aria-hidden="true" />
                      </span>
                      <h3>{pillar.title}</h3>
                      <p>{pillar.description}</p>
                    </article>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* LAUNCH INTEREST FORM */}
        <section
          className="ent-section surface-pearl has-atmosphere academy-form-section"
          id="launch-updates"
          ref={launchFormRef}
        >
          <SectionAtmosphere variant="pearl-grid" />
          <div className="ent-container academy-container">
            <div className="academy-form-wrapper">
              <div className="academy-form-intro">
                <span className="academy-status-badge">Launch Notifications</span>
                <h2>{acUi?.formTitle ?? 'Stay Informed About Zentaro Academy'}</h2>
                <p>
                  {acUi?.formBody ??
                    'Register your interest to be notified when official course syllabuses, launch timelines, and cohort schedules are published. Submitting this form does not enrol you in a course or subscribe you to unrelated marketing.'}
                </p>
                <div className="academy-form-meta">
                  <div>
                    <GraduationCap size={16} aria-hidden="true" />
                    <span>7 planned disciplines · 42 planned programmes</span>
                  </div>
                  <div>
                    <Layers size={16} aria-hidden="true" />
                    <span>Official updates from {siteConfig.contactEmail}</span>
                  </div>
                </div>
              </div>

              <form className="academy-launch-form" onSubmit={handleLaunchInterestSubmit} noValidate>
                <div className="ent-honeypot" aria-hidden="true">
                  <label htmlFor="academy-website">Website</label>
                  <input
                    id="academy-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div className="academy-field-group">
                  <label htmlFor="academy-full-name">Full Name</label>
                  <input
                    id="academy-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                  />
                </div>

                <div className="academy-field-group">
                  <label htmlFor="academy-email">Email Address</label>
                  <input
                    id="academy-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>

                <div className="academy-field-row">
                  <div className="academy-field-group">
                    <label htmlFor="academy-interest">Area of Interest</label>
                    <select
                      id="academy-interest"
                      value={areaOfInterest}
                      onChange={(e) => setAreaOfInterest(e.target.value)}
                      required
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                      <option value="General Academy Launch Updates">General Academy Launch Updates</option>
                    </select>
                  </div>

                  <div className="academy-field-group">
                    <label htmlFor="academy-learner-category">Learner Category</label>
                    <select
                      id="academy-learner-category"
                      value={learnerCategory}
                      onChange={(e) =>
                        setLearnerCategory(e.target.value as 'student' | 'professional' | 'organisation')
                      }
                      required
                    >
                      <option value="student">Student</option>
                      <option value="professional">Professional</option>
                      <option value="organisation">Organisation</option>
                    </select>
                  </div>
                </div>

                <label className="academy-consent-label">
                  <input
                    type="checkbox"
                    checked={consentLaunchUpdates}
                    onChange={(e) => setConsentLaunchUpdates(e.target.checked)}
                  />
                  <span>
                    I consent to Zentaro Technologies storing my details and contacting me solely regarding Zentaro
                    Academy launch updates and programme availability, in line with the{' '}
                    <Link to={localizePath('/privacy-policy')}>Privacy Policy</Link>.
                  </span>
                </label>

                {submitError && (
                  <div className="academy-feedback is-error" role="alert">
                    <ShieldAlert size={16} aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                {submitSuccess && (
                  <div className="academy-feedback is-success" role="status">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <div>
                      <strong>{submitSuccess.message}</strong>
                      <span>Reference: {submitSuccess.referenceCode}</span>
                    </div>
                  </div>
                )}

                <button type="submit" className="ent-pill-primary academy-submit-btn" disabled={submitting}>
                  <Send size={15} aria-hidden="true" />
                  <span>{submitting ? 'Submitting...' : (acUi?.submitCta ?? 'Notify Me at Launch')}</span>
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* COURSE PREVIEW DRAWER / DIALOG FOR /academy/:slug */}
      <AnimatePresence>
        {selectedCourse && (
          <motion.div
            className="academy-modal-backdrop"
            initial={reducedMotion ? undefined : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            onClick={() => navigate(localizePath('/academy'))}
          >
            <motion.div
              className="academy-modal-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="academy-preview-title"
              initial={reducedMotion ? undefined : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: 12 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="academy-modal-header">
                <div className="academy-modal-badges">
                  <span className="academy-status-badge">Coming Soon</span>
                  <span className="academy-level-tag">{selectedCourse.skillLevel}</span>
                </div>
                <button
                  type="button"
                  className="academy-modal-close"
                  aria-label="Close programme preview"
                  onClick={() => navigate(localizePath('/academy'))}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <p className="academy-modal-category">{selectedCourse.categoryName}</p>
              <h2 id="academy-preview-title" className="academy-modal-title">
                {selectedCourse.title}
              </h2>
              <p className="academy-modal-desc">{selectedCourse.shortDescription}</p>

              {selectedCourse.intendedAudience && (
                <div className="academy-modal-block">
                  <h3>Intended Audience</h3>
                  <p>{selectedCourse.intendedAudience}</p>
                </div>
              )}

              {selectedCourse.learningTopics.length > 0 && (
                <div className="academy-modal-block">
                  <h3>Planned Key Topics</h3>
                  <ul className="academy-topic-chips">
                    {selectedCourse.learningTopics.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="academy-modal-notice">
                <CalendarClock size={16} aria-hidden="true" />
                <p>{selectedCourse.syllabusNote}</p>
              </div>

              <div className="academy-modal-actions">
                <button
                  type="button"
                  className="ent-pill-outline-dark"
                  onClick={() => navigate(localizePath('/academy'))}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>Back to Catalogue</span>
                </button>
                <button
                  type="button"
                  className="ent-pill-primary"
                  onClick={() => {
                    setAreaOfInterest(selectedCourse.categoryName)
                    navigate(localizePath('/academy'))
                    setTimeout(() => scrollToSection(launchFormRef.current), 80)
                  }}
                >
                  <span>Get Launch Updates</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  )
}
