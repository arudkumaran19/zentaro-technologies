import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  Crosshair,
  Edit3,
  Eye,
  FileText,
  FolderPlus,
  GraduationCap,
  Image as ImageIcon,
  Laptop,
  LogOut,
  Plus,
  Search,
  Shield,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import RichTextEditor from '../components/cms/RichTextEditor'
import {
  cmsApi,
  setUnauthorizedHandler,
  type ActiveSessionRecord,
  type AnalyticsSummary,
  type ArticlePayload,
  type ArticleRevision,
  type AuthorPayload,
  type CmsArticle,
  type CmsAuthor,
  type CmsCategory,
  type CmsMediaItem,
  type CmsSessionInfo,
  type CmsUser,
  type GalleryItem,
} from '../lib/api'
import { SPRING_PILL } from '../lib/motion'
import { useSeoMeta } from '../lib/seo'
import AnalyticsWorkspace from '../components/cms/AnalyticsWorkspace'
import AiVisibilityWorkspace from '../components/cms/AiVisibilityWorkspace'
import ArticleSeoPanel from '../components/cms/ArticleSeoPanel'
import PoliciesWorkspace from '../components/cms/PoliciesWorkspace'
import CareersWorkspace from '../components/cms/CareersWorkspace'
import AcademyWorkspace from '../components/cms/AcademyWorkspace'

type AdminTab =
  | 'articles'
  | 'authors'
  | 'media'
  | 'categories'
  | 'analytics'
  | 'ai-visibility'
  | 'policies'
  | 'careers'
  | 'academy'

const FOCAL_PRESETS = [
  { label: 'Center', value: 'center center' },
  { label: 'Faces / Upper', value: 'center 20%' },
  { label: 'Upper Third', value: 'center 35%' },
  { label: 'Lower Third', value: 'center 70%' },
  { label: 'Top', value: 'center top' },
  { label: 'Bottom', value: 'center bottom' },
  { label: 'Left Focus', value: '25% center' },
  { label: 'Right Focus', value: '75% center' },
]

function parseFocalCoords(pos: string): [number, number] {
  const parts = pos.trim().split(/\s+/)
  const mapToken = (tok: string | undefined, fallback: number): number => {
    if (!tok || tok === 'center') return 50
    if (tok === 'left' || tok === 'top') return 0
    if (tok === 'right' || tok === 'bottom') return 100
    const n = parseInt(tok.replace('%', ''), 10)
    return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : fallback
  }
  return [mapToken(parts[0], 50), mapToken(parts[1], 50)]
}

function countEditorWords(html: string): number {
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  return plain ? plain.split(' ').length : 0
}

function emptyAuthorDraft(): AuthorPayload {
  return {
    name: '',
    designation: '',
    avatar_url: '',
    biography: '',
    expertise: '',
    background: '',
    linkedin_url: '',
    website_url: '',
    is_leadership: false,
    display_order: 100,
    is_visible: true,
  }
}

function emptyDraft(): ArticlePayload {
  return {
    title: '',
    slug: '',
    excerpt: '',
    content_html: '<p></p>',
    status: 'draft',
    featured: false,
    featured_image_url: '',
    featured_image_alt: '',
    featured_image_caption: '',
    featured_image_position: 'center center',
    gallery: [],
    category_id: null,
    tags: [],
    author_id: null,
    author_name: 'Ravichandran Harini',
    author_role: 'Co-Founder & CTO',
    author_avatar: '/images/ravichandran-harini.webp',
    seo_title: '',
    seo_description: '',
    canonical_url: '',
    focus_keyword: '',
    secondary_keywords: '',
    og_title: '',
    og_description: '',
    published_at: null,
    scheduled_for: null,
  }
}

export default function AdminPage() {
  useSeoMeta({
    title: 'Editorial CMS Studio | Zentaro Technologies',
    description: 'Authorised editorial management studio for Zentaro Technologies.',
    canonicalPath: '/admin',
    noindex: true,
  })

  const reducedMotion = Boolean(useReducedMotion())
  const [user, setUser] = useState<CmsUser | null>(null)
  const [sessionInfo, setSessionInfo] = useState<CmsSessionInfo | null>(null)
  const [checkingAuth, setCheckingAuth] = useState(true)

  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  // Idle auto-logout & session management state
  const [idleWarningSeconds, setIdleWarningSeconds] = useState<number | null>(null)
  const [sessionsModalOpen, setSessionsModalOpen] = useState(false)
  const [activeSessions, setActiveSessions] = useState<ActiveSessionRecord[]>([])
  const [loadingSessions, setLoadingSessions] = useState(false)
  const [sessionActionMsg, setSessionActionMsg] = useState('')
  const lastActivityRef = useRef<number>(Date.now())
  const lastHeartbeatRef = useRef<number>(Date.now())
  const autoLoggingOutRef = useRef<boolean>(false)

  const [activeTab, setActiveTab] = useState<AdminTab>('articles')
  const [articles, setArticles] = useState<CmsArticle[]>([])
  const [authors, setAuthors] = useState<CmsAuthor[]>([])
  const [categories, setCategories] = useState<CmsCategory[]>([])
  const [media, setMedia] = useState<CmsMediaItem[]>([])
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchFilter, setSearchFilter] = useState('')

  const [editingId, setEditingId] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<ArticlePayload>(emptyDraft())
  const [tagInput, setTagInput] = useState('')
  const [revisions, setRevisions] = useState<ArticleRevision[]>([])
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const [editingAuthorId, setEditingAuthorId] = useState<number | 'new' | null>(null)
  const [authorForm, setAuthorForm] = useState<AuthorPayload>(emptyAuthorDraft())
  const [savingAuthor, setSavingAuthor] = useState(false)

  const [newCategoryName, setNewCategoryName] = useState('')
  const [newCategoryDesc, setNewCategoryDesc] = useState('')
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [mediaAlt, setMediaAlt] = useState('')
  const [mediaCaption, setMediaCaption] = useState('')

  const liveWordCount = useMemo(() => countEditorWords(form.content_html), [form.content_html])
  const liveReadMinutes = useMemo(() => Math.max(1, Math.ceil(liveWordCount / 210)), [liveWordCount])
  const [focalX, focalY] = useMemo(
    () => parseFocalCoords(form.featured_image_position || 'center center'),
    [form.featured_image_position],
  )

  const loadWorkspace = useCallback(async () => {
    try {
      const [artRes, auRes, catRes, mediaRes, analyticsRes] = await Promise.all([
        cmsApi.adminGetArticles({ status: statusFilter, search: searchFilter }),
        cmsApi.adminGetAuthors(),
        cmsApi.getCategories(),
        cmsApi.adminGetMedia(),
        cmsApi.adminGetAnalytics().catch(() => null),
      ])
      setArticles(artRes.articles)
      setAuthors(auRes.authors)
      setCategories(catRes.categories)
      setMedia(mediaRes.media)
      if (analyticsRes) setAnalytics(analyticsRes)
    } catch (err) {
      if (typeof err === 'object' && err !== null && 'status' in err && (err as { status?: number }).status === 401) {
        setUser(null)
        setEditingId(null)
        setLoginError('Your session expired. Sign in again with an authorised Zentaro Technologies account.')
        return
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load workspace data')
    }
  }, [statusFilter, searchFilter])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null)
      setSessionInfo(null)
      setIdleWarningSeconds(null)
      setSessionsModalOpen(false)
      setEditingId(null)
      setLoginError('Your session expired or was signed out. Sign in again to continue.')
    })
    return () => setUnauthorizedHandler(null)
  }, [])

  useEffect(() => {
    cmsApi
      .getMe()
      .then((res) => {
        setUser(res.user)
        setSessionInfo(res.session ?? null)
        lastActivityRef.current = Date.now()
        lastHeartbeatRef.current = Date.now()
        setCheckingAuth(false)
      })
      .catch(() => {
        setUser(null)
        setSessionInfo(null)
        setCheckingAuth(false)
      })
  }, [])

  useEffect(() => {
    if (!user) return
    const verifyActiveSession = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return
      cmsApi
        .getMe()
        .then((res) => {
          setUser(res.user)
          setSessionInfo(res.session ?? null)
        })
        .catch(() => {
          setUser(null)
          setSessionInfo(null)
          setIdleWarningSeconds(null)
          setEditingId(null)
          setLoginError('Your session expired or was signed out. Sign in again to continue.')
        })
    }
    window.addEventListener('focus', verifyActiveSession)
    document.addEventListener('visibilitychange', verifyActiveSession)
    return () => {
      window.removeEventListener('focus', verifyActiveSession)
      document.removeEventListener('visibilitychange', verifyActiveSession)
    }
  }, [user])

  // Cross-tab logout & session sync
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const channel = new BroadcastChannel('zentaro_admin_auth')
    channel.onmessage = (event) => {
      if (event.data?.type === 'logout') {
        setUser(null)
        setSessionInfo(null)
        setIdleWarningSeconds(null)
        setSessionsModalOpen(false)
        setEditingId(null)
        setLoginError(event.data?.reason || 'Signed out from another tab.')
      }
    }
    return () => channel.close()
  }, [])

  const performAutoLogout = useCallback(async (reason: string) => {
    if (autoLoggingOutRef.current) return
    autoLoggingOutRef.current = true
    await cmsApi.logout().catch(() => {})
    setUser(null)
    setSessionInfo(null)
    setIdleWarningSeconds(null)
    setSessionsModalOpen(false)
    setEditingId(null)
    setLoginError(reason)
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('zentaro_admin_auth')
      ch.postMessage({ type: 'logout', reason })
      ch.close()
    }
    autoLoggingOutRef.current = false
  }, [])

  // Idle auto-logout monitor + 2-minute warning + server heartbeat sync
  useEffect(() => {
    if (!user) return
    const idleLimitMs = sessionInfo?.idleTimeoutMs ?? (rememberMe ? 12 * 60 * 60 * 1000 : 30 * 60 * 1000)
    const warningWindowMs = Math.min(2 * 60 * 1000, Math.floor(idleLimitMs * 0.25))

    const recordUserActivity = () => {
      const now = Date.now()
      // Once the warning modal/banner is active, require explicit "Stay signed in" click
      if (now - lastActivityRef.current > idleLimitMs - warningWindowMs) return
      if (now - lastActivityRef.current < 4000) return
      lastActivityRef.current = now
      if (now - lastHeartbeatRef.current >= 120_000) {
        lastHeartbeatRef.current = now
        cmsApi
          .heartbeat()
          .then((res) => setSessionInfo(res.session))
          .catch(() => {})
      }
    }

    const events: Array<keyof WindowEventMap> = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click']
    for (const evt of events) {
      window.addEventListener(evt, recordUserActivity, { passive: true })
    }

    const timer = window.setInterval(() => {
      const now = Date.now()
      const elapsed = now - lastActivityRef.current
      const remainingMs = idleLimitMs - elapsed
      if (remainingMs <= 0) {
        window.clearInterval(timer)
        void performAutoLogout('You were automatically signed out due to inactivity.')
        return
      }
      if (remainingMs <= warningWindowMs) {
        setIdleWarningSeconds(Math.ceil(remainingMs / 1000))
      } else {
        setIdleWarningSeconds((prev) => (prev !== null ? null : prev))
      }
    }, 1000)

    return () => {
      window.clearInterval(timer)
      for (const evt of events) {
        window.removeEventListener(evt, recordUserActivity)
      }
    }
  }, [user, sessionInfo?.idleTimeoutMs, rememberMe, performAutoLogout])

  const handleStaySignedIn = async () => {
    lastActivityRef.current = Date.now()
    lastHeartbeatRef.current = Date.now()
    setIdleWarningSeconds(null)
    try {
      const res = await cmsApi.heartbeat()
      setSessionInfo(res.session)
    } catch {
      void performAutoLogout('Your session expired. Sign in again to continue.')
    }
  }

  const loadActiveSessions = async () => {
    setLoadingSessions(true)
    setSessionActionMsg('')
    try {
      const res = await cmsApi.getSessions()
      setActiveSessions(res.sessions)
    } catch (err) {
      setSessionActionMsg(err instanceof Error ? err.message : 'Unable to load active sessions.')
    } finally {
      setLoadingSessions(false)
    }
  }

  const handleOpenSessions = () => {
    setSessionsModalOpen(true)
    void loadActiveSessions()
  }

  const handleRevokeSession = async (id: number, isCurrent: boolean) => {
    setSessionActionMsg('')
    try {
      const res = await cmsApi.revokeSession(id)
      if (res.revokedCurrent || isCurrent) {
        await performAutoLogout('Current session was revoked.')
        return
      }
      setActiveSessions((prev) => prev.filter((s) => s.id !== id))
      setSessionActionMsg('Session revoked.')
    } catch (err) {
      setSessionActionMsg(err instanceof Error ? err.message : 'Failed to revoke session.')
    }
  }

  const handleLogoutOtherSessions = async () => {
    setSessionActionMsg('')
    try {
      const res = await cmsApi.logoutOtherSessions()
      await loadActiveSessions()
      setSessionActionMsg(
        res.revokedCount > 0
          ? `Signed out ${res.revokedCount} other active session(s).`
          : 'No other active sessions found.',
      )
    } catch (err) {
      setSessionActionMsg(err instanceof Error ? err.message : 'Unable to sign out other sessions.')
    }
  }

  useEffect(() => {
    if (user) {
      loadWorkspace()
    }
  }, [user, loadWorkspace])

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setLoggingIn(true)
    setLoginError('')
    try {
      const res = await cmsApi.login(loginEmail, loginPassword, rememberMe)
      lastActivityRef.current = Date.now()
      lastHeartbeatRef.current = Date.now()
      setIdleWarningSeconds(null)
      setUser(res.user)
      setSessionInfo(res.session ?? null)
      setLoginPassword('')
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setLoggingIn(false)
    }
  }

  const handleLogout = async () => {
    await cmsApi.logout().catch(() => {})
    setUser(null)
    setSessionInfo(null)
    setIdleWarningSeconds(null)
    setSessionsModalOpen(false)
    setEditingId(null)
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('zentaro_admin_auth')
      ch.postMessage({ type: 'logout', reason: 'Signed out.' })
      ch.close()
    }
  }

  const openNewArticle = () => {
    const defaultAuthor = authors[0]
    setEditingId('new')
    setForm({
      ...emptyDraft(),
      category_id: categories[0]?.id ?? null,
      author_id: defaultAuthor?.id ?? null,
      author_name: defaultAuthor?.name ?? 'Ravichandran Harini',
      author_role: defaultAuthor?.designation ?? 'Co-Founder & CTO',
      author_avatar: defaultAuthor?.avatar_url ?? '/images/ravichandran-harini.webp',
    })
    setTagInput('')
    setRevisions([])
    setFeedback('')
    setErrorMsg('')
  }

  const openEditArticle = async (id: number) => {
    setErrorMsg('')
    setFeedback('')
    try {
      const res = await cmsApi.adminGetArticle(id)
      const a = res.article
      setEditingId(a.id)
      setForm({
        title: a.title,
        slug: a.slug,
        excerpt: a.excerpt,
        content_html: a.content_html,
        status: a.status,
        featured: a.featured,
        featured_image_url: a.featured_image_url,
        featured_image_alt: a.featured_image_alt,
        featured_image_caption: a.featured_image_caption,
        featured_image_position: a.featured_image_position || 'center center',
        gallery: a.gallery ?? [],
        category_id: a.category_id,
        tags: a.tags.map((t) => t.name),
        author_id: a.author_id ?? authors.find((au) => au.name.toLowerCase() === a.author_name.toLowerCase())?.id ?? null,
        author_name: a.author_name,
        author_role: a.author_role,
        author_avatar: a.author_avatar,
        seo_title: a.seo_title,
        seo_description: a.seo_description,
        canonical_url: a.canonical_url,
        focus_keyword: a.focus_keyword ?? '',
        secondary_keywords: a.secondary_keywords ?? '',
        og_title: a.og_title ?? '',
        og_description: a.og_description ?? '',
        published_at: a.published_at,
        scheduled_for: a.scheduled_for,
      })
      setTagInput(a.tags.map((t) => t.name).join(', '))
      setRevisions(res.revisions)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load article')
    }
  }

  const saveArticle = async (overrideStatus?: CmsArticle['status']) => {
    setSaving(true)
    setFeedback('')
    setErrorMsg('')
    const parsedTags = tagInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    const payload: ArticlePayload = {
      ...form,
      status: overrideStatus ?? form.status,
      tags: parsedTags,
    }

    try {
      if (editingId === 'new') {
        const res = await cmsApi.adminCreateArticle(payload)
        setEditingId(res.article.id)
        setForm((prev) => ({ ...prev, slug: res.article.slug, status: res.article.status }))
        setFeedback('Article created and saved to database.')
      } else if (typeof editingId === 'number') {
        const res = await cmsApi.adminUpdateArticle(editingId, payload)
        setForm((prev) => ({ ...prev, slug: res.article.slug, status: res.article.status }))
        setFeedback('Changes saved to database.')
        const detail = await cmsApi.adminGetArticle(editingId)
        setRevisions(detail.revisions)
      }
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save article')
    } finally {
      setSaving(false)
    }
  }

  const toggleStatusQuick = async (article: CmsArticle) => {
    const nextStatus = article.status === 'published' ? 'unpublished' : 'published'
    try {
      await cmsApi.adminSetStatus(article.id, nextStatus)
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed')
    }
  }

  const deleteArticle = async (id: number) => {
    if (!window.confirm('Delete this article permanently?')) return
    try {
      await cmsApi.adminDeleteArticle(id)
      if (editingId === id) setEditingId(null)
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  const uploadMediaFile = async (file: File, target?: 'featured' | 'gallery' | 'author') => {
    setUploadingMedia(true)
    setErrorMsg('')
    try {
      const res = await cmsApi.adminUploadMedia(file, mediaAlt.trim(), mediaCaption.trim())
      setMedia((prev) => [res.media, ...prev])
      if (target === 'featured') {
        setForm((prev) => ({
          ...prev,
          featured_image_url: res.media.url,
          featured_image_alt: prev.featured_image_alt || res.media.alt_text,
          featured_image_caption: prev.featured_image_caption || res.media.caption,
        }))
      } else if (target === 'gallery') {
        const newItem: GalleryItem = {
          url: res.media.url,
          alt: res.media.alt_text,
          caption: res.media.caption,
        }
        setForm((prev) => ({ ...prev, gallery: [...prev.gallery, newItem] }))
      } else if (target === 'author') {
        setAuthorForm((prev) => ({ ...prev, avatar_url: res.media.url }))
      }
      setMediaAlt('')
      setMediaCaption('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploadingMedia(false)
    }
  }

  const openEditAuthor = (au: CmsAuthor) => {
    setEditingAuthorId(au.id)
    setAuthorForm({
      name: au.name,
      designation: au.designation,
      avatar_url: au.avatar_url,
      biography: au.biography,
      expertise: au.expertise,
      background: au.background,
      linkedin_url: au.linkedin_url,
      website_url: au.website_url,
      is_leadership: Boolean(au.is_leadership),
      display_order: typeof au.display_order === 'number' ? au.display_order : 100,
      is_visible: au.is_visible === undefined ? true : Boolean(au.is_visible),
    })
    setFeedback('')
    setErrorMsg('')
  }

  const saveAuthorProfile = async (e: FormEvent) => {
    e.preventDefault()
    setSavingAuthor(true)
    setFeedback('')
    setErrorMsg('')
    try {
      if (editingAuthorId === 'new') {
        await cmsApi.adminCreateAuthor(authorForm)
        setFeedback('Author profile created.')
      } else if (typeof editingAuthorId === 'number') {
        await cmsApi.adminUpdateAuthor(editingAuthorId, authorForm)
        setFeedback('Author profile updated and synced with linked articles.')
      }
      setEditingAuthorId(null)
      setAuthorForm(emptyAuthorDraft())
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save author profile')
    } finally {
      setSavingAuthor(false)
    }
  }

  const deleteAuthorProfile = async (id: number) => {
    if (!window.confirm('Delete this author profile? Existing articles will retain their attribution name.')) return
    try {
      await cmsApi.adminDeleteAuthor(id)
      if (editingAuthorId === id) setEditingAuthorId(null)
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete author')
    }
  }

  const createCategory = async (e: FormEvent) => {
    e.preventDefault()
    if (!newCategoryName.trim()) return
    try {
      await cmsApi.adminCreateCategory(newCategoryName.trim(), newCategoryDesc.trim())
      setNewCategoryName('')
      setNewCategoryDesc('')
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create category')
    }
  }

  return (
    <div className="ent-shell">
      <Navbar />

      <main className="admin-page surface-porcelain">
        {checkingAuth && (
          <div className="ent-container admin-loading">Verifying editorial session...</div>
        )}

        {!checkingAuth && !user && (
          <div className="ent-container admin-login-wrap">
            <form className="admin-login-card" onSubmit={handleLogin}>
              <div className="admin-login-badge">
                <Shield size={18} />
                <span className="mono-text">INTERNAL COMPANY SYSTEM</span>
              </div>
              <h1>Zentaro Internal CMS Studio</h1>
              <p>
                Restricted strictly to authorised internal Zentaro Technologies team members. Public registration is disabled.
              </p>

              <label>
                Administrator email
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@zentaro.local"
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter password"
                />
              </label>

              <label className="admin-remember-row">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>
                  <strong>Remember me on this device (7 days)</strong>
                  <small>
                    {rememberMe
                      ? 'Persistent sign-in for up to 7 days with a 12-hour inactivity timeout.'
                      : 'Session cookie only: clears when the browser closes or after 30 minutes of inactivity.'}
                  </small>
                </span>
              </label>

              {loginError && <p className="admin-error">{loginError}</p>}

              <button type="submit" className="ent-pill-primary" disabled={loggingIn}>
                {loggingIn ? 'Signing in...' : 'Sign in to Studio'}
              </button>
            </form>
          </div>
        )}

        {!checkingAuth && user && (
          <div className="ent-container admin-workspace">
            {idleWarningSeconds !== null && (
              <div className="admin-idle-banner" role="alertdialog" aria-live="assertive" aria-label="Inactivity auto-logout warning">
                <div className="admin-idle-banner-copy">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div>
                    <strong>Inactivity auto-logout in {Math.floor(idleWarningSeconds / 60)}:{String(idleWarningSeconds % 60).padStart(2, '0')}</strong>
                    <span>Move or click Stay signed in to keep your editorial session active.</span>
                  </div>
                </div>
                <div className="admin-idle-banner-actions">
                  <button
                    type="button"
                    className="ent-pill-primary"
                    data-tooltip="Extend your active session"
                    onClick={handleStaySignedIn}
                  >
                    Stay signed in
                  </button>
                  <button
                    type="button"
                    className="ent-pill-outline-dark"
                    data-tooltip="Sign out immediately"
                    onClick={handleLogout}
                  >
                    Sign out now
                  </button>
                </div>
              </div>
            )}

            <header className="admin-header">
              <div>
                <span className="mono-badge">
                  CMS STUDIO · {user.email} ·{' '}
                  {sessionInfo?.rememberMe ? 'REMEMBERED (7D / 12H IDLE)' : 'SESSION (30M IDLE)'}
                </span>
                <h1>Insights Content Management</h1>
              </div>
              <div className="admin-header-actions">
                <button
                  type="button"
                  className="ent-pill-outline-dark"
                  data-tooltip="View and manage active sign-in sessions"
                  onClick={handleOpenSessions}
                >
                  <Laptop size={15} aria-hidden="true" /> Sessions
                </button>
                <Link
                  className="ent-pill-outline-dark"
                  to="/insights"
                  data-tooltip="Open public Insights page"
                >
                  <Eye size={15} aria-hidden="true" /> View Insights
                </Link>
                <button
                  type="button"
                  className="ent-pill-outline-dark"
                  data-tooltip="End current session and sign out"
                  onClick={handleLogout}
                >
                  <LogOut size={15} aria-hidden="true" /> Sign Out
                </button>
              </div>
            </header>

            {sessionsModalOpen && (
              <div className="admin-sessions-drawer" role="region" aria-label="Active Admin Sessions">
                <div className="admin-sessions-head">
                  <div>
                    <h2>Active Sign-In Sessions</h2>
                    <p>Review devices signed into your Zentaro Studio account and revoke any session you do not recognise.</p>
                  </div>
                  <div className="admin-sessions-head-actions">
                    <button
                      type="button"
                      className="ent-pill-outline-dark"
                      data-tooltip="Sign out all other devices except this browser"
                      onClick={handleLogoutOtherSessions}
                    >
                      Sign out other sessions
                    </button>
                    <button
                      type="button"
                      className="admin-icon-close"
                      aria-label="Close active sessions panel"
                      onClick={() => setSessionsModalOpen(false)}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {sessionActionMsg && <p className="admin-session-msg">{sessionActionMsg}</p>}
                {loadingSessions ? (
                  <p className="admin-session-loading">Loading active sessions...</p>
                ) : (
                  <ul className="admin-sessions-list">
                    {activeSessions.map((sess) => (
                      <li key={sess.id} className={sess.isCurrent ? 'admin-session-item is-current' : 'admin-session-item'}>
                        <div className="admin-session-meta">
                          <div className="admin-session-title">
                            <strong>{sess.userAgent ? sess.userAgent.slice(0, 72) : 'Web browser session'}</strong>
                            {sess.isCurrent && <span className="admin-session-badge current">Current</span>}
                            <span className="admin-session-badge">
                              {sess.rememberMe ? 'Remember Me (7d)' : 'Standard (30m idle)'}
                            </span>
                          </div>
                          <small>
                            IP: {sess.ipAddress || 'local'} · Last active: {sess.lastActiveAt} · Expires: {sess.expiresAt.slice(0, 16).replace('T', ' ')}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="ent-pill-outline-dark"
                          data-tooltip={sess.isCurrent ? 'Revoke current session and sign out' : 'Revoke this session'}
                          onClick={() => handleRevokeSession(sess.id, sess.isCurrent)}
                        >
                          {sess.isCurrent ? 'Sign out' : 'Revoke'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="admin-tabs" role="tablist">
              {(
                [
                  ['articles', 'Articles', FileText],
                  ['authors', 'Authors', Users],
                  ['media', 'Media Library', ImageIcon],
                  ['categories', 'Categories', FolderPlus],
                  ['analytics', 'Analytics', BarChart3],
                  ['ai-visibility', 'AI Visibility', Compass],
                  ['careers', 'Careers & Collab', Briefcase],
                  ['academy', 'Academy', GraduationCap],
                  ['policies', 'Policies & Privacy', Shield],
                ] as const
              ).map(([key, label, Icon]) => {
                const active = activeTab === key
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={active ? 'admin-tab active' : 'admin-tab'}
                    onClick={() => {
                      setActiveTab(key)
                      setEditingId(null)
                    }}
                  >
                    {active && !reducedMotion && (
                      <motion.span layoutId="admin-tab-pill" className="admin-tab-bg" transition={SPRING_PILL} />
                    )}
                    <span className="admin-tab-content">
                      <Icon size={15} /> {label}
                    </span>
                  </button>
                )
              })}
            </div>

            {errorMsg && <div className="admin-alert error">{errorMsg}</div>}
            {feedback && (
              <div className="admin-alert success">
                <CheckCircle2 size={16} /> {feedback}
              </div>
            )}

            {/* ARTICLES LIST */}
            {activeTab === 'articles' && editingId === null && (
              <section className="admin-panel">
                <div className="admin-toolbar">
                  <div className="admin-filters">
                    <label className="admin-search">
                      <Search size={15} />
                      <input
                        type="search"
                        placeholder="Search articles..."
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                      />
                    </label>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="all">All statuses</option>
                      <option value="published">Published</option>
                      <option value="draft">Drafts</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="unpublished">Unpublished</option>
                    </select>
                  </div>
                  <button type="button" className="ent-pill-primary" onClick={openNewArticle}>
                    <Plus size={16} /> Create Article
                  </button>
                </div>

                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Article</th>
                        <th>Category</th>
                        <th>Status</th>
                        <th>Updated</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {articles.map((article) => {
                        const perf = analytics?.insightsContent?.articles?.find((a) => a.id === article.id)
                        return (
                        <tr key={article.id}>
                          <td>
                            <div className="admin-article-cell">
                              <strong>{article.title}</strong>
                              <small className="mono-text">
                                /{article.slug}
                                {perf && (perf.views > 0 || perf.completions > 0)
                                  ? ` | ${perf.views} views, ${perf.completions} reads`
                                  : ''}
                              </small>
                            </div>
                          </td>
                          <td>{article.category_name || 'Uncategorised'}</td>
                          <td>
                            <span className={`status-pill status-${article.status}`}>{article.status}</span>
                            {article.featured && <span className="status-pill status-featured">Featured</span>}
                          </td>
                          <td className="mono-text">{new Date(article.updated_at).toLocaleDateString()}</td>
                          <td>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                onClick={() => openEditArticle(article.id)}
                                title="Edit article"
                                aria-label={`Edit ${article.title}`}
                              >
                                <Edit3 size={15} aria-hidden="true" />
                              </button>
                              <Link
                                to={`/insights/${article.slug}?preview=1`}
                                target="_blank"
                                title="Preview article"
                                aria-label={`Preview ${article.title}`}
                              >
                                <Eye size={15} aria-hidden="true" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => toggleStatusQuick(article)}
                                className="admin-status-toggle"
                              >
                                {article.status === 'published' ? 'Unpublish' : 'Publish'}
                              </button>
                              <button
                                type="button"
                                className="danger"
                                onClick={() => deleteArticle(article.id)}
                                title="Delete article"
                                aria-label={`Delete ${article.title}`}
                              >
                                <Trash2 size={15} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                        )
                      })}
                      {articles.length === 0 && (
                        <tr>
                          <td colSpan={5} className="admin-empty-cell">
                            No articles match the selected filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ARTICLE EDITOR */}
            {activeTab === 'articles' && editingId !== null && (
              <section className="admin-editor-grid">
                <div className="admin-editor-main">
                  <div className="admin-editor-bar">
                    <button type="button" className="admin-back-btn" onClick={() => setEditingId(null)}>
                      <ArrowLeft size={15} /> Back to articles
                    </button>
                    <div className="admin-editor-actions">
                      {form.slug && (
                        <Link
                          className="ent-pill-outline-dark"
                          to={`/insights/${form.slug}?preview=1`}
                          target="_blank"
                        >
                          <Eye size={15} /> Preview
                        </Link>
                      )}
                      <button
                        type="button"
                        className="ent-pill-outline-dark"
                        disabled={saving}
                        onClick={() => saveArticle('draft')}
                      >
                        Save Draft
                      </button>
                      <button
                        type="button"
                        className="ent-pill-primary"
                        disabled={saving}
                        onClick={() => saveArticle(form.status === 'scheduled' ? 'scheduled' : 'published')}
                      >
                        {saving ? 'Saving...' : form.status === 'scheduled' ? 'Save Schedule' : 'Publish'}
                      </button>
                    </div>
                  </div>

                  <div className="admin-field-group">
                    <label>
                      Article title
                      <input
                        type="text"
                        required
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="Clear, specific headline..."
                      />
                    </label>
                    <label>
                      URL Slug
                      <input
                        type="text"
                        value={form.slug}
                        onChange={(e) => setForm({ ...form, slug: e.target.value })}
                        placeholder="auto-generated-from-title"
                      />
                    </label>
                    <label>
                      Executive summary / excerpt
                      <textarea
                        rows={2}
                        required
                        value={form.excerpt}
                        onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                        placeholder="Concise summary displayed on article cards and search results..."
                      />
                    </label>
                  </div>

                  <div className="admin-field-group">
                    <div className="admin-editor-metrics">
                      <span className="admin-label">Article body (Rich Text)</span>
                      <div className="admin-word-pills mono-text">
                        <span>{liveWordCount.toLocaleString()} words</span>
                        <span>
                          <Clock size={12} aria-hidden="true" /> ~{liveReadMinutes} min read
                        </span>
                        <span
                          className={
                            liveWordCount >= 1000
                              ? 'admin-depth-badge good'
                              : liveWordCount >= 600
                                ? 'admin-depth-badge ok'
                                : 'admin-depth-badge short'
                          }
                        >
                          {liveWordCount >= 1500
                            ? 'In-depth (1,500+)'
                            : liveWordCount >= 1000
                              ? 'Standard (1,000–1,500)'
                              : liveWordCount >= 600
                                ? 'Short (600–900)'
                                : 'Draft (<600)'}
                        </span>
                      </div>
                    </div>
                    <RichTextEditor
                      value={form.content_html}
                      onChange={(html) => setForm((prev) => ({ ...prev, content_html: html }))}
                    />
                  </div>
                </div>

                <aside className="admin-editor-sidebar">
                  <div className="admin-side-box">
                    <h3>Publishing &amp; Taxonomy</h3>
                    <label>
                      Status
                      <select
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value as CmsArticle['status'] })}
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="unpublished">Unpublished</option>
                      </select>
                    </label>

                    {form.status === 'scheduled' && (
                      <label>
                        Publish date &amp; time
                        <input
                          type="datetime-local"
                          value={form.scheduled_for ? form.scheduled_for.slice(0, 16) : ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              scheduled_for: e.target.value ? new Date(e.target.value).toISOString() : null,
                            })
                          }
                        />
                      </label>
                    )}

                    <label className="admin-checkbox-row">
                      <input
                        type="checkbox"
                        checked={form.featured}
                        onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                      />
                      <span>Mark as featured article</span>
                    </label>

                    <label>
                      Category
                      <select
                        value={form.category_id ?? ''}
                        onChange={(e) =>
                          setForm({ ...form, category_id: e.target.value ? Number(e.target.value) : null })
                        }
                      >
                        <option value="">Uncategorised</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Tags (comma separated)
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        placeholder="Architecture, Applied AI, Cloud"
                      />
                    </label>
                  </div>

                  <div className="admin-side-box">
                    <h3>Featured Image &amp; 16:9 Card Focal Framing</h3>
                    {form.featured_image_url && (
                      <div className="admin-focal-preview-wrap">
                        <div className="admin-focal-preview-box">
                          <img
                            src={form.featured_image_url}
                            alt={form.featured_image_alt || 'Featured 16:9 crop preview'}
                            style={{ objectPosition: form.featured_image_position || 'center center' }}
                          />
                        </div>
                        <small className="mono-text">16:9 card crop preview ({form.featured_image_position || 'center center'})</small>
                      </div>
                    )}
                    <label className="admin-upload-btn">
                      <Upload size={15} />
                      <span>{uploadingMedia ? 'Uploading...' : 'Upload Featured Image'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) uploadMediaFile(f, 'featured')
                          e.target.value = ''
                        }}
                      />
                    </label>
                    <label>
                      Image URL
                      <input
                        type="text"
                        value={form.featured_image_url}
                        onChange={(e) => setForm({ ...form, featured_image_url: e.target.value })}
                        placeholder="/uploads/..."
                      />
                    </label>
                    <div className="admin-focal-controls">
                      <span className="admin-focal-label">
                        <Crosshair size={13} aria-hidden="true" /> Subject Focal Point
                      </span>
                      <div className="admin-focal-presets">
                        {FOCAL_PRESETS.map((preset) => (
                          <button
                            key={preset.value}
                            type="button"
                            className={
                              (form.featured_image_position || 'center center') === preset.value
                                ? 'admin-focal-btn active'
                                : 'admin-focal-btn'
                            }
                            onClick={() => setForm({ ...form, featured_image_position: preset.value })}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      <div className="admin-focal-sliders">
                        <label>
                          Horizontal ({focalX}%)
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={focalX}
                            onChange={(e) =>
                              setForm({ ...form, featured_image_position: `${e.target.value}% ${focalY}%` })
                            }
                          />
                        </label>
                        <label>
                          Vertical ({focalY}%)
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={focalY}
                            onChange={(e) =>
                              setForm({ ...form, featured_image_position: `${focalX}% ${e.target.value}%` })
                            }
                          />
                        </label>
                      </div>
                    </div>
                    <label>
                      Alt text (descriptive summary, never filename)
                      <input
                        type="text"
                        value={form.featured_image_alt}
                        onChange={(e) => setForm({ ...form, featured_image_alt: e.target.value })}
                        placeholder="Describe what the visual depicts for screen readers"
                      />
                    </label>
                    <label>
                      Caption
                      <input
                        type="text"
                        value={form.featured_image_caption}
                        onChange={(e) => setForm({ ...form, featured_image_caption: e.target.value })}
                        placeholder="Optional image caption"
                      />
                    </label>
                  </div>

                  <div className="admin-side-box">
                    <h3>Author Attribution</h3>
                    <label>
                      Select Author Profile
                      <select
                        value={form.author_id ?? ''}
                        onChange={(e) => {
                          const selectedId = e.target.value ? Number(e.target.value) : null
                          const matched = authors.find((a) => a.id === selectedId)
                          if (matched) {
                            setForm({
                              ...form,
                              author_id: matched.id,
                              author_name: matched.name,
                              author_role: matched.designation,
                              author_avatar: matched.avatar_url,
                            })
                          } else {
                            setForm({ ...form, author_id: null })
                          }
                        }}
                      >
                        <option value="">Custom author attribution</option>
                        {authors.map((au) => (
                          <option key={au.id} value={au.id}>
                            {au.name} ({au.designation})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Author name
                      <input
                        type="text"
                        value={form.author_name}
                        onChange={(e) => setForm({ ...form, author_name: e.target.value })}
                      />
                    </label>
                    <label>
                      Author role
                      <input
                        type="text"
                        value={form.author_role}
                        onChange={(e) => setForm({ ...form, author_role: e.target.value })}
                      />
                    </label>
                  </div>

                  <ArticleSeoPanel
                    form={form}
                    onChange={setForm}
                    allArticles={articles}
                    editingId={editingId}
                    categoryName={categories.find((c) => c.id === form.category_id)?.name}
                    wordCount={liveWordCount}
                    readMinutes={liveReadMinutes}
                    tags={tagInput
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)}
                  />

                  {revisions.length > 0 && (
                    <div className="admin-side-box">
                      <h3>Revision History</h3>
                      <ul className="admin-revisions-list">
                        {revisions.map((rev) => (
                          <li key={rev.id}>
                            <span className="mono-text">{rev.status}</span>
                            <small>{new Date(rev.created_at).toLocaleString()}</small>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </aside>
              </section>
            )}

            {/* AUTHORS MANAGEMENT */}
            {activeTab === 'authors' && (
              <section className="admin-panel">
                <div className="admin-toolbar">
                  <div>
                    <h2 className="admin-panel-title">Editorial Authors &amp; Contributors</h2>
                    <p className="admin-panel-sub">
                      Manage author profiles, approved portrait photographs, biographies, expertise, and article attributions.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="ent-pill-primary"
                    onClick={() => {
                      setEditingAuthorId('new')
                      setAuthorForm(emptyAuthorDraft())
                      setFeedback('')
                      setErrorMsg('')
                    }}
                  >
                    <Plus size={16} /> New Author
                  </button>
                </div>

                {editingAuthorId !== null && (
                  <form className="admin-author-form" onSubmit={saveAuthorProfile}>
                    <div className="admin-author-form-head">
                      <h3>{editingAuthorId === 'new' ? 'Create Author Profile' : 'Edit Author Profile'}</h3>
                      <button type="button" className="admin-back-btn" onClick={() => setEditingAuthorId(null)}>
                        Cancel
                      </button>
                    </div>
                    <div className="admin-form-two-col">
                      <label>
                        Full Name
                        <input
                          type="text"
                          required
                          value={authorForm.name}
                          onChange={(e) => setAuthorForm({ ...authorForm, name: e.target.value })}
                          placeholder="Full name"
                        />
                      </label>
                      <label>
                        Job Title / Designation
                        <input
                          type="text"
                          value={authorForm.designation}
                          onChange={(e) => setAuthorForm({ ...authorForm, designation: e.target.value })}
                          placeholder="e.g. Co-Founder & CTO"
                        />
                      </label>
                    </div>

                    <div className="admin-form-two-col">
                      <label>
                        Profile Photograph URL
                        <div className="admin-avatar-input-row">
                          <input
                            type="text"
                            value={authorForm.avatar_url}
                            onChange={(e) => setAuthorForm({ ...authorForm, avatar_url: e.target.value })}
                            placeholder="/images/... or /uploads/..."
                          />
                          <label className="admin-upload-inline">
                            <Upload size={14} /> Upload
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              hidden
                              onChange={(e) => {
                                const f = e.target.files?.[0]
                                if (f) uploadMediaFile(f, 'author')
                                e.target.value = ''
                              }}
                            />
                          </label>
                        </div>
                      </label>
                      <label>
                        Areas of Expertise (comma separated)
                        <input
                          type="text"
                          value={authorForm.expertise}
                          onChange={(e) => setAuthorForm({ ...authorForm, expertise: e.target.value })}
                          placeholder="Applied AI, Software Architecture, Cloud"
                        />
                      </label>
                    </div>

                    <label>
                      Professional Biography
                      <textarea
                        rows={3}
                        value={authorForm.biography}
                        onChange={(e) => setAuthorForm({ ...authorForm, biography: e.target.value })}
                        placeholder="Verified biography shown on article pages..."
                      />
                    </label>

                    <label>
                      Professional Background &amp; Focus
                      <textarea
                        rows={2}
                        value={authorForm.background}
                        onChange={(e) => setAuthorForm({ ...authorForm, background: e.target.value })}
                        placeholder="Engineering focus and responsibilities..."
                      />
                    </label>

                    <div className="admin-form-two-col">
                      <label>
                        LinkedIn URL
                        <input
                          type="url"
                          value={authorForm.linkedin_url}
                          onChange={(e) => setAuthorForm({ ...authorForm, linkedin_url: e.target.value })}
                          placeholder="https://www.linkedin.com/in/..."
                        />
                      </label>
                      <label>
                        Website URL (Optional)
                        <input
                          type="url"
                          value={authorForm.website_url}
                          onChange={(e) => setAuthorForm({ ...authorForm, website_url: e.target.value })}
                          placeholder="https://..."
                        />
                      </label>
                    </div>

                    <div className="admin-form-two-col">
                      <label>
                        Display Order
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={authorForm.display_order ?? 100}
                          onChange={(e) =>
                            setAuthorForm({ ...authorForm, display_order: Math.max(1, Number(e.target.value) || 100) })
                          }
                        />
                      </label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, justifyContent: 'center' }}>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            style={{ width: 'auto', margin: 0 }}
                            checked={Boolean(authorForm.is_leadership)}
                            onChange={(e) => setAuthorForm({ ...authorForm, is_leadership: e.target.checked })}
                          />
                          <span>Show in &ldquo;The People Behind Zentaro&rdquo;</span>
                        </label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            style={{ width: 'auto', margin: 0 }}
                            checked={authorForm.is_visible === undefined ? true : Boolean(authorForm.is_visible)}
                            onChange={(e) => setAuthorForm({ ...authorForm, is_visible: e.target.checked })}
                          />
                          <span>Published &amp; Visible on Public Site</span>
                        </label>
                      </div>
                    </div>

                    <div className="admin-author-form-actions">
                      <button type="submit" className="ent-pill-primary" disabled={savingAuthor}>
                        {savingAuthor ? 'Saving...' : 'Save Author Profile'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="admin-authors-grid">
                  {authors.map((au) => (
                    <article className="admin-author-card" key={au.id}>
                      <div className="admin-author-card-top">
                        <img
                          src={au.avatar_url || '/images/zentaro-mark.webp'}
                          alt={au.name}
                          width="56"
                          height="56"
                        />
                        <div className="admin-author-card-head">
                          <strong>{au.name}</strong>
                          <small>{au.designation}</small>
                        </div>
                        <div className="admin-row-actions">
                          <button type="button" onClick={() => openEditAuthor(au)} title="Edit author" aria-label={`Edit ${au.name}`}>
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="danger"
                            onClick={() => deleteAuthorProfile(au.id)}
                            title="Delete author"
                            aria-label={`Delete ${au.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                      {au.biography && <p className="admin-author-bio">{au.biography}</p>}
                      {au.expertise && (
                        <div className="admin-author-expertise">
                          {au.expertise
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                            .map((exp) => (
                              <span key={exp} className="mono-badge">
                                {exp}
                              </span>
                            ))}
                        </div>
                      )}
                      <div className="admin-author-articles">
                        <span className="mono-text">
                          ARTICLES WRITTEN ({au.articles?.length ?? 0})
                        </span>
                        {au.articles && au.articles.length > 0 ? (
                          <ul>
                            {au.articles.map((art) => (
                              <li key={art.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab('articles')
                                    openEditArticle(art.id)
                                  }}
                                >
                                  {art.title}
                                </button>
                                <span className={`status-pill status-${art.status}`}>{art.status}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <small>No articles assigned yet.</small>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* MEDIA LIBRARY */}
            {activeTab === 'media' && (
              <section className="admin-panel">
                <div className="admin-media-upload-bar">
                  <input
                    type="text"
                    placeholder="Alt text for uploaded image"
                    value={mediaAlt}
                    onChange={(e) => setMediaAlt(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Optional caption"
                    value={mediaCaption}
                    onChange={(e) => setMediaCaption(e.target.value)}
                  />
                  <label className="ent-pill-primary">
                    <Upload size={15} />
                    <span>{uploadingMedia ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) uploadMediaFile(f)
                        e.target.value = ''
                      }}
                    />
                  </label>
                </div>

                <div className="admin-media-grid">
                  {media.map((item) => (
                    <article className="admin-media-card" key={item.id}>
                      <img src={item.url} alt={item.alt_text || item.original_name} />
                      <div className="admin-media-info">
                        <strong>{item.original_name}</strong>
                        <small className="mono-text">{Math.round(item.size_bytes / 1024)} KB</small>
                        <div className="admin-media-actions">
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(item.url)}
                          >
                            Copy URL
                          </button>
                          <button
                            type="button"
                            className="danger"
                            onClick={async () => {
                              await cmsApi.adminDeleteMedia(item.id)
                              await loadWorkspace()
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                  {media.length === 0 && <p className="admin-empty-cell">No uploaded media assets yet.</p>}
                </div>
              </section>
            )}

            {/* CATEGORIES */}
            {activeTab === 'categories' && (
              <section className="admin-panel">
                <form className="admin-cat-form" onSubmit={createCategory}>
                  <input
                    type="text"
                    required
                    placeholder="New category name"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Short description"
                    value={newCategoryDesc}
                    onChange={(e) => setNewCategoryDesc(e.target.value)}
                  />
                  <button type="submit" className="ent-pill-primary">
                    <Plus size={15} /> Add Category
                  </button>
                </form>

                <div className="admin-cat-list">
                  {categories.map((cat) => (
                    <div className="admin-cat-item" key={cat.id}>
                      <div>
                        <strong>{cat.name}</strong>
                        <p>{cat.description}</p>
                      </div>
                      <span className="mono-badge">{cat.article_count ?? 0} published</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ANALYTICS */}
            {activeTab === 'analytics' && (
              <AnalyticsWorkspace initialAnalytics={analytics} userRole={user.role} />
            )}

            {/* AI SEARCH VISIBILITY */}
            {activeTab === 'ai-visibility' && <AiVisibilityWorkspace userRole={user.role} />}

            {/* CAREERS & COLLABORATIONS */}
            {activeTab === 'careers' && <CareersWorkspace isAdmin={user.role === 'admin'} />}

            {/* ZENTARO ACADEMY */}
            {activeTab === 'academy' && <AcademyWorkspace isAdmin={user.role === 'admin'} />}

            {/* POLICIES & PRIVACY GOVERNANCE */}
            {activeTab === 'policies' && <PoliciesWorkspace userRole={user.role} />}
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
