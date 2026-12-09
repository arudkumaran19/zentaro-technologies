import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { serverConfig } from '../config.ts'
import { db, getAnalyticsSettings, pruneExpiredAnalytics, recordAdminAudit } from '../db.ts'
import { buildAiVisibilityData, buildAnalyticsWorkspaceData } from '../intelligence.ts'
import { requireAdmin, requireRole, type AuthedRequest } from '../middleware.ts'
import {
  countWords,
  estimateReadingTimeMinutes,
  sanitizeRichText,
  slugify,
  verifyImageMagicBytes,
} from '../security.ts'
import { ARTICLE_SELECT_SQL, attachTags, type ArticleRow, type AuthorRecord } from './public.ts'

const router = Router()
router.use(requireAdmin)

const ALLOWED_MIME = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/avif', '.avif'],
])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: serverConfig.maxUploadBytes },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, WebP, and AVIF images are allowed.'))
      return
    }
    cb(null, true)
  },
})

const galleryItemSchema = z.object({
  url: z.string().trim().min(1).max(500),
  alt: z.string().trim().max(240).optional().default(''),
  caption: z.string().trim().max(300).optional().default(''),
})

const IMAGE_POSITION_RE = /^(center|left|right|[0-9]{1,3}%)(\s+(center|top|bottom|[0-9]{1,3}%))?$/

function sanitizeOptionalUrl(raw: string): string {
  const val = raw.trim()
  if (!val) return ''
  try {
    const parsed = new URL(val)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
  } catch {
    // Reject non-http URLs safely
  }
  return ''
}

function sanitizeAssetOrCanonicalUrl(raw: string): string {
  const val = raw.trim()
  if (!val) return ''
  if (val.startsWith('/') && !val.startsWith('//') && !/[\r\n]/.test(val)) {
    return val
  }
  return sanitizeOptionalUrl(val)
}

const articleInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z.string().trim().max(120).optional().default(''),
  excerpt: z.string().trim().min(10).max(500),
  content_html: z.string().trim().min(10).max(250000),
  status: z.enum(['draft', 'published', 'scheduled', 'unpublished']).default('draft'),
  featured: z.boolean().optional().default(false),
  featured_image_url: z.string().trim().max(500).optional().default(''),
  featured_image_alt: z.string().trim().max(240).optional().default(''),
  featured_image_caption: z.string().trim().max(300).optional().default(''),
  featured_image_position: z
    .string()
    .trim()
    .regex(IMAGE_POSITION_RE, 'Invalid image focal position')
    .optional()
    .default('center center'),
  gallery: z.array(galleryItemSchema).max(12).optional().default([]),
  category_id: z.number().int().positive().nullable().optional().default(null),
  tags: z.array(z.string().trim().min(1).max(60)).max(15).optional().default([]),
  author_id: z.number().int().positive().nullable().optional().default(null),
  author_name: z.string().trim().min(2).max(120),
  author_role: z.string().trim().max(140).optional().default(''),
  author_avatar: z.string().trim().max(500).optional().default(''),
  seo_title: z.string().trim().max(200).optional().default(''),
  seo_description: z.string().trim().max(320).optional().default(''),
  canonical_url: z.string().trim().max(500).optional().default(''),
  focus_keyword: z.string().trim().max(120).optional().default(''),
  secondary_keywords: z.string().trim().max(400).optional().default(''),
  og_title: z.string().trim().max(200).optional().default(''),
  og_description: z.string().trim().max(320).optional().default(''),
  published_at: z.string().trim().max(60).nullable().optional().default(null),
  scheduled_for: z.string().trim().max(60).nullable().optional().default(null),
})

function resolveArticleAuthor(authorId: number | null, authorName: string, authorRole: string, authorAvatar: string) {
  let row: AuthorRecord | undefined
  if (authorId) {
    row = db.prepare('SELECT * FROM authors WHERE id = ?').get(authorId) as AuthorRecord | undefined
  } else if (authorName) {
    row = db.prepare('SELECT * FROM authors WHERE LOWER(name) = LOWER(?)').get(authorName.trim()) as
      | AuthorRecord
      | undefined
  }
  if (row) {
    return {
      author_id: row.id,
      author_name: row.name,
      author_role: authorRole || row.designation,
      author_avatar: authorAvatar || row.avatar_url,
    }
  }
  return {
    author_id: null,
    author_name: authorName,
    author_role: authorRole,
    author_avatar: authorAvatar,
  }
}

function ensureUniqueSlug(desired: string, excludeId?: number): string {
  const base = slugify(desired) || `article-${Date.now()}`
  let candidate = base
  let counter = 2
  while (true) {
    const existing = db
      .prepare('SELECT id FROM articles WHERE slug = ? AND id != ?')
      .get(candidate, excludeId ?? -1) as { id: number } | undefined
    if (!existing) return candidate
    candidate = `${base}-${counter}`
    counter += 1
  }
}

function syncArticleTags(articleId: number, tagNames: string[]) {
  db.prepare('DELETE FROM article_tags WHERE article_id = ?').run(articleId)
  const insertTag = db.prepare('INSERT OR IGNORE INTO tags (name, slug) VALUES (?, ?)')
  const findTag = db.prepare('SELECT id FROM tags WHERE slug = ?')
  const linkTag = db.prepare('INSERT OR IGNORE INTO article_tags (article_id, tag_id) VALUES (?, ?)')

  for (const raw of tagNames) {
    const cleanName = raw.trim()
    const tagSlug = slugify(cleanName)
    if (!cleanName || !tagSlug) continue
    insertTag.run(cleanName, tagSlug)
    const row = findTag.get(tagSlug) as { id: number } | undefined
    if (row) linkTag.run(articleId, row.id)
  }
}

router.get('/articles', (req, res) => {
  const status = String(req.query.status ?? 'all').trim()
  const search = String(req.query.search ?? '').trim()
  const category = String(req.query.category ?? '').trim()

  const conditions: string[] = ['1=1']
  const params: Array<string | number> = []

  if (status && status !== 'all') {
    conditions.push('a.status = ?')
    params.push(status)
  }
  if (search) {
    conditions.push('(a.title LIKE ? OR a.excerpt LIKE ? OR a.author_name LIKE ?)')
    const like = `%${search}%`
    params.push(like, like, like)
  }
  if (category && category !== 'all') {
    conditions.push('c.slug = ?')
    params.push(category)
  }

  const rows = db
    .prepare(
      `${ARTICLE_SELECT_SQL}
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.updated_at DESC, a.id DESC`,
    )
    .all(...params) as unknown as ArticleRow[]

  res.json({ articles: attachTags(rows) })
})

router.get('/articles/:id', (req, res) => {
  const id = Number(req.params.id)
  const row = db
    .prepare(
      `${ARTICLE_SELECT_SQL}
       WHERE a.id = ?`,
    )
    .get(id) as unknown as ArticleRow | undefined

  if (!row) {
    res.status(404).json({ error: 'Article not found' })
    return
  }

  const revisions = db
    .prepare('SELECT id, title, status, edited_by, created_at FROM article_revisions WHERE article_id = ? ORDER BY id DESC LIMIT 15')
    .all(id)

  res.json({ article: attachTags([row])[0], revisions })
})

router.post('/articles', (req: AuthedRequest, res) => {
  const parsed = articleInputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid article payload' })
    return
  }

  const data = parsed.data
  const cleanHtml = sanitizeRichText(data.content_html)
  const slug = ensureUniqueSlug(data.slug || data.title)
  const wordCount = countWords(cleanHtml)
  const readTime = estimateReadingTimeMinutes(cleanHtml)
  const resolvedAuthor = resolveArticleAuthor(data.author_id, data.author_name, data.author_role, data.author_avatar)
  const safeFeaturedUrl = sanitizeAssetOrCanonicalUrl(data.featured_image_url)
  const safeAuthorAvatar = sanitizeAssetOrCanonicalUrl(resolvedAuthor.author_avatar)
  const safeCanonicalUrl = sanitizeAssetOrCanonicalUrl(data.canonical_url)
  const safeGallery = data.gallery.map((g) => ({ ...g, url: sanitizeAssetOrCanonicalUrl(g.url) })).filter((g) => Boolean(g.url))
  const publishedAt =
    data.status === 'published' ? data.published_at || new Date().toISOString() : data.published_at || null

  if (data.featured) {
    db.prepare('UPDATE articles SET featured = 0').run()
  }

  const result = db
    .prepare(
      `INSERT INTO articles (
        title, slug, excerpt, content_html, status, featured,
        featured_image_url, featured_image_alt, featured_image_caption, featured_image_position, gallery_json,
        category_id, author_id, author_name, author_role, author_avatar, word_count, reading_time_minutes,
        seo_title, seo_description, canonical_url, focus_keyword, secondary_keywords, og_title, og_description,
        published_at, scheduled_for
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      data.title,
      slug,
      data.excerpt,
      cleanHtml,
      data.status,
      data.featured ? 1 : 0,
      safeFeaturedUrl,
      data.featured_image_alt,
      data.featured_image_caption,
      data.featured_image_position,
      JSON.stringify(safeGallery),
      data.category_id,
      resolvedAuthor.author_id,
      resolvedAuthor.author_name,
      resolvedAuthor.author_role,
      safeAuthorAvatar,
      wordCount,
      readTime,
      data.seo_title || data.title,
      data.seo_description || data.excerpt,
      safeCanonicalUrl,
      data.focus_keyword,
      data.secondary_keywords,
      data.og_title,
      data.og_description,
      publishedAt,
      data.scheduled_for || null,
    )

  const articleId = Number(result.lastInsertRowid)
  syncArticleTags(articleId, data.tags)

  db.prepare(
    'INSERT INTO article_revisions (article_id, title, content_html, status, edited_by) VALUES (?, ?, ?, ?, ?)',
  ).run(articleId, data.title, cleanHtml, data.status, req.user?.email ?? 'admin')

  const created = db
    .prepare(`${ARTICLE_SELECT_SQL} WHERE a.id = ?`)
    .get(articleId) as unknown as ArticleRow

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'article_create',
    resourceType: 'article',
    resourceId: articleId,
    details: `${data.status}: ${data.title}`,
  })
  res.status(201).json({ article: attachTags([created])[0] })
})

router.put('/articles/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const existing = db.prepare('SELECT id, published_at FROM articles WHERE id = ?').get(id) as
    | { id: number; published_at: string | null }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Article not found' })
    return
  }

  const parsed = articleInputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid article payload' })
    return
  }

  const data = parsed.data
  const cleanHtml = sanitizeRichText(data.content_html)
  const slug = ensureUniqueSlug(data.slug || data.title, id)
  const wordCount = countWords(cleanHtml)
  const readTime = estimateReadingTimeMinutes(cleanHtml)
  const resolvedAuthor = resolveArticleAuthor(data.author_id, data.author_name, data.author_role, data.author_avatar)
  const safeFeaturedUrl = sanitizeAssetOrCanonicalUrl(data.featured_image_url)
  const safeAuthorAvatar = sanitizeAssetOrCanonicalUrl(resolvedAuthor.author_avatar)
  const safeCanonicalUrl = sanitizeAssetOrCanonicalUrl(data.canonical_url)
  const safeGallery = data.gallery.map((g) => ({ ...g, url: sanitizeAssetOrCanonicalUrl(g.url) })).filter((g) => Boolean(g.url))
  const publishedAt =
    data.status === 'published'
      ? data.published_at || existing.published_at || new Date().toISOString()
      : data.published_at || existing.published_at

  if (data.featured) {
    db.prepare('UPDATE articles SET featured = 0 WHERE id != ?').run(id)
  }

  db.prepare(
    `UPDATE articles SET
      title = ?, slug = ?, excerpt = ?, content_html = ?, status = ?, featured = ?,
      featured_image_url = ?, featured_image_alt = ?, featured_image_caption = ?, featured_image_position = ?, gallery_json = ?,
      category_id = ?, author_id = ?, author_name = ?, author_role = ?, author_avatar = ?, word_count = ?, reading_time_minutes = ?,
      seo_title = ?, seo_description = ?, canonical_url = ?, focus_keyword = ?, secondary_keywords = ?,
      og_title = ?, og_description = ?, published_at = ?, scheduled_for = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    data.title,
    slug,
    data.excerpt,
    cleanHtml,
    data.status,
    data.featured ? 1 : 0,
    safeFeaturedUrl,
    data.featured_image_alt,
    data.featured_image_caption,
    data.featured_image_position,
    JSON.stringify(safeGallery),
    data.category_id,
    resolvedAuthor.author_id,
    resolvedAuthor.author_name,
    resolvedAuthor.author_role,
    safeAuthorAvatar,
    wordCount,
    readTime,
    data.seo_title || data.title,
    data.seo_description || data.excerpt,
    safeCanonicalUrl,
    data.focus_keyword,
    data.secondary_keywords,
    data.og_title,
    data.og_description,
    publishedAt,
    data.scheduled_for || null,
    id,
  )

  syncArticleTags(id, data.tags)

  db.prepare(
    'INSERT INTO article_revisions (article_id, title, content_html, status, edited_by) VALUES (?, ?, ?, ?, ?)',
  ).run(id, data.title, cleanHtml, data.status, req.user?.email ?? 'admin')

  const updated = db
    .prepare(`${ARTICLE_SELECT_SQL} WHERE a.id = ?`)
    .get(id) as unknown as ArticleRow

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'article_update',
    resourceType: 'article',
    resourceId: id,
    details: `${updated.status}: ${updated.title}`,
  })
  res.json({ article: attachTags([updated])[0] })
})

router.patch('/articles/:id/status', (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const parsed = z.object({ status: z.enum(['draft', 'published', 'scheduled', 'unpublished']) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status' })
    return
  }

  const existing = db.prepare('SELECT id, published_at FROM articles WHERE id = ?').get(id) as
    | { id: number; published_at: string | null }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Article not found' })
    return
  }

  const publishedAt =
    parsed.data.status === 'published' && !existing.published_at ? new Date().toISOString() : existing.published_at

  db.prepare(`UPDATE articles SET status = ?, published_at = ?, updated_at = datetime('now') WHERE id = ?`).run(
    parsed.data.status,
    publishedAt,
    id,
  )

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'article_status_change',
    resourceType: 'article',
    resourceId: id,
    details: `Status -> ${parsed.data.status}`,
  })
  res.json({ ok: true, status: parsed.data.status, published_at: publishedAt })
})

router.delete('/articles/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM articles WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Article not found' })
    return
  }
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'article_delete',
    resourceType: 'article',
    resourceId: id,
  })
  res.json({ ok: true })
})

// Authors
const authorInputSchema = z.object({
  name: z.string().trim().min(2, 'Enter the author full name').max(120),
  designation: z.string().trim().max(160).optional().default(''),
  avatar_url: z.string().trim().max(500).optional().default(''),
  biography: z.string().trim().max(2500).optional().default(''),
  expertise: z.string().trim().max(500).optional().default(''),
  background: z.string().trim().max(1500).optional().default(''),
  linkedin_url: z.string().trim().max(500).optional().default(''),
  website_url: z.string().trim().max(500).optional().default(''),
})

function ensureUniqueAuthorSlug(name: string, excludeId?: number): string {
  const base = slugify(name) || `author-${Date.now()}`
  let candidate = base
  let counter = 2
  while (true) {
    const existing = db
      .prepare('SELECT id FROM authors WHERE slug = ? AND id != ?')
      .get(candidate, excludeId ?? -1) as { id: number } | undefined
    if (!existing) return candidate
    candidate = `${base}-${counter}`
    counter += 1
  }
}

router.get('/authors', (_req, res) => {
  const authors = db.prepare('SELECT * FROM authors ORDER BY id ASC').all() as unknown as AuthorRecord[]
  const articles = db
    .prepare('SELECT id, author_id, title, slug, status FROM articles WHERE author_id IS NOT NULL ORDER BY updated_at DESC')
    .all() as Array<{ id: number; author_id: number; title: string; slug: string; status: string }>

  const byAuthor = new Map<number, Array<{ id: number; title: string; slug: string; status: string }>>()
  for (const a of articles) {
    const list = byAuthor.get(a.author_id) ?? []
    list.push({ id: a.id, title: a.title, slug: a.slug, status: a.status })
    byAuthor.set(a.author_id, list)
  }

  res.json({
    authors: authors.map((au) => ({
      ...au,
      articles: byAuthor.get(au.id) ?? [],
    })),
  })
})

router.post('/authors', (req: AuthedRequest, res) => {
  const parsed = authorInputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid author details' })
    return
  }
  const d = parsed.data
  const slug = ensureUniqueAuthorSlug(d.name)
  const safeAvatar = sanitizeAssetOrCanonicalUrl(d.avatar_url)
  try {
    const result = db
      .prepare(
        `INSERT INTO authors (name, slug, designation, avatar_url, biography, expertise, background, linkedin_url, website_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        d.name,
        slug,
        d.designation,
        safeAvatar,
        d.biography,
        d.expertise,
        d.background,
        sanitizeOptionalUrl(d.linkedin_url),
        sanitizeOptionalUrl(d.website_url),
      )
    const authorId = Number(result.lastInsertRowid)
    const author = db.prepare('SELECT * FROM authors WHERE id = ?').get(authorId)
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'author_create',
      resourceType: 'author',
      resourceId: authorId,
      details: d.name,
    })
    res.status(201).json({ author })
  } catch {
    res.status(409).json({ error: 'An author with that name already exists.' })
  }
})

router.put('/authors/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const existing = db.prepare('SELECT * FROM authors WHERE id = ?').get(id) as AuthorRecord | undefined
  if (!existing) {
    res.status(404).json({ error: 'Author not found' })
    return
  }
  const parsed = authorInputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid author details' })
    return
  }
  const d = parsed.data
  const slug = ensureUniqueAuthorSlug(d.name, id)
  const safeAvatar = sanitizeAssetOrCanonicalUrl(d.avatar_url)
  try {
    db.prepare(
      `UPDATE authors SET
         name = ?, slug = ?, designation = ?, avatar_url = ?, biography = ?,
         expertise = ?, background = ?, linkedin_url = ?, website_url = ?,
         updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      d.name,
      slug,
      d.designation,
      safeAvatar,
      d.biography,
      d.expertise,
      d.background,
      sanitizeOptionalUrl(d.linkedin_url),
      sanitizeOptionalUrl(d.website_url),
      id,
    )
    // Sync linked articles so updated designation/avatar/name propagate consistently
    db.prepare(
      `UPDATE articles SET author_name = ?, author_role = ?, author_avatar = ? WHERE author_id = ?`,
    ).run(d.name, d.designation, safeAvatar, id)

    const updated = db.prepare('SELECT * FROM authors WHERE id = ?').get(id)
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'author_update',
      resourceType: 'author',
      resourceId: id,
      details: d.name,
    })
    res.json({ author: updated })
  } catch {
    res.status(409).json({ error: 'An author with that name already exists.' })
  }
})

router.delete('/authors/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM authors WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Author not found' })
    return
  }
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'author_delete',
    resourceType: 'author',
    resourceId: id,
  })
  res.json({ ok: true })
})

// Categories
router.post('/categories', (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(80),
      description: z.string().trim().max(240).optional().default(''),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid category name' })
    return
  }
  const slug = slugify(parsed.data.name)
  if (!slug) {
    res.status(400).json({ error: 'Invalid category slug' })
    return
  }
  try {
    const result = db
      .prepare('INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)')
      .run(parsed.data.name, slug, parsed.data.description)
    const id = Number(result.lastInsertRowid)
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'category_create',
      resourceType: 'category',
      resourceId: id,
      details: parsed.data.name,
    })
    res.status(201).json({
      category: {
        id,
        name: parsed.data.name,
        slug,
        description: parsed.data.description,
      },
    })
  } catch {
    res.status(409).json({ error: 'Category already exists' })
  }
})

router.delete('/categories/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  db.prepare('DELETE FROM categories WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'category_delete',
    resourceType: 'category',
    resourceId: id,
  })
  res.json({ ok: true })
})

// Media Library & Uploads
router.get('/media', (_req, res) => {
  const items = db.prepare('SELECT * FROM media ORDER BY id DESC LIMIT 100').all()
  res.json({ media: items })
})

router.post('/media', (req: AuthedRequest, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Image upload failed' })
      return
    }
    const file = req.file
    if (!file) {
      res.status(400).json({ error: 'No image file provided' })
      return
    }
    if (!verifyImageMagicBytes(file.buffer, file.mimetype)) {
      res.status(400).json({ error: 'File contents do not match a supported image format' })
      return
    }

    const ext = ALLOWED_MIME.get(file.mimetype) ?? '.jpg'
    const filename = `${crypto.randomUUID()}${ext}`
    const targetPath = path.join(serverConfig.uploadDir, filename)
    fs.writeFileSync(targetPath, file.buffer)

    const url = `/uploads/${filename}`
    const altText = String(req.body?.alt_text ?? '').trim().slice(0, 240)
    const caption = String(req.body?.caption ?? '').trim().slice(0, 300)

    const result = db
      .prepare(
        `INSERT INTO media (filename, original_name, mime_type, size_bytes, url, alt_text, caption, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        filename,
        file.originalname.slice(0, 180),
        file.mimetype,
        file.size,
        url,
        altText,
        caption,
        req.user?.email ?? 'admin',
      )

    const item = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(result.lastInsertRowid))
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'media_upload',
      resourceType: 'media',
      resourceId: Number(result.lastInsertRowid),
      details: file.originalname.slice(0, 120),
    })
    res.status(201).json({ media: item })
  })
})

router.delete('/media/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const item = db.prepare('SELECT filename FROM media WHERE id = ?').get(id) as { filename: string } | undefined
  if (!item) {
    res.status(404).json({ error: 'Media item not found' })
    return
  }
  const filePath = path.join(serverConfig.uploadDir, path.basename(item.filename))
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
  db.prepare('DELETE FROM media WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'media_delete',
    resourceType: 'media',
    resourceId: id,
    details: item.filename,
  })
  res.json({ ok: true })
})

router.get('/enquiries', requireRole('admin'), (_req, res) => {
  const enquiries = db
    .prepare(
      'SELECT id, name, email, company, company_website, industry, service, budget, timeline, preferred_contact, description, created_at FROM enquiries ORDER BY id DESC LIMIT 100',
    )
    .all()
  res.json({ enquiries })
})

router.get('/privacy-requests', requireRole('admin'), (_req, res) => {
  const privacyRequests = db
    .prepare(
      'SELECT id, request_type, name, email, company, jurisdiction, details, status, created_at FROM privacy_requests ORDER BY id DESC LIMIT 100',
    )
    .all()
  res.json({ privacyRequests })
})

router.get('/analytics', requireRole('admin'), (req, res) => {
  const data = buildAnalyticsWorkspaceData({
    range: String(req.query.range ?? '30d'),
    path: String(req.query.path ?? ''),
    capability: String(req.query.capability ?? ''),
    device: String(req.query.device ?? ''),
    country: String(req.query.country ?? ''),
    channel: String(req.query.channel ?? ''),
  })
  res.json(data)
})

router.get('/analytics/replays/:sessionId', requireRole('admin'), (req, res) => {
  const sessionId = String(req.params.sessionId ?? '').trim()
  const session = db
    .prepare(
      `SELECT session_id as sessionId, entry_path as entryPath, exit_path as exitPath,
              page_count as pageCount, engaged_ms as engagedMs, max_scroll_pct as maxScrollPct,
              converted, abandoned_enquiry as abandonedEnquiry,
              country_code as country, region, city, geo_source as geoSource,
              device_type as deviceType, browser, browser_version as browserVersion,
              os, os_version as osVersion, screen_res as screenRes, viewport_res as viewportRes,
              language, channel, referrer_domain as referrerDomain, started_at as startedAt, last_seen_at as lastSeenAt
       FROM analytics_sessions WHERE session_id = ?`,
    )
    .get(sessionId) as Record<string, unknown> | undefined

  if (!session) {
    res.status(404).json({ error: 'Session recording not found' })
    return
  }

  const replayRow = db
    .prepare('SELECT frames_json, frame_count FROM analytics_replays WHERE session_id = ?')
    .get(sessionId) as { frames_json: string; frame_count: number } | undefined

  let frames: unknown[] = []
  if (replayRow?.frames_json) {
    try {
      const parsed = JSON.parse(replayRow.frames_json)
      if (Array.isArray(parsed)) frames = parsed
    } catch {
      frames = []
    }
  }

  res.json({ session, frames })
})

router.patch('/analytics/settings', requireRole('admin'), (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      sessionReplayEnabled: z.boolean().optional(),
      collectHeatmaps: z.boolean().optional(),
      retentionDays: z.number().int().min(7).max(730).optional(),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analytics settings payload' })
    return
  }

  const current = getAnalyticsSettings()
  const nextReplay = parsed.data.sessionReplayEnabled ?? current.sessionReplayEnabled
  const nextHeatmaps = parsed.data.collectHeatmaps ?? current.collectHeatmaps
  const nextRetention = parsed.data.retentionDays ?? current.retentionDays

  db.prepare(
    `UPDATE analytics_settings SET
       session_replay_enabled = ?,
       collect_heatmaps = ?,
       retention_days = ?,
       updated_by = ?,
       updated_at = datetime('now')
     WHERE id = 1`,
  ).run(nextReplay ? 1 : 0, nextHeatmaps ? 1 : 0, nextRetention, req.user?.email ?? 'admin')

  const pruned = pruneExpiredAnalytics(nextRetention)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'analytics_settings_update',
    resourceType: 'analytics_settings',
    resourceId: 1,
    details: `replay=${nextReplay}, heatmaps=${nextHeatmaps}, retention=${nextRetention}d, pruned=${pruned}`,
  })

  res.json({ settings: getAnalyticsSettings(), prunedRecords: pruned })
})

router.post('/analytics/purge', requireRole('admin'), (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      scope: z.enum(['expired', 'all', 'replays']).default('expired'),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid purge request' })
    return
  }

  let deleted = 0
  if (parsed.data.scope === 'all') {
    const r1 = db.prepare('DELETE FROM analytics_replays').run()
    const r2 = db.prepare('DELETE FROM analytics_heatmaps').run()
    const r3 = db.prepare('DELETE FROM analytics_events').run()
    const r4 = db.prepare('DELETE FROM analytics_sessions').run()
    deleted = Number(r1.changes || 0) + Number(r2.changes || 0) + Number(r3.changes || 0) + Number(r4.changes || 0)
  } else if (parsed.data.scope === 'replays') {
    const r1 = db.prepare('DELETE FROM analytics_replays').run()
    deleted = Number(r1.changes || 0)
  } else {
    deleted = pruneExpiredAnalytics(getAnalyticsSettings().retentionDays)
  }

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'analytics_purge',
    resourceType: 'analytics',
    details: `scope=${parsed.data.scope}, deleted=${deleted}`,
  })
  res.json({ ok: true, deletedRecords: deleted })
})

router.get('/audit-logs', requireRole('admin'), (_req, res) => {
  const logs = db
    .prepare(
      `SELECT id, user_id, user_email, action, resource_type, resource_id, details, created_at
       FROM admin_audit_logs
       ORDER BY id DESC
       LIMIT 150`,
    )
    .all()
  res.json({ logs })
})

const aiVisibilityCheckSchema = z.object({
  platform: z.enum([
    'ChatGPT Search',
    'Google Gemini',
    'Google AI Overviews',
    'Perplexity',
    'Microsoft Copilot',
    'Claude',
    'Other',
  ]),
  question: z.string().trim().min(5).max(320),
  checkedAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  mentioned: z.boolean().default(false),
  websiteCited: z.boolean().default(false),
  competitors: z.string().trim().max(300).optional().default(''),
  descriptionAccuracy: z
    .enum(['accurate', 'partial', 'outdated', 'not_mentioned', 'not_applicable'])
    .default('not_applicable'),
  sourceUrls: z.string().trim().max(600).optional().default(''),
  notes: z.string().trim().max(800).optional().default(''),
})

const searchMetricRowSchema = z.object({
  snapshotDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  query: z.string().trim().min(1).max(240),
  queryType: z.enum(['branded', 'non_branded']).default('non_branded'),
  pagePath: z.string().trim().min(1).max(240).default('/'),
  impressions: z.number().int().min(0).max(10_000_000),
  clicks: z.number().int().min(0).max(10_000_000),
  avgPosition: z.number().min(0).max(1000).default(0),
  source: z.enum(['gsc_manual', 'gsc_csv', 'bing_manual', 'bing_csv']).default('gsc_manual'),
})

router.get('/ai-visibility', requireRole('admin'), (req, res) => {
  const rawDays = Number(req.query.days ?? 30)
  const days = Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 365 ? Math.round(rawDays) : 30
  res.json(buildAiVisibilityData(days))
})

router.post('/ai-visibility/checks', requireRole('admin'), (req: AuthedRequest, res) => {
  const parsed = aiVisibilityCheckSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid AI visibility check observation', issues: parsed.error.issues })
    return
  }

  const d = parsed.data
  const checkedAt = d.checkedAt || new Date().toISOString().slice(0, 10)
  const result = db
    .prepare(
      `INSERT INTO ai_visibility_checks (
         platform, question, checked_at, mentioned, website_cited,
         competitors, description_accuracy, source_urls, notes, recorded_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      d.platform,
      d.question,
      checkedAt,
      d.mentioned ? 1 : 0,
      d.websiteCited ? 1 : 0,
      d.competitors,
      d.descriptionAccuracy,
      d.sourceUrls,
      d.notes,
      req.user?.email ?? 'admin',
    )

  const checkId = Number(result.lastInsertRowid)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'ai_visibility_check_create',
    resourceType: 'ai_visibility_check',
    resourceId: checkId,
    details: `platform=${d.platform}, mentioned=${d.mentioned}, cited=${d.websiteCited}`,
  })

  res.status(201).json({ id: checkId, ok: true })
})

router.delete('/ai-visibility/checks/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid check id' })
    return
  }

  const result = db.prepare('DELETE FROM ai_visibility_checks WHERE id = ?').run(id)
  if (!result.changes) {
    res.status(404).json({ error: 'Observation record not found' })
    return
  }

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'ai_visibility_check_delete',
    resourceType: 'ai_visibility_check',
    resourceId: id,
    details: 'Removed sampled AI visibility check',
  })

  res.json({ ok: true })
})

router.post('/ai-visibility/search-metrics', requireRole('admin'), (req: AuthedRequest, res) => {
  const bodyObj = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>
  const rawRows = Array.isArray(bodyObj.rows) ? bodyObj.rows : [req.body]
  const parsed = z.array(searchMetricRowSchema).min(1).max(200).safeParse(rawRows)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Search Console metric payload', issues: parsed.error.issues })
    return
  }

  const today = new Date().toISOString().slice(0, 10)
  const insertStmt = db.prepare(
    `INSERT INTO search_console_metrics (
       snapshot_date, query, query_type, page_path, impressions, clicks, avg_position, source
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )

  db.exec('BEGIN')
  let inserted = 0
  try {
    for (const r of parsed.data) {
      insertStmt.run(
        r.snapshotDate || today,
        r.query,
        r.queryType,
        r.pagePath.startsWith('/') ? r.pagePath : `/${r.pagePath}`,
        r.impressions,
        r.clicks,
        Math.round(r.avgPosition * 10) / 10,
        r.source,
      )
      inserted += 1
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'search_metrics_import',
    resourceType: 'search_console_metrics',
    details: `rows=${inserted}`,
  })

  res.status(201).json({ ok: true, inserted })
})

function buildPublicCanonicalUrlList(origin: string): string[] {
  const cleanOrigin = origin.replace(/\/+$/, '')
  const nowIso = new Date().toISOString()
  const authors = db.prepare('SELECT slug FROM authors ORDER BY id ASC').all() as Array<{ slug: string }>
  const articles = db
    .prepare(
      `SELECT slug FROM articles
       WHERE status = 'published' OR (status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?)
       ORDER BY COALESCE(published_at, created_at) DESC`,
    )
    .all(nowIso) as Array<{ slug: string }>

  return [
    `${cleanOrigin}/`,
    `${cleanOrigin}/insights`,
    `${cleanOrigin}/authors`,
    ...authors.map((a) => `${cleanOrigin}/authors/${encodeURIComponent(a.slug)}`),
    ...[
      'ai-systems',
      'software-engineering',
      'data-analytics',
      'cybersecurity',
      'cloud-devops',
      'digital-growth',
      'design-consulting',
    ].map((s) => `${cleanOrigin}/services/${s}`),
    ...articles.map((a) => `${cleanOrigin}/insights/${encodeURIComponent(a.slug)}`),
    `${cleanOrigin}/careers`,
  ]
}

router.get('/ai-visibility/indexing-status', requireRole('admin'), (_req: AuthedRequest, res) => {
  const origin = serverConfig.publicSiteUrl || serverConfig.canonicalDomain
  const urls = buildPublicCanonicalUrlList(origin)
  res.json({
    origin,
    sitemapUrl: `${origin}/sitemap.xml`,
    googleVerified: Boolean(serverConfig.googleSiteVerification),
    bingVerified: Boolean(serverConfig.bingSiteVerification),
    indexNowConfigured: Boolean(serverConfig.indexNowKey),
    urlCount: urls.length,
    priorityUrls: urls.slice(0, 50),
  })
})

router.post('/ai-visibility/indexnow', requireRole('admin'), async (req: AuthedRequest, res) => {
  const origin = serverConfig.publicSiteUrl || serverConfig.canonicalDomain
  const urls = buildPublicCanonicalUrlList(origin)
  if (!serverConfig.indexNowKey) {
    res.json({
      ok: false,
      configured: false,
      message: 'INDEXNOW_KEY is not configured in server environment variables.',
      urls,
    })
    return
  }

  const parsedHost = new URL(origin).host
  const keyLocation = `${origin}/${serverConfig.indexNowKey}.txt`
  try {
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: parsedHost,
        key: serverConfig.indexNowKey,
        keyLocation,
        urlList: urls,
      }),
    })
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'indexnow_submit',
      resourceType: 'seo',
      details: `status=${response.status}, urls=${urls.length}`,
    })
    res.json({
      ok: response.ok,
      configured: true,
      status: response.status,
      submittedCount: urls.length,
      message: response.ok
        ? `Submitted ${urls.length} canonical URLs via IndexNow.`
        : `IndexNow endpoint returned HTTP ${response.status}.`,
      urls,
    })
  } catch (err) {
    res.status(502).json({
      ok: false,
      configured: true,
      message: err instanceof Error ? err.message : 'Unable to reach api.indexnow.org',
      urls,
    })
  }
})

export default router
