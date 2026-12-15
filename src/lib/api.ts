export interface CmsTag {
  id: number
  name: string
  slug: string
}

export interface CmsCategory {
  id: number
  name: string
  slug: string
  description: string
  article_count?: number
}

export interface GalleryItem {
  url: string
  alt: string
  caption: string
}

export interface CmsAuthor {
  id: number
  name: string
  slug: string
  designation: string
  avatar_url: string
  biography: string
  expertise: string
  background: string
  linkedin_url: string
  website_url: string
  is_leadership?: number | boolean
  display_order?: number
  is_visible?: number | boolean
  article_count?: number
  articles?: Array<{ id: number; title: string; slug: string; status: string }>
}

export interface CmsArticle {
  id: number
  title: string
  slug: string
  excerpt: string
  content_html: string
  status: 'draft' | 'published' | 'scheduled' | 'unpublished'
  featured: boolean
  featured_image_url: string
  featured_image_alt: string
  featured_image_caption: string
  featured_image_position: string
  gallery: GalleryItem[]
  category_id: number | null
  category_name: string | null
  category_slug: string | null
  tags: CmsTag[]
  author_id: number | null
  author_name: string
  author_role: string
  author_avatar: string
  author?: CmsAuthor | null
  word_count: number
  reading_time_minutes: number
  seo_title: string
  seo_description: string
  canonical_url: string
  focus_keyword?: string
  secondary_keywords?: string
  og_title?: string
  og_description?: string
  published_at: string | null
  scheduled_for: string | null
  created_at: string
  updated_at: string
}

export interface CmsMediaItem {
  id: number
  filename: string
  original_name: string
  mime_type: string
  size_bytes: number
  url: string
  alt_text: string
  caption: string
  uploaded_by: string
  created_at: string
}

export interface CmsUser {
  id: number
  email: string
  name: string
  role: string
}

export interface AiVisibilityCheckRow {
  id: number
  platform: string
  question: string
  checkedAt: string
  mentioned: boolean
  websiteCited: boolean
  competitors: string
  descriptionAccuracy: string
  sourceUrls: string
  notes: string
  recordedBy: string
  createdAt: string
}

export interface AiVisibilityCheckPayload {
  platform:
    | 'ChatGPT Search'
    | 'Google Gemini'
    | 'Google AI Overviews'
    | 'Perplexity'
    | 'Microsoft Copilot'
    | 'Claude'
    | 'Other'
  question: string
  checkedAt?: string
  mentioned: boolean
  websiteCited: boolean
  competitors?: string
  descriptionAccuracy: 'accurate' | 'partial' | 'outdated' | 'not_mentioned' | 'not_applicable'
  sourceUrls?: string
  notes?: string
}

export interface SearchConsoleMetricRow {
  id: number
  snapshotDate: string
  query: string
  queryType: string
  pagePath: string
  impressions: number
  clicks: number
  avgPosition: number
  source: string
  createdAt: string
}

export interface SearchMetricInputRow {
  snapshotDate?: string
  query: string
  queryType: 'branded' | 'non_branded'
  pagePath: string
  impressions: number
  clicks: number
  avgPosition: number
  source?: 'gsc_manual' | 'gsc_csv' | 'bing_manual' | 'bing_csv'
}

export interface IndexingStatusResponse {
  origin: string
  sitemapUrl: string
  googleVerified: boolean
  bingVerified: boolean
  indexNowConfigured: boolean
  urlCount: number
  priorityUrls: string[]
}

export interface AiVisibilitySummary {
  generatedAt: string
  windowDays: number
  overview: {
    aiReferralSessions: number
    aiConvertedSessions: number
    crawlerHits: number
    markdownCrawlerHits?: number
    htmlCrawlerHits?: number
    crawlerErrorHits?: number
    indexedPublicUrls: number
    publishedArticlesCount: number
    authorProfilesCount: number
    sampledChecksCount: number
    sampledMentionRatePct: number
    sampledCitationRatePct: number
    gscImpressions: number
    gscClicks: number
    gscBrandedClicks: number
    gscNonBrandedClicks: number
  }
  aiReferrers: Array<{
    referrerDomain: string
    sessions: number
    enquiries: number
    avgEngagedSec: number
  }>
  aiLandingPages: Array<{
    entryPath: string
    sessions: number
    enquiries: number
  }>
  crawlerSummary: Array<{
    botName: string
    botCategory: string
    botRole?: string
    hits: number
    markdownHits?: number
    lastSeenAt: string
  }>
  topCrawledUrls?: Array<{
    path: string
    hits: number
    markdownHits: number
    htmlHits: number
  }>
  recentCrawlers: Array<{
    id: number
    botName: string
    botCategory: string
    botRole?: string
    representation?: string
    verificationMethod?: string
    path: string
    statusCode: number
    createdAt: string
  }>
  checks: AiVisibilityCheckRow[]
  platformSummary: Array<{
    platform: string
    checks: number
    mentions: number
    citations: number
  }>
  searchMetrics: SearchConsoleMetricRow[]
  searchTotals: {
    brandedImpressions: number
    brandedClicks: number
    nonBrandedImpressions: number
    nonBrandedClicks: number
  }
}

export interface AnalyticsFiltersQuery {
  range?: 'today' | '7d' | '30d' | '90d' | 'all'
  path?: string
  capability?: string
  device?: string
  country?: string
  channel?: string
}

export interface ReplayFrame {
  t: number
  type: 'nav' | 'scroll' | 'click' | 'rage_click' | 'dead_click' | 'hover' | 'section' | 'form_stage' | 'resize' | 'error'
  path: string
  section: string
  label: string
  scrollY: number
  maxScrollY: number
  viewportW: number
  viewportH: number
  xPct: number | null
  yPct: number | null
  durationMs: number
}

export interface AnalyticsReplayMeta {
  sessionId: string
  frameCount: number
  updatedAt: string
  entryPath: string
  exitPath: string
  deviceType: string
  browser: string
  country: string
  geoSource: string
  channel: string
  engagedMs: number
  maxScrollPct: number
  converted: number
  abandonedEnquiry: number
  startedAt: string
}

export interface AnalyticsSettings {
  sessionReplayEnabled: boolean
  collectHeatmaps: boolean
  retentionDays: number
  updatedBy: string
  updatedAt: string
}

export interface AdminAuditLogRow {
  id: number
  user_id: number | null
  user_email: string
  action: string
  resource_type: string
  resource_id: string
  details: string
  created_at: string
}

export interface AnalyticsSummary {
  totalEvents: number
  last30DaysEvents: number
  enquiryCount: number
  byEvent: Array<{ event: string; count: number }>
  topPaths: Array<{ path: string; count: number; sessions?: number; avgSeconds?: number | null }>
  filters?: AnalyticsFiltersQuery
  filterOptions?: {
    paths: string[]
    countries: string[]
    channels: string[]
  }
  overview?: {
    liveActive5m: number
    visitorsToday: number
    sessionsToday: number
    totalSessions: number
    uniqueVisitors: number
    newVisitors: number
    returningVisitors: number
    engagementRate: number
    avgEngagedSeconds: number
    avgScrollPct: number
    convertedSessions: number
    abandonedSessions: number
    conversionRate: number
    filteredEventsCount: number
    trendsDaily: Array<{ day: string; sessions: number; visitors: number; conversions: number }>
    pageViewsOnly: Array<{ path: string; count: number; uniqueSessions: number }>
    entryPages: Array<{ path: string; count: number }>
    exitPages: Array<{ path: string; count: number }>
  }
  visitors?: {
    countries: Array<{ country: string; region: string; city: string; geoSource: string; sessions: number; visitors: number }>
    devices: Array<{ label: string; count: number; avgSeconds: number | null; conversions: number }>
    browsers: Array<{ label: string; count: number }>
    operatingSystems: Array<{ label: string; count: number }>
    screens: Array<{ label: string; count: number }>
    languages: Array<{ label: string; count: number }>
    networks: Array<{ label: string; count: number }>
    channels: Array<{ label: string; sessions: number; visitors: number; conversions: number }>
    referrers: Array<{ domain: string; sessions: number }>
    campaigns: Array<{ source: string; medium: string; campaign: string; sessions: number; conversions: number }>
  }
  behaviour?: {
    scrollDepthDistribution: Array<{ bucket: string; count: number }>
    topSections: Array<{ section: string; views: number; totalSeconds: number; avgSeconds: number }>
    clickedElements: Array<{ element: string; path: string; clicks: number; deadClicks: number; rageClicks: number }>
    frictionElements: Array<{ element: string; path: string; deadClicks: number; rageClicks: number }>
    hesitantCtas: Array<{ element: string; path: string; count: number; avgHoverSec: number | null }>
    searchQueries: Array<{ query: string; count: number }>
    externalAndDownloads: Array<{ event: string; target: string; path: string; count: number }>
    navTransitions: Array<{ transition: string; count: number }>
    heatmap: {
      path: string
      viewport: string
      cells: Array<{ gx: number; gy: number; kind: string; hits: number }>
      availablePages: Array<{ path: string; totalHits: number }>
    }
  }
  capabilities?: Array<{
    slug: string
    name: string
    pageViews: number
    explorations: number
    ctaClicks: number
    sessions: number
    avgDwellSec: number
    repeatVisitors: number
    contactReached: number
    enquiriesCount: number
  }>
  insightsContent?: {
    articles: Array<{
      id: number
      slug: string
      title: string
      authorName: string
      categoryName: string
      views: number
      completions: number
      relatedClicks: number
      avgReadSec: number
      peakScrollPct: number
    }>
    authors: Array<{ author: string; articles: number; views: number; completions: number }>
    categories: Array<{ category: string; articles: number; views: number; completions: number }>
  }
  conversions?: {
    ctaClicks: number
    formStarts: number
    validationErrors: number
    formAbandons: number
    formSubmissions: number
    validationByField: Array<{ field: string; count: number }>
    conversionPaths: Array<{ journey: string; channel: string; country: string }>
    enquiryByService: Array<{ service: string; count: number }>
  }
  replays?: AnalyticsReplayMeta[]
  intelligence?: Array<{
    id: string
    category: string
    severity: 'positive' | 'attention' | 'info'
    basis: 'measured' | 'pattern'
    title: string
    finding: string
    recommendation: string
  }>
  settings?: AnalyticsSettings
}

export interface ArticleRevision {
  id: number
  title: string
  status: string
  edited_by: string
  created_at: string
}

export interface ArticlePayload {
  title: string
  slug: string
  excerpt: string
  content_html: string
  status: 'draft' | 'published' | 'scheduled' | 'unpublished'
  featured: boolean
  featured_image_url: string
  featured_image_alt: string
  featured_image_caption: string
  featured_image_position: string
  gallery: GalleryItem[]
  category_id: number | null
  tags: string[]
  author_id: number | null
  author_name: string
  author_role: string
  author_avatar: string
  seo_title: string
  seo_description: string
  canonical_url: string
  focus_keyword?: string
  secondary_keywords?: string
  og_title?: string
  og_description?: string
  published_at: string | null
  scheduled_for: string | null
}

export interface AuthorPayload {
  name: string
  designation: string
  avatar_url: string
  biography: string
  expertise: string
  background: string
  linkedin_url: string
  website_url: string
  is_leadership?: boolean
  display_order?: number
  is_visible?: boolean
}

export interface LegalPolicySection {
  id: string
  heading: string
  paragraphs: string[]
  bullets?: string[]
  ctaTarget?: 'preferences' | 'privacy-form' | 'cookies-page'
}

export interface CookieInventoryApiItem {
  id: number
  name: string
  provider: string
  purpose: string
  category: 'Strictly Necessary' | 'Functional' | 'Analytics & Performance' | 'Advertising & Targeting'
  storage_type: string
  duration: string
  domain: string
  consent_requirement: string
  is_first_party: number
  is_persistent: number
  is_active: number
  sort_order: number
  updated_by?: string
  updated_at?: string
}

export interface PublicLegalPolicy {
  slug: string
  title: string
  version: string
  effectiveDate: string
  lastUpdatedDate: string
  status: string
  isPreview: boolean
  summaryNotice: string
  sections: LegalPolicySection[]
  publishedAt: string
  updatedAt: string
}

export interface AdminLegalPolicy {
  id: number
  slug: string
  title: string
  version: string
  effectiveDate: string
  lastUpdatedDate: string
  status: string
  summaryNotice: string
  publishedSections: LegalPolicySection[]
  draftTitle: string
  draftVersion: string
  draftEffectiveDate: string
  draftLastUpdatedDate: string
  draftSummaryNotice: string
  draftSections: LegalPolicySection[]
  hasUnpublishedDraft: boolean
  updatedBy: string
  publishedAt: string
  updatedAt: string
}

export interface LegalPolicyRevision {
  id: number
  policy_slug: string
  version: string
  title: string
  effective_date: string
  last_updated_date: string
  summary_notice: string
  change_note: string
  published_by: string
  created_at: string
}

export interface ConsentConfigResponse {
  policyVersion: string
  lastUpdatedDate: string
  consentRenewalDays: number
  cookieInventory: CookieInventoryApiItem[]
}

export interface AdminEnquiryRow {
  id: number
  reference_code?: string
  name: string
  email: string
  company: string
  company_website: string
  industry: string
  service: string
  budget: string
  timeline: string
  preferred_contact: string
  contact_number: string
  description: string
  source_page?: string
  source_context?: string
  email_delivery_status?: string
  delivered_at?: string | null
  created_at: string
}

export interface CareerOpportunity {
  id: number
  title: string
  slug: string
  department: string
  employmentType: string
  location: string
  experienceLevel: string
  summary: string
  responsibilities: string[]
  requirements: string[]
  status?: 'draft' | 'open' | 'closed'
  displayOrder?: number
  createdAt?: string
  updatedAt?: string
}

export interface CareerApplicationRow {
  id: number
  reference_code: string
  opportunity_id: number | null
  full_name: string
  email: string
  phone: string
  area_of_interest: string
  experience_level: string
  linkedin_url: string
  cv_original_name: string
  cv_mime_type: string
  cv_size_bytes: number
  cover_letter: string
  status: 'new' | 'reviewing' | 'shortlisted' | 'archived' | 'rejected'
  internal_notes: string
  email_delivery_status: string
  source_page: string
  created_at: string
  updated_at: string
}

export interface CollaborationEnquiryRow {
  id: number
  reference_code: string
  contact_name: string
  organisation: string
  business_email: string
  category: string
  website_or_profile: string
  proposal: string
  status: 'new' | 'reviewing' | 'active' | 'archived'
  internal_notes: string
  email_delivery_status: string
  source_page: string
  created_at: string
  updated_at: string
}

export interface AdminPrivacyRequestRow {
  id: number
  request_type: string
  name: string
  email: string
  company: string
  jurisdiction: string
  details: string
  status: 'open' | 'in_review' | 'completed' | 'declined'
  created_at: string
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const isPrivateApi = url.startsWith('/api/admin') || url.startsWith('/api/auth')
  const response = await fetch(url, {
    credentials: 'include',
    ...(isPrivateApi ? { cache: 'no-store' as RequestCache } : {}),
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...init?.headers,
    },
  })
  const contentType = response.headers.get('content-type') || ''
  if (!response.ok) {
    if (response.status === 401 && url.startsWith('/api/admin') && unauthorizedHandler) {
      unauthorizedHandler()
    }
    const errPayload = contentType.includes('application/json')
      ? await response.json().catch(() => ({}))
      : {}
    throw new ApiError(
      (errPayload as { error?: string }).error || `Request failed (${response.status})`,
      response.status,
    )
  }
  if (!contentType.includes('application/json')) {
    throw new ApiError('Unexpected non-JSON API response', response.status)
  }
  return (await response.json()) as T
}

export interface CmsSessionInfo {
  id: number
  rememberMe: boolean
  expiresAt: string
  lastActiveAt: string
  idleTimeoutMs: number
  idleRemainingMs: number
}

export interface ActiveSessionRecord {
  id: number
  rememberMe: boolean
  expiresAt: string
  lastActiveAt: string
  idleTimeoutMs: number
  userAgent: string
  ipAddress: string
  createdAt: string
  isCurrent: boolean
}

export const cmsApi = {
  getPublicArticles(params?: { search?: string; category?: string; tag?: string; author?: string; limit?: number }) {
    const query = new URLSearchParams()
    if (params?.search) query.set('search', params.search)
    if (params?.category && params.category !== 'all') query.set('category', params.category)
    if (params?.tag) query.set('tag', params.tag)
    if (params?.author) query.set('author', params.author)
    if (params?.limit) query.set('limit', String(params.limit))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return requestJson<{ articles: CmsArticle[] }>(`/api/articles${suffix}`)
  },

  getPublicArticle(slug: string, preview = false) {
    const suffix = preview ? '?preview=1' : ''
    return requestJson<{ article: CmsArticle; related: CmsArticle[]; moreByAuthor: CmsArticle[] }>(
      `/api/articles/${encodeURIComponent(slug)}${suffix}`,
    )
  },

  getPublicAuthors() {
    return requestJson<{ authors: CmsAuthor[] }>('/api/authors')
  },

  getPublicLeadership() {
    return requestJson<{ leadership: CmsAuthor[] }>('/api/leadership')
  },

  getPublicAuthor(slug: string) {
    return requestJson<{ author: CmsAuthor; articles: CmsArticle[] }>(`/api/authors/${encodeURIComponent(slug)}`)
  },

  getCategories() {
    return requestJson<{ categories: CmsCategory[] }>('/api/categories')
  },

  getTags() {
    return requestJson<{ tags: CmsTag[] }>('/api/tags')
  },

  getPublicPolicies() {
    return requestJson<{ policies: Array<Record<string, unknown>> }>('/api/policies')
  },

  getPublicPolicy(slug: string, preview = false) {
    const suffix = preview ? '?preview=1' : ''
    return requestJson<{ policy: PublicLegalPolicy; cookieInventory?: CookieInventoryApiItem[] }>(
      `/api/policies/${encodeURIComponent(slug)}${suffix}`,
    )
  },

  getConsentConfig() {
    return requestJson<ConsentConfigResponse>('/api/consent-config')
  },

  getMe() {
    return requestJson<{ user: CmsUser | null; session?: CmsSessionInfo | null }>('/api/auth/me')
  },

  login(email: string, password: string, rememberMe = false) {
    return requestJson<{ user: CmsUser; session?: CmsSessionInfo }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, rememberMe }),
    })
  },

  heartbeat() {
    return requestJson<{ ok: boolean; session: CmsSessionInfo }>('/api/auth/heartbeat', {
      method: 'POST',
    })
  },

  getSessions() {
    return requestJson<{ sessions: ActiveSessionRecord[] }>('/api/auth/sessions')
  },

  revokeSession(id: number) {
    return requestJson<{ ok: boolean; revokedCurrent: boolean }>(`/api/auth/sessions/${id}`, {
      method: 'DELETE',
    })
  },

  logoutOtherSessions() {
    return requestJson<{ ok: boolean; revokedCount: number }>('/api/auth/logout-others', {
      method: 'POST',
    })
  },

  logout() {
    return requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
  },

  adminGetArticles(params?: { status?: string; search?: string; category?: string }) {
    const query = new URLSearchParams()
    if (params?.status) query.set('status', params.status)
    if (params?.search) query.set('search', params.search)
    if (params?.category) query.set('category', params.category)
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return requestJson<{ articles: CmsArticle[] }>(`/api/admin/articles${suffix}`)
  },

  adminGetArticle(id: number) {
    return requestJson<{ article: CmsArticle; revisions: ArticleRevision[] }>(`/api/admin/articles/${id}`)
  },

  adminCreateArticle(data: ArticlePayload) {
    return requestJson<{ article: CmsArticle }>('/api/admin/articles', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  adminUpdateArticle(id: number, data: ArticlePayload) {
    return requestJson<{ article: CmsArticle }>(`/api/admin/articles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  adminSetStatus(id: number, status: CmsArticle['status']) {
    return requestJson<{ ok: boolean; status: CmsArticle['status']; published_at: string | null }>(
      `/api/admin/articles/${id}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    )
  },

  adminDeleteArticle(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/articles/${id}`, { method: 'DELETE' })
  },

  adminCreateCategory(name: string, description = '') {
    return requestJson<{ category: CmsCategory }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    })
  },

  adminGetMedia() {
    return requestJson<{ media: CmsMediaItem[] }>('/api/admin/media')
  },

  adminUploadMedia(file: File, altText = '', caption = '') {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('alt_text', altText)
    formData.append('caption', caption)
    return requestJson<{ media: CmsMediaItem }>('/api/admin/media', {
      method: 'POST',
      body: formData,
    })
  },

  adminDeleteMedia(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/media/${id}`, { method: 'DELETE' })
  },

  adminGetAuthors() {
    return requestJson<{ authors: CmsAuthor[] }>('/api/admin/authors')
  },

  adminCreateAuthor(data: AuthorPayload) {
    return requestJson<{ author: CmsAuthor }>('/api/admin/authors', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  adminUpdateAuthor(id: number, data: AuthorPayload) {
    return requestJson<{ author: CmsAuthor }>(`/api/admin/authors/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  adminDeleteAuthor(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/authors/${id}`, { method: 'DELETE' })
  },

  adminGetAnalytics(filters?: AnalyticsFiltersQuery) {
    const query = new URLSearchParams()
    if (filters?.range) query.set('range', filters.range)
    if (filters?.path && filters.path !== 'all') query.set('path', filters.path)
    if (filters?.capability && filters.capability !== 'all') query.set('capability', filters.capability)
    if (filters?.device && filters.device !== 'all') query.set('device', filters.device)
    if (filters?.country && filters.country !== 'all') query.set('country', filters.country)
    if (filters?.channel && filters.channel !== 'all') query.set('channel', filters.channel)
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return requestJson<AnalyticsSummary>(`/api/admin/analytics${suffix}`)
  },

  adminGetReplay(sessionId: string) {
    return requestJson<{ session: Record<string, unknown>; frames: ReplayFrame[] }>(
      `/api/admin/analytics/replays/${encodeURIComponent(sessionId)}`,
    )
  },

  adminUpdateAnalyticsSettings(payload: Partial<Pick<AnalyticsSettings, 'sessionReplayEnabled' | 'collectHeatmaps' | 'retentionDays'>>) {
    return requestJson<{ settings: AnalyticsSettings; prunedRecords: number }>('/api/admin/analytics/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  adminPurgeAnalytics(scope: 'expired' | 'replays' | 'all') {
    return requestJson<{ ok: boolean; deletedRecords: number }>('/api/admin/analytics/purge', {
      method: 'POST',
      body: JSON.stringify({ scope }),
    })
  },

  adminGetAuditLogs() {
    return requestJson<{ logs: AdminAuditLogRow[] }>('/api/admin/audit-logs')
  },

  adminGetAiVisibility(days = 30) {
    return requestJson<AiVisibilitySummary>(`/api/admin/ai-visibility?days=${encodeURIComponent(String(days))}`)
  },

  adminCreateAiVisibilityCheck(payload: AiVisibilityCheckPayload) {
    return requestJson<{ id: number; ok: boolean }>('/api/admin/ai-visibility/checks', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  adminDeleteAiVisibilityCheck(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/ai-visibility/checks/${id}`, {
      method: 'DELETE',
    })
  },

  adminRecordSearchMetrics(rows: SearchMetricInputRow[]) {
    return requestJson<{ ok: boolean; inserted: number }>('/api/admin/ai-visibility/search-metrics', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    })
  },

  adminGetIndexingStatus() {
    return requestJson<IndexingStatusResponse>('/api/admin/ai-visibility/indexing-status')
  },

  adminTriggerIndexNow() {
    return requestJson<{
      ok: boolean
      configured: boolean
      status?: number
      submittedCount?: number
      message: string
      urls: string[]
    }>('/api/admin/ai-visibility/indexnow', {
      method: 'POST',
    })
  },

  submitPrivacyRequest(payload: {
    requestType: 'access' | 'correction' | 'deletion' | 'consent_withdrawal' | 'complaint' | 'general_enquiry'
    name: string
    email: string
    company?: string
    jurisdiction?: string
    details: string
    hp_reference?: string
    website?: string
    submittedAfterMs: number
  }) {
    return requestJson<{ id: number; reference: string; message: string }>('/api/privacy-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  adminGetEnquiries() {
    return requestJson<{ enquiries: AdminEnquiryRow[] }>('/api/admin/enquiries')
  },

  adminDeleteEnquiry(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/enquiries/${id}`, { method: 'DELETE' })
  },

  adminGetPrivacyRequests() {
    return requestJson<{ privacyRequests: AdminPrivacyRequestRow[] }>('/api/admin/privacy-requests')
  },

  adminUpdatePrivacyRequest(id: number, status: AdminPrivacyRequestRow['status']) {
    return requestJson<{ ok: boolean; id: number; status: AdminPrivacyRequestRow['status'] }>(
      `/api/admin/privacy-requests/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    )
  },

  adminDeletePrivacyRequest(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/privacy-requests/${id}`, { method: 'DELETE' })
  },

  adminGetPolicies() {
    return requestJson<{ policies: AdminLegalPolicy[] }>('/api/admin/policies')
  },

  adminGetPolicyRevisions(slug: string) {
    return requestJson<{ revisions: LegalPolicyRevision[] }>(
      `/api/admin/policies/${encodeURIComponent(slug)}/revisions`,
    )
  },

  adminUpdatePolicy(
    slug: string,
    payload: {
      title: string
      version: string
      effectiveDate: string
      lastUpdatedDate: string
      summaryNotice: string
      sections: LegalPolicySection[]
    },
  ) {
    return requestJson<{ ok: boolean; slug: string; hasUnpublishedDraft: boolean }>(
      `/api/admin/policies/${encodeURIComponent(slug)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    )
  },

  adminPublishPolicy(slug: string, changeNote?: string) {
    return requestJson<{ ok: boolean; slug: string; version: string }>(
      `/api/admin/policies/${encodeURIComponent(slug)}/publish`,
      {
        method: 'POST',
        body: JSON.stringify({ changeNote: changeNote || 'Published policy update' }),
      },
    )
  },

  adminGetCookieInventory() {
    return requestJson<{ items: CookieInventoryApiItem[] }>('/api/admin/cookie-inventory')
  },

  adminCreateCookieItem(payload: {
    name: string
    provider: string
    purpose: string
    category: CookieInventoryApiItem['category']
    storageType: string
    duration: string
    domain?: string
    consentRequirement: string
    isFirstParty: boolean
    isPersistent: boolean
    isActive: boolean
    sortOrder: number
  }) {
    return requestJson<{ item: CookieInventoryApiItem }>('/api/admin/cookie-inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  adminUpdateCookieItem(
    id: number,
    payload: {
      name: string
      provider: string
      purpose: string
      category: CookieInventoryApiItem['category']
      storageType: string
      duration: string
      domain?: string
      consentRequirement: string
      isFirstParty: boolean
      isPersistent: boolean
      isActive: boolean
      sortOrder: number
    },
  ) {
    return requestJson<{ item: CookieInventoryApiItem }>(`/api/admin/cookie-inventory/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  adminDeleteCookieItem(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/cookie-inventory/${id}`, {
      method: 'DELETE',
    })
  },

  getPublicOpportunities() {
    return requestJson<{ opportunities: CareerOpportunity[] }>('/api/careers/opportunities')
  },

  submitCareerApplication(formData: FormData) {
    return requestJson<{
      id: number
      referenceCode: string
      emailDelivered: boolean
      acknowledgementSent: boolean
      message: string
    }>('/api/careers/apply', {
      method: 'POST',
      body: formData,
    })
  },

  submitCollaborationEnquiry(payload: {
    contactName: string
    organisation: string
    businessEmail: string
    category: string
    websiteOrProfile?: string
    proposal: string
    consentAccepted: boolean
    sourcePage?: string
    hp_company_ref?: string
    submittedAfterMs: number
  }) {
    return requestJson<{
      id: number
      referenceCode: string
      emailDelivered: boolean
      acknowledgementSent: boolean
      message: string
    }>('/api/collaborations', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  adminGetOpportunities() {
    return requestJson<{ opportunities: CareerOpportunity[] }>('/api/admin/careers/opportunities')
  },

  adminCreateOpportunity(payload: {
    title: string
    department: string
    employmentType: string
    location: string
    experienceLevel: string
    summary: string
    responsibilities: string[]
    requirements: string[]
    status: 'draft' | 'open' | 'closed'
    displayOrder: number
  }) {
    return requestJson<{ id: number; slug: string }>('/api/admin/careers/opportunities', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  adminUpdateOpportunity(
    id: number,
    payload: {
      title: string
      department: string
      employmentType: string
      location: string
      experienceLevel: string
      summary: string
      responsibilities: string[]
      requirements: string[]
      status: 'draft' | 'open' | 'closed'
      displayOrder: number
    },
  ) {
    return requestJson<{ ok: boolean }>(`/api/admin/careers/opportunities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  adminDeleteOpportunity(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/careers/opportunities/${id}`, { method: 'DELETE' })
  },

  adminGetCareerApplications() {
    return requestJson<{ applications: CareerApplicationRow[] }>('/api/admin/careers/applications')
  },

  adminUpdateCareerApplication(
    id: number,
    payload: { status: CareerApplicationRow['status']; internalNotes: string },
  ) {
    return requestJson<{ ok: boolean }>(`/api/admin/careers/applications/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  adminDeleteCareerApplication(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/careers/applications/${id}`, { method: 'DELETE' })
  },

  adminGetCollaborations() {
    return requestJson<{ collaborations: CollaborationEnquiryRow[] }>('/api/admin/careers/collaborations')
  },

  adminUpdateCollaboration(
    id: number,
    payload: { status: CollaborationEnquiryRow['status']; internalNotes: string },
  ) {
    return requestJson<{ ok: boolean }>(`/api/admin/careers/collaborations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  adminDeleteCollaboration(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/careers/collaborations/${id}`, { method: 'DELETE' })
  },

  getAcademyCatalog() {
    return requestJson<AcademyCatalogResponse>('/api/academy/catalog')
  },

  submitAcademyLaunchInterest(payload: {
    fullName: string
    email: string
    areaOfInterest: string
    learnerCategory: 'student' | 'professional' | 'organisation'
    consentLaunchUpdates: boolean
    website?: string
    sourcePage?: string
  }) {
    return requestJson<{
      ok: boolean
      referenceCode: string
      emailSent: boolean
      message: string
    }>('/api/academy/launch-interest', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  submitImpactInterest(payload: {
    fullName: string
    email: string
    areaOfInterest:
      | 'volunteering'
      | 'educational-collaboration'
      | 'nonprofit-partnerships'
      | 'community-initiatives'
      | 'general-enquiries'
    organisation?: string
    message?: string
    consentUpdates: true
    website?: string
    sourcePage?: string
  }) {
    return requestJson<{
      ok: boolean
      referenceCode: string
      emailSent: boolean
      message: string
    }>('/api/impact/interest', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  adminGetAcademyOverview() {
    return requestJson<{
      categories: Array<{
        id: number
        slug: string
        name: string
        description: string
        icon_name: string
        sort_order: number
        is_visible: number
      }>
      courses: Array<{
        id: number
        category_id: number
        category_name: string
        category_slug: string
        slug: string
        title: string
        short_description: string
        skill_level: string
        intended_audience: string
        learningTopics: string[]
        deliveryModes: string[]
        syllabus_note: string
        status: 'coming_soon' | 'draft' | 'archived'
        is_visible: number
        sort_order: number
      }>
      announcements: Array<{
        id: number
        title: string
        body: string
        badge_label: string
        is_published: number
        published_at: string | null
      }>
      launchInterest: AcademyLaunchInterestRow[]
      interestSummary: { total: number; new_count: number }
    }>('/api/admin/academy/overview')
  },

  adminCreateAcademyCourse(payload: {
    categoryId: number
    slug: string
    title: string
    shortDescription: string
    skillLevel: string
    intendedAudience: string
    learningTopics: string[]
    deliveryModes: Array<'self_paced' | 'instructor_paced'>
    syllabusNote?: string
    status: 'coming_soon' | 'draft' | 'archived'
    isVisible: boolean
    sortOrder: number
  }) {
    return requestJson<{ course: Record<string, unknown> }>('/api/admin/academy/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  adminUpdateAcademyCourse(
    id: number,
    payload: {
      categoryId: number
      slug: string
      title: string
      shortDescription: string
      skillLevel: string
      intendedAudience: string
      learningTopics: string[]
      deliveryModes: Array<'self_paced' | 'instructor_paced'>
      syllabusNote?: string
      status: 'coming_soon' | 'draft' | 'archived'
      isVisible: boolean
      sortOrder: number
    },
  ) {
    return requestJson<{ course: Record<string, unknown> }>(`/api/admin/academy/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  adminDeleteAcademyCourse(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/academy/courses/${id}`, { method: 'DELETE' })
  },

  adminUpdateAcademyCategory(
    id: number,
    payload: {
      slug: string
      name: string
      description: string
      iconName: string
      sortOrder: number
      isVisible: boolean
    },
  ) {
    return requestJson<{ category: Record<string, unknown> }>(`/api/admin/academy/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  adminCreateAcademyAnnouncement(payload: {
    title: string
    body: string
    badgeLabel: string
    isPublished: boolean
  }) {
    return requestJson<{ announcement: Record<string, unknown> }>('/api/admin/academy/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  adminUpdateAcademyAnnouncement(
    id: number,
    payload: {
      title: string
      body: string
      badgeLabel: string
      isPublished: boolean
    },
  ) {
    return requestJson<{ announcement: Record<string, unknown> }>(`/api/admin/academy/announcements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  adminDeleteAcademyAnnouncement(id: number) {
    return requestJson<{ ok: boolean }>(`/api/admin/academy/announcements/${id}`, { method: 'DELETE' })
  },

  adminUpdateAcademyLaunchInterestStatus(id: number, status: 'new' | 'reviewed' | 'archived') {
    return requestJson<{ item: AcademyLaunchInterestRow }>(`/api/admin/academy/launch-interest/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
  },
}

export interface AcademyCategory {
  id: number
  slug: string
  name: string
  description: string
  icon_name: string
  sort_order: number
}

export interface AcademyCourse {
  id: number
  categoryId: number
  categorySlug: string
  categoryName: string
  slug: string
  title: string
  shortDescription: string
  skillLevel: string
  intendedAudience: string
  learningTopics: string[]
  deliveryModes: string[]
  syllabusNote: string
  status: 'coming_soon'
  sortOrder: number
}

export interface AcademyAnnouncement {
  id: number
  title: string
  body: string
  badge_label: string
  published_at: string | null
}

export interface AcademyCatalogResponse {
  preLaunch: boolean
  categories: AcademyCategory[]
  courses: AcademyCourse[]
  announcements: AcademyAnnouncement[]
}

export interface AcademyLaunchInterestRow {
  id: number
  full_name: string
  email: string
  area_of_interest: string
  learner_category: 'student' | 'professional' | 'organisation'
  consent_launch_updates: number
  reference_code: string
  email_delivery_status: string
  status: 'new' | 'reviewed' | 'archived'
  created_at: string
}
