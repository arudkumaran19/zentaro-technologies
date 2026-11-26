import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { serverConfig } from './config.ts'
import { estimateReadingTimeMinutes, hashPassword, sanitizeRichText } from './security.ts'

fs.mkdirSync(path.dirname(serverConfig.dbPath), { recursive: true })
fs.mkdirSync(serverConfig.uploadDir, { recursive: true })

export const db = new DatabaseSync(serverConfig.dbPath)
db.exec('PRAGMA foreign_keys = ON;')
db.exec('PRAGMA journal_mode = WAL;')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT NOT NULL,
  content_html TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'scheduled', 'unpublished')),
  featured INTEGER NOT NULL DEFAULT 0,
  featured_image_url TEXT NOT NULL DEFAULT '',
  featured_image_alt TEXT NOT NULL DEFAULT '',
  featured_image_caption TEXT NOT NULL DEFAULT '',
  gallery_json TEXT NOT NULL DEFAULT '[]',
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL DEFAULT '',
  author_avatar TEXT NOT NULL DEFAULT '',
  reading_time_minutes INTEGER NOT NULL DEFAULT 3,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  canonical_url TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  scheduled_for TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS article_tags (
  article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
);

CREATE TABLE IF NOT EXISTS article_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content_html TEXT NOT NULL,
  status TEXT NOT NULL,
  edited_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  uploaded_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL,
  service TEXT NOT NULL,
  budget TEXT NOT NULL DEFAULT '',
  timeline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`)

export function seedDatabase() {
  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get(serverConfig.adminEmail) as
    | { id: number }
    | undefined

  if (!existingAdmin) {
    db.prepare('INSERT INTO users (email, name, role, password_hash) VALUES (?, ?, ?, ?)').run(
      serverConfig.adminEmail,
      'Zentaro Editorial Admin',
      'admin',
      hashPassword(serverConfig.adminPassword),
    )
  }

  const categoryCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c
  if (categoryCount === 0) {
    const insertCat = db.prepare('INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)')
    insertCat.run(
      'AI & Intelligent Systems',
      'ai-intelligent-systems',
      'Human-governed AI workflows, retrieval systems, and practical automation.',
    )
    insertCat.run(
      'Software Engineering',
      'software-engineering',
      'Modular application architecture, APIs, testing, and maintainable software.',
    )
    insertCat.run(
      'Security & Cloud',
      'security-cloud',
      'Security-minded engineering, access foundations, and cloud delivery.',
    )
    insertCat.run(
      'Data & Digital Growth',
      'data-digital-growth',
      'Operational reporting, data modelling, and intentional digital product journeys.',
    )
  }

  const tagCount = (db.prepare('SELECT COUNT(*) as c FROM tags').get() as { c: number }).c
  if (tagCount === 0) {
    const insertTag = db.prepare('INSERT INTO tags (name, slug) VALUES (?, ?)')
    for (const [name, slug] of [
      ['Architecture', 'architecture'],
      ['Applied AI', 'applied-ai'],
      ['Human-in-the-Loop', 'human-in-the-loop'],
      ['Cybersecurity', 'cybersecurity'],
      ['Cloud Delivery', 'cloud-delivery'],
      ['Data Strategy', 'data-strategy'],
    ]) {
      insertTag.run(name, slug)
    }
  }

  const articleCount = (db.prepare('SELECT COUNT(*) as c FROM articles').get() as { c: number }).c
  if (articleCount === 0) {
    const categories = db.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>
    const catBySlug = Object.fromEntries(categories.map((c) => [c.slug, c.id]))
    const tags = db.prepare('SELECT id, slug FROM tags').all() as Array<{ id: number; slug: string }>
    const tagBySlug = Object.fromEntries(tags.map((t) => [t.slug, t.id]))

    const initialArticles = [
      {
        title: 'Where AI Removes Operational Friction—And Where People Must Stay in Control',
        slug: 'where-ai-removes-friction-and-where-people-stay-in-control',
        excerpt:
          'A practical engineering perspective on designing retrieval-assisted workflows and human review gates so intelligent systems support judgement rather than replacing accountability.',
        categorySlug: 'ai-intelligent-systems',
        featured: 1,
        featuredImageUrl: '/images/art/insight-ai.webp',
        featuredImageAlt: 'Balanced obsidian and porcelain monoliths connected by a cobalt optical prism',
        featuredImageCaption: 'Editorial study: grounding generative outputs between verification and judgement.',
        authorName: 'Ravichandran Harini',
        authorRole: 'Co-Founder & Chief Technology Officer · CTO',
        authorAvatar: '/images/ravichandran-harini.png',
        publishedAt: '2026-11-10T09:00:00.000Z',
        tags: ['applied-ai', 'human-in-the-loop', 'architecture'],
        html: `
          <p>Enterprise teams rarely struggle because they lack software. More often, they lose hours reconciling context across policy documents, service logs, spreadsheets, and approval threads. Applied AI creates real leverage when it narrows that retrieval gap—not when it silently makes consequential decisions on its own.</p>
          <h2>Start With Verification, Not Autonomy</h2>
          <p>When designing knowledge assistants or workflow agents, the central architectural question is how easily an operator can verify why a recommendation appeared. Systems that surface source citations, confidence boundaries, and explicit state transitions build durable trust across operations.</p>
          <blockquote>Automation should shorten the path to informed judgement—never obscure who is accountable for the outcome.</blockquote>
          <h3>Three Design Guards We Build Into Intelligent Workflows</h3>
          <ul>
            <li><strong>Grounded retrieval:</strong> Constrain generative summaries to indexed, permission-aware internal records with verifiable source links.</li>
            <li><strong>Explicit approval gates:</strong> Keep external communications, financial actions, and record mutations behind clear human sign-off stages.</li>
            <li><strong>Auditable fallback paths:</strong> Route ambiguous or low-confidence cases cleanly into standard review queues rather than forcing synthetic answers.</li>
          </ul>
          <pre><code>// Example workflow stage boundary
type ReviewDecision = 'approved' | 'escalated' | 'revised';
interface GovernedAction {
  sourceCitations: string[];
  reviewedBy?: string;
  decision: ReviewDecision;
}</code></pre>
          <p>By framing AI features as transparent operational aids, teams reduce repetitive lookup overhead while preserving clarity and compliance across every release.</p>
        `,
      },
      {
        title: 'Designing Software Systems That Remain Understandable as Organisations Grow',
        slug: 'designing-software-systems-that-remain-understandable',
        excerpt:
          'Why clear domain boundaries, disciplined API contracts, and pragmatic modularity matter more than chasing architectural complexity early on.',
        categorySlug: 'software-engineering',
        featured: 0,
        featuredImageUrl: '/images/art/insight-software.webp',
        featuredImageAlt: 'Interlocking porcelain, mist, and obsidian architectural blocks aligned on a modular grid',
        featuredImageCaption: 'Modular boundaries keep evolving software coherent across successive releases.',
        authorName: 'Arudkumaran Vengadeswaran',
        authorRole: 'Co-Founder & Chief Executive Officer · CEO',
        authorAvatar: '/images/arudkumaran-vengadeswaran.jpg',
        publishedAt: '2026-10-28T09:00:00.000Z',
        tags: ['architecture'],
        html: `
          <p>Most software systems do not slow down because of a single framework choice. They slow down when business rules, third-party integrations, and interface logic become tightly entangled over successive releases.</p>
          <h2>Clarity Before Scale</h2>
          <p>Before writing code or splitting services, we map how operational teams actually pass work from one stage to another. Clean module boundaries aligned to real business capabilities allow a compact codebase to evolve safely without premature distributed complexity.</p>
          <ul>
            <li><strong>Stable API contracts:</strong> Validate inputs at system boundaries and keep internal domain models isolated from external vendor schemas.</li>
            <li><strong>Readable state transitions:</strong> Model workflows explicitly so edge cases and exception states are visible in code and tests.</li>
            <li><strong>Maintainable handoffs:</strong> Document operational assumptions alongside the repository so future engineers can orient quickly.</li>
          </ul>
          <p>Software built around clear human workflows stays adaptable long after initial launch requirements change.</p>
        `,
      },
      {
        title: 'Security-Minded Delivery: Embedding Trust Before Production',
        slug: 'security-minded-delivery-embedding-trust-before-production',
        excerpt:
          'Integrating identity boundaries, input sanitisation, secrets hygiene, and release verification into everyday product engineering.',
        categorySlug: 'security-cloud',
        featured: 0,
        featuredImageUrl: '/images/art/insight-security.webp',
        featuredImageAlt: 'Concentric machined obsidian and champagne metallic rings enclosing a cobalt glass core',
        featuredImageCaption: 'Defense-in-depth engineering integrates protection across every boundary.',
        authorName: 'Shehani Lakshika Chandrakumar',
        authorRole: 'Co-Founder & Chief Information Security Officer · CISO',
        authorAvatar: '/images/shehani-lakshika.png',
        publishedAt: '2026-10-14T09:00:00.000Z',
        tags: ['cybersecurity', 'cloud-delivery'],
        html: `
          <p>Treating cybersecurity as a pre-launch checklist creates predictable friction: awkward retrofits, exposed administrative routes, and brittle permission logic. Security belongs inside architecture and delivery habits from the first sprint.</p>
          <h2>Practical Foundations for Dependable Platforms</h2>
          <p>Every internet-facing application benefits from layered controls that assume untrusted inputs and protect sensitive operations consistently across APIs, storage, and deployment pipelines.</p>
          <ul>
            <li><strong>Least-privilege access:</strong> Enforce server-side session checks on every administrative mutation and separate public read endpoints from editorial control paths.</li>
            <li><strong>Strict input &amp; media validation:</strong> Verify schemas, sanitise rich HTML on the server, and inspect uploaded media headers rather than trusting filenames.</li>
            <li><strong>Repeatable deployment gates:</strong> Pair automated type checks, builds, and environment isolation so configuration secrets never leak into client bundles.</li>
          </ul>
          <blockquote>The way technology is engineered matters just as much as the features it ships.</blockquote>
        `,
      },
      {
        title: 'Turning Disconnected Operational Data Into Clear Decisions',
        slug: 'turning-disconnected-operational-data-into-clear-decisions',
        excerpt:
          'How structured data modelling, clean lineage, and focused reporting views help teams investigate exceptions instead of reconciling spreadsheets.',
        categorySlug: 'data-digital-growth',
        featured: 0,
        featuredImageUrl: '/images/art/insight-data.webp',
        featuredImageAlt: 'Layered optical glass plates showing cobalt elevation contours over warm porcelain',
        featuredImageCaption: 'Lineage-backed metrics connect summary signals to underlying records.',
        authorName: 'Zentaro Engineering Team',
        authorRole: 'Data & Analytics Practice',
        authorAvatar: '/images/zentaro-mark.webp',
        publishedAt: '2026-09-30T09:00:00.000Z',
        tags: ['data-strategy', 'architecture'],
        html: `
          <p>Dashboards fail when teams spend more time debating whose export is accurate than acting on what the numbers show. Reliable operational visibility starts with shared definitions and traceable data pipelines.</p>
          <h2>From Raw Events to Decision Context</h2>
          <p>Organising data through clear preparation stages—raw ingestion, validated entities, and curated operational metrics—lets business stakeholders trace any summary figure back to its underlying records.</p>
          <ul>
            <li><strong>Consistent identifiers:</strong> Align customer, order, and workflow IDs across portals and internal tools.</li>
            <li><strong>Context beside metrics:</strong> Pair trend indicators with exception queues so teams know which records require attention next.</li>
          </ul>
        `,
      },
    ]

    const insertArticle = db.prepare(`
      INSERT INTO articles (
        title, slug, excerpt, content_html, status, featured,
        featured_image_url, featured_image_alt, featured_image_caption,
        category_id, author_name, author_role, author_avatar,
        reading_time_minutes, seo_title, seo_description, published_at
      ) VALUES (?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const insertArticleTag = db.prepare('INSERT INTO article_tags (article_id, tag_id) VALUES (?, ?)')

    for (const item of initialArticles) {
      const cleanHtml = sanitizeRichText(item.html.trim())
      const readTime = estimateReadingTimeMinutes(cleanHtml)
      const res = insertArticle.run(
        item.title,
        item.slug,
        item.excerpt,
        cleanHtml,
        item.featured,
        item.featuredImageUrl,
        item.featuredImageAlt,
        item.featuredImageCaption,
        catBySlug[item.categorySlug] ?? null,
        item.authorName,
        item.authorRole,
        item.authorAvatar,
        readTime,
        item.title,
        item.excerpt,
        item.publishedAt,
      )
      const articleId = Number(res.lastInsertRowid)
      for (const tSlug of item.tags) {
        const tId = tagBySlug[tSlug]
        if (tId) insertArticleTag.run(articleId, tId)
      }
    }
  }

  // Backfill editorial cover artwork on seeded articles if still empty
  const defaultCovers: Array<[string, string, string, string]> = [
    [
      'where-ai-removes-friction-and-where-people-stay-in-control',
      '/images/art/insight-ai.webp',
      'Balanced obsidian and porcelain monoliths connected by a cobalt optical prism',
      'Editorial study: grounding generative outputs between verification and judgement.',
    ],
    [
      'designing-software-systems-that-remain-understandable',
      '/images/art/insight-software.webp',
      'Interlocking porcelain, mist, and obsidian architectural blocks aligned on a modular grid',
      'Modular boundaries keep evolving software coherent across successive releases.',
    ],
    [
      'security-minded-delivery-embedding-trust-before-production',
      '/images/art/insight-security.webp',
      'Concentric machined obsidian and champagne metallic rings enclosing a cobalt glass core',
      'Defense-in-depth engineering integrates protection across every boundary.',
    ],
    [
      'turning-disconnected-operational-data-into-clear-decisions',
      '/images/art/insight-data.webp',
      'Layered optical glass plates showing cobalt elevation contours over warm porcelain',
      'Lineage-backed metrics connect summary signals to underlying records.',
    ],
  ]
  const patchCover = db.prepare(
    `UPDATE articles SET featured_image_url = ?, featured_image_alt = ?, featured_image_caption = ?
     WHERE slug = ? AND (featured_image_url IS NULL OR featured_image_url = '')`,
  )
  for (const [slug, url, alt, caption] of defaultCovers) {
    patchCover.run(url, alt, caption, slug)
  }
}

seedDatabase()
