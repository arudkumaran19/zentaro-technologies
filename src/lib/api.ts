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

export interface AnalyticsSummary {
  totalEvents: number
  last30DaysEvents: number
  enquiryCount: number
  byEvent: Array<{ event: string; count: number }>
  topPaths: Array<{ path: string; count: number }>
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
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...init?.headers,
    },
  })
  const contentType = response.headers.get('content-type') || ''
  if (!response.ok) {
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

  getPublicAuthor(slug: string) {
    return requestJson<{ author: CmsAuthor; articles: CmsArticle[] }>(`/api/authors/${encodeURIComponent(slug)}`)
  },

  getCategories() {
    return requestJson<{ categories: CmsCategory[] }>('/api/categories')
  },

  getTags() {
    return requestJson<{ tags: CmsTag[] }>('/api/tags')
  },

  getMe() {
    return requestJson<{ user: CmsUser | null }>('/api/auth/me')
  },

  login(email: string, password: string) {
    return requestJson<{ user: CmsUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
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

  adminGetAnalytics() {
    return requestJson<AnalyticsSummary>('/api/admin/analytics')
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
}
