import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { serverConfig } from './config.ts'
import { INITIAL_ARTICLES, INITIAL_AUTHORS } from './seedArticles.ts'
import { INITIAL_ACADEMY_CATEGORIES, INITIAL_ACADEMY_COURSES } from './seedAcademy.ts'
import { INITIAL_COOKIE_ITEMS, INITIAL_POLICIES } from './seedPolicies.ts'
import { countWords, estimateReadingTimeMinutes, hashPassword, sanitizeRichText } from './security.ts'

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
  last_active_at TEXT NOT NULL DEFAULT (datetime('now')),
  remember_me INTEGER NOT NULL DEFAULT 0,
  idle_timeout_ms INTEGER NOT NULL DEFAULT 1800000,
  user_agent TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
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

CREATE TABLE IF NOT EXISTS authors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  designation TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  biography TEXT NOT NULL DEFAULT '',
  expertise TEXT NOT NULL DEFAULT '',
  background TEXT NOT NULL DEFAULT '',
  linkedin_url TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  is_leadership INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 100,
  is_visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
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
  featured_image_position TEXT NOT NULL DEFAULT 'center center',
  gallery_json TEXT NOT NULL DEFAULT '[]',
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  author_id INTEGER REFERENCES authors(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL DEFAULT '',
  author_avatar TEXT NOT NULL DEFAULT '',
  word_count INTEGER NOT NULL DEFAULT 0,
  reading_time_minutes INTEGER NOT NULL DEFAULT 3,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  canonical_url TEXT NOT NULL DEFAULT '',
  focus_keyword TEXT NOT NULL DEFAULT '',
  secondary_keywords TEXT NOT NULL DEFAULT '',
  og_title TEXT NOT NULL DEFAULT '',
  og_description TEXT NOT NULL DEFAULT '',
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
  company_website TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  service TEXT NOT NULL,
  budget TEXT NOT NULL DEFAULT '',
  timeline TEXT NOT NULL DEFAULT '',
  preferred_contact TEXT NOT NULL DEFAULT '',
  contact_number TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  submission_hash TEXT NOT NULL DEFAULT '',
  reference_code TEXT NOT NULL DEFAULT '',
  source_page TEXT NOT NULL DEFAULT '/',
  source_context TEXT NOT NULL DEFAULT '',
  email_delivery_status TEXT NOT NULL DEFAULT 'pending',
  email_error TEXT NOT NULL DEFAULT '',
  delivered_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  label TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  session_id TEXT NOT NULL DEFAULT '',
  visitor_id TEXT NOT NULL DEFAULT '',
  section TEXT NOT NULL DEFAULT '',
  target_selector TEXT NOT NULL DEFAULT '',
  target_text TEXT NOT NULL DEFAULT '',
  capability_slug TEXT NOT NULL DEFAULT '',
  article_slug TEXT NOT NULL DEFAULT '',
  search_query TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT '',
  scroll_pct INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  x_pct REAL,
  y_pct REAL,
  is_dead_click INTEGER NOT NULL DEFAULT 0,
  is_rage_click INTEGER NOT NULL DEFAULT 0,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS analytics_sessions (
  session_id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  is_returning INTEGER NOT NULL DEFAULT 0,
  entry_path TEXT NOT NULL DEFAULT '/',
  exit_path TEXT NOT NULL DEFAULT '/',
  page_count INTEGER NOT NULL DEFAULT 1,
  event_count INTEGER NOT NULL DEFAULT 0,
  engaged_ms INTEGER NOT NULL DEFAULT 0,
  max_scroll_pct INTEGER NOT NULL DEFAULT 0,
  converted INTEGER NOT NULL DEFAULT 0,
  abandoned_enquiry INTEGER NOT NULL DEFAULT 0,
  country_code TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  geo_source TEXT NOT NULL DEFAULT 'unknown',
  device_type TEXT NOT NULL DEFAULT 'desktop',
  browser TEXT NOT NULL DEFAULT '',
  browser_version TEXT NOT NULL DEFAULT '',
  os TEXT NOT NULL DEFAULT '',
  os_version TEXT NOT NULL DEFAULT '',
  screen_res TEXT NOT NULL DEFAULT '',
  viewport_res TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT '',
  connection_type TEXT NOT NULL DEFAULT '',
  referrer_domain TEXT NOT NULL DEFAULT '',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'direct',
  ip_hash TEXT NOT NULL DEFAULT '',
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS analytics_heatmaps (
  bucket_date TEXT NOT NULL,
  path TEXT NOT NULL,
  viewport_bucket TEXT NOT NULL DEFAULT 'desktop',
  gx INTEGER NOT NULL,
  gy INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'click',
  hits INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket_date, path, viewport_bucket, gx, gy, kind)
);

CREATE TABLE IF NOT EXISTS analytics_replays (
  session_id TEXT PRIMARY KEY REFERENCES analytics_sessions(session_id) ON DELETE CASCADE,
  frames_json TEXT NOT NULL DEFAULT '[]',
  frame_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS analytics_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  session_replay_enabled INTEGER NOT NULL DEFAULT 1,
  collect_heatmaps INTEGER NOT NULL DEFAULT 1,
  retention_days INTEGER NOT NULL DEFAULT 90,
  updated_by TEXT NOT NULL DEFAULT 'system',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  user_email TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL DEFAULT '',
  resource_id TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS privacy_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_type TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  jurisdiction TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received',
  submission_hash TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS consent_audits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  consent_id TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  functional INTEGER NOT NULL DEFAULT 0,
  analytics INTEGER NOT NULL DEFAULT 0,
  advertising INTEGER NOT NULL DEFAULT 0,
  action TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS crawler_activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bot_name TEXT NOT NULL,
  bot_category TEXT NOT NULL,
  bot_role TEXT NOT NULL DEFAULT 'search_index',
  representation TEXT NOT NULL DEFAULT 'html',
  verification_method TEXT NOT NULL DEFAULT 'ua_claimed',
  path TEXT NOT NULL,
  status_code INTEGER NOT NULL DEFAULT 200,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_visibility_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL,
  question TEXT NOT NULL,
  checked_at TEXT NOT NULL DEFAULT (date('now')),
  mentioned INTEGER NOT NULL DEFAULT 0,
  website_cited INTEGER NOT NULL DEFAULT 0,
  competitors TEXT NOT NULL DEFAULT '',
  description_accuracy TEXT NOT NULL DEFAULT 'not_applicable',
  source_urls TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  recorded_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS search_console_metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  snapshot_date TEXT NOT NULL DEFAULT (date('now')),
  query TEXT NOT NULL,
  query_type TEXT NOT NULL DEFAULT 'non_branded',
  page_path TEXT NOT NULL DEFAULT '/',
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  avg_position REAL NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'gsc_manual',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS legal_policies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '2026-12-10',
  effective_date TEXT NOT NULL DEFAULT '2026-12-10',
  last_updated_date TEXT NOT NULL DEFAULT '2026-12-10',
  status TEXT NOT NULL DEFAULT 'published',
  summary_notice TEXT NOT NULL DEFAULT '',
  published_sections_json TEXT NOT NULL DEFAULT '[]',
  draft_title TEXT NOT NULL DEFAULT '',
  draft_version TEXT NOT NULL DEFAULT '2026-12-10',
  draft_effective_date TEXT NOT NULL DEFAULT '2026-12-10',
  draft_last_updated_date TEXT NOT NULL DEFAULT '2026-12-10',
  draft_summary_notice TEXT NOT NULL DEFAULT '',
  draft_sections_json TEXT NOT NULL DEFAULT '[]',
  has_unpublished_draft INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT NOT NULL DEFAULT '',
  published_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS legal_policy_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  policy_slug TEXT NOT NULL,
  version TEXT NOT NULL,
  title TEXT NOT NULL,
  effective_date TEXT NOT NULL,
  last_updated_date TEXT NOT NULL,
  summary_notice TEXT NOT NULL DEFAULT '',
  sections_json TEXT NOT NULL DEFAULT '[]',
  change_note TEXT NOT NULL DEFAULT '',
  published_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_legal_policy_revisions_slug ON legal_policy_revisions (policy_slug, created_at DESC);

CREATE TABLE IF NOT EXISTS legal_cookie_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,
  purpose TEXT NOT NULL,
  category TEXT NOT NULL,
  storage_type TEXT NOT NULL,
  duration TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT 'First-party site origin',
  consent_requirement TEXT NOT NULL,
  is_first_party INTEGER NOT NULL DEFAULT 1,
  is_persistent INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS career_opportunities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  department TEXT NOT NULL,
  employment_type TEXT NOT NULL DEFAULT 'Full-time',
  location TEXT NOT NULL DEFAULT 'Remote · Sri Lanka / Global',
  experience_level TEXT NOT NULL DEFAULT 'Mid to Senior',
  summary TEXT NOT NULL,
  responsibilities_json TEXT NOT NULL DEFAULT '[]',
  requirements_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
  display_order INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS career_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference_code TEXT NOT NULL UNIQUE,
  opportunity_id INTEGER REFERENCES career_opportunities(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  area_of_interest TEXT NOT NULL,
  experience_level TEXT NOT NULL,
  linkedin_url TEXT NOT NULL DEFAULT '',
  cv_file_path TEXT NOT NULL DEFAULT '',
  cv_original_name TEXT NOT NULL DEFAULT '',
  cv_mime_type TEXT NOT NULL DEFAULT '',
  cv_size_bytes INTEGER NOT NULL DEFAULT 0,
  cover_letter TEXT NOT NULL,
  consent_accepted INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'shortlisted', 'archived', 'rejected')),
  internal_notes TEXT NOT NULL DEFAULT '',
  email_delivery_status TEXT NOT NULL DEFAULT 'pending',
  submission_hash TEXT NOT NULL DEFAULT '',
  source_page TEXT NOT NULL DEFAULT '/careers',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS collaboration_enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference_code TEXT NOT NULL UNIQUE,
  contact_name TEXT NOT NULL,
  organisation TEXT NOT NULL,
  business_email TEXT NOT NULL,
  category TEXT NOT NULL,
  website_or_profile TEXT NOT NULL DEFAULT '',
  proposal TEXT NOT NULL,
  consent_accepted INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'active', 'archived')),
  internal_notes TEXT NOT NULL DEFAULT '',
  email_delivery_status TEXT NOT NULL DEFAULT 'pending',
  submission_hash TEXT NOT NULL DEFAULT '',
  source_page TEXT NOT NULL DEFAULT '/careers',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS email_delivery_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_type TEXT NOT NULL,
  submission_id INTEGER NOT NULL,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('company', 'acknowledgement')),
  subject TEXT NOT NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  message_id TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS academy_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon_name TEXT NOT NULL DEFAULT 'BookOpen',
  sort_order INTEGER NOT NULL DEFAULT 100,
  is_visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS academy_courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES academy_categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  short_description TEXT NOT NULL,
  skill_level TEXT NOT NULL DEFAULT 'Foundational',
  intended_audience TEXT NOT NULL DEFAULT '',
  learning_topics_json TEXT NOT NULL DEFAULT '[]',
  delivery_modes_json TEXT NOT NULL DEFAULT '["self_paced","instructor_paced"]',
  syllabus_note TEXT NOT NULL DEFAULT 'Planned programme. Full syllabus, instructor details, and schedule will be published closer to launch.',
  status TEXT NOT NULL DEFAULT 'coming_soon' CHECK (status IN ('coming_soon', 'draft', 'archived')),
  is_visible INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS academy_announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  badge_label TEXT NOT NULL DEFAULT 'Pre-Launch Update',
  is_published INTEGER NOT NULL DEFAULT 1,
  published_at TEXT DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS academy_launch_interest (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  area_of_interest TEXT NOT NULL,
  learner_category TEXT NOT NULL CHECK (learner_category IN ('student', 'professional', 'organisation')),
  consent_launch_updates INTEGER NOT NULL DEFAULT 1,
  consent_version TEXT NOT NULL DEFAULT 'v1',
  submission_hash TEXT NOT NULL DEFAULT '',
  reference_code TEXT NOT NULL DEFAULT '',
  source_page TEXT NOT NULL DEFAULT '/academy',
  email_delivery_status TEXT NOT NULL DEFAULT 'pending',
  email_error TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS impact_interest (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  area_of_interest TEXT NOT NULL,
  organisation TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  consent_updates INTEGER NOT NULL DEFAULT 1,
  consent_version TEXT NOT NULL DEFAULT 'v1',
  submission_hash TEXT NOT NULL DEFAULT '',
  reference_code TEXT NOT NULL DEFAULT '',
  source_page TEXT NOT NULL DEFAULT '/impact',
  email_delivery_status TEXT NOT NULL DEFAULT 'pending',
  email_error TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`)

for (const alterSql of [
  `ALTER TABLE enquiries ADD COLUMN submission_hash TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN company_website TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN industry TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN preferred_contact TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN contact_number TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN reference_code TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN source_page TEXT NOT NULL DEFAULT '/'`,
  `ALTER TABLE enquiries ADD COLUMN source_context TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN email_delivery_status TEXT NOT NULL DEFAULT 'pending'`,
  `ALTER TABLE enquiries ADD COLUMN email_error TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN delivered_at TEXT`,
  `ALTER TABLE crawler_activity_logs ADD COLUMN bot_role TEXT NOT NULL DEFAULT 'search_index'`,
  `ALTER TABLE crawler_activity_logs ADD COLUMN representation TEXT NOT NULL DEFAULT 'html'`,
  `ALTER TABLE crawler_activity_logs ADD COLUMN verification_method TEXT NOT NULL DEFAULT 'ua_claimed'`,
  `ALTER TABLE authors ADD COLUMN is_leadership INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE authors ADD COLUMN display_order INTEGER NOT NULL DEFAULT 100`,
  `ALTER TABLE authors ADD COLUMN is_visible INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE articles ADD COLUMN featured_image_position TEXT NOT NULL DEFAULT 'center center'`,
  `ALTER TABLE articles ADD COLUMN author_id INTEGER REFERENCES authors(id) ON DELETE SET NULL`,
  `ALTER TABLE articles ADD COLUMN word_count INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE articles ADD COLUMN focus_keyword TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE articles ADD COLUMN secondary_keywords TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE articles ADD COLUMN og_title TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE articles ADD COLUMN og_description TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN session_id TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN visitor_id TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN section TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN target_selector TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN target_text TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN capability_slug TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN article_slug TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN search_query TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN locale TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE analytics_events ADD COLUMN scroll_pct INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE analytics_events ADD COLUMN duration_ms INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE analytics_events ADD COLUMN x_pct REAL`,
  `ALTER TABLE analytics_events ADD COLUMN y_pct REAL`,
  `ALTER TABLE analytics_events ADD COLUMN is_dead_click INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE analytics_events ADD COLUMN is_rage_click INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE analytics_events ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}'`,
  `ALTER TABLE sessions ADD COLUMN last_active_at TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE sessions ADD COLUMN remember_me INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE sessions ADD COLUMN idle_timeout_ms INTEGER NOT NULL DEFAULT 1800000`,
  `ALTER TABLE sessions ADD COLUMN user_agent TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE sessions ADD COLUMN ip_address TEXT NOT NULL DEFAULT ''`,
]) {
  try {
    db.exec(alterSql)
  } catch {
    // Column already exists
  }
}

db.exec(`
CREATE INDEX IF NOT EXISTS idx_ae_created_at ON analytics_events(created_at);
CREATE INDEX IF NOT EXISTS idx_ae_event_created ON analytics_events(event, created_at);
CREATE INDEX IF NOT EXISTS idx_ae_path_created ON analytics_events(path, created_at);
CREATE INDEX IF NOT EXISTS idx_ae_session ON analytics_events(session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ae_capability ON analytics_events(capability_slug, created_at);
CREATE INDEX IF NOT EXISTS idx_ae_article ON analytics_events(article_slug, created_at);
CREATE INDEX IF NOT EXISTS idx_as_started ON analytics_sessions(started_at);
CREATE INDEX IF NOT EXISTS idx_as_last_seen ON analytics_sessions(last_seen_at);
CREATE INDEX IF NOT EXISTS idx_as_visitor ON analytics_sessions(visitor_id);
CREATE INDEX IF NOT EXISTS idx_as_dims ON analytics_sessions(country_code, device_type, channel, started_at);
CREATE INDEX IF NOT EXISTS idx_ah_lookup ON analytics_heatmaps(path, viewport_bucket, bucket_date);
CREATE INDEX IF NOT EXISTS idx_audit_created ON admin_audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_enquiries_created ON enquiries(created_at);
CREATE INDEX IF NOT EXISTS idx_crawler_created ON crawler_activity_logs(bot_name, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_checks_date ON ai_visibility_checks(checked_at, platform);
CREATE INDEX IF NOT EXISTS idx_gsc_date ON search_console_metrics(snapshot_date, query_type);
`)

export function recordAdminAudit(entry: {
  userId?: number | null
  userEmail?: string
  action: string
  resourceType: string
  resourceId?: string | number
  details?: string
}) {
  try {
    db.prepare(
      `INSERT INTO admin_audit_logs (user_id, user_email, action, resource_type, resource_id, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      entry.userId ?? null,
      (entry.userEmail ?? '').slice(0, 180),
      entry.action.slice(0, 80),
      entry.resourceType.slice(0, 60),
      String(entry.resourceId ?? '').slice(0, 80),
      (entry.details ?? '').slice(0, 400),
    )
  } catch {
    // Audit write must never break primary transaction flow
  }
}

export function getAnalyticsSettings() {
  db.prepare(
    `INSERT OR IGNORE INTO analytics_settings (id, session_replay_enabled, collect_heatmaps, retention_days)
     VALUES (1, 1, 1, 90)`,
  ).run()
  const row = db
    .prepare(
      `SELECT session_replay_enabled, collect_heatmaps, retention_days, updated_by, updated_at
       FROM analytics_settings WHERE id = 1`,
    )
    .get() as {
    session_replay_enabled: number
    collect_heatmaps: number
    retention_days: number
    updated_by: string
    updated_at: string
  }
  return {
    sessionReplayEnabled: Boolean(row.session_replay_enabled),
    collectHeatmaps: Boolean(row.collect_heatmaps),
    retentionDays: row.retention_days,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  }
}

export function pruneExpiredAnalytics(retentionDays: number): number {
  const days = Math.max(7, Math.min(730, Math.floor(retentionDays)))
  const cutoffModifier = `-${days} days`
  const r1 = db.prepare(`DELETE FROM analytics_events WHERE created_at < datetime('now', ?)`).run(cutoffModifier)
  const r2 = db
    .prepare(`DELETE FROM analytics_sessions WHERE COALESCE(last_seen_at, started_at) < datetime('now', ?)`)
    .run(cutoffModifier)
  const r3 = db
    .prepare(`DELETE FROM analytics_heatmaps WHERE bucket_date < date('now', ?)`)
    .run(cutoffModifier)
  const r4 = db
    .prepare(`DELETE FROM admin_audit_logs WHERE created_at < datetime('now', '-365 days')`)
    .run()
  return Number(r1.changes || 0) + Number(r2.changes || 0) + Number(r3.changes || 0) + Number(r4.changes || 0)
}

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

  // Ensure capability-aligned editorial categories exist
  const insertCat = db.prepare('INSERT OR IGNORE INTO categories (name, slug, description) VALUES (?, ?, ?)')
  for (const [name, slug, description] of [
    ['AI & ML Intelligent Systems', 'ai-intelligent-systems', 'AI & ML models, computer vision, document-aware AI assistants, agents, and MLOps workflows.'],
    ['Software Engineering', 'software-engineering', 'Modular application architecture, APIs, testing, and maintainable software.'],
    ['Data & Analytics', 'data-analytics', 'Structured data modelling, analytics pipelines, and operational visibility.'],
    ['Cybersecurity', 'cybersecurity', 'Security-minded engineering, access governance, and defensive software design.'],
    ['Cloud & DevOps', 'cloud-devops', 'Cloud infrastructure, CI/CD delivery pipelines, and resilient operations.'],
    ['Digital Growth', 'digital-growth', 'Technical SEO foundations, performance, and user-centred digital presence.'],
    ['Design & Consulting', 'design-consulting', 'Product discovery, UX/UI architecture, and practical digital transformation.'],
  ]) {
    insertCat.run(name, slug, description)
  }
  db.prepare(
    "UPDATE categories SET name = 'AI & ML Intelligent Systems', description = ? WHERE slug = 'ai-intelligent-systems' AND name = 'AI & Intelligent Systems'",
  ).run('AI & ML models, computer vision, document-aware AI assistants, agents, and MLOps workflows.')

  // Seed verified authors cleanly
  const insertAuthor = db.prepare(`
    INSERT OR IGNORE INTO authors (
      name, slug, designation, avatar_url, biography, expertise, background, linkedin_url, website_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const a of INITIAL_AUTHORS) {
    insertAuthor.run(
      a.name,
      a.slug,
      a.designation,
      a.avatar_url,
      a.biography,
      a.expertise,
      a.background,
      a.linkedin_url,
      a.website_url,
    )
  }

  db.prepare(`UPDATE authors SET is_leadership = 1, display_order = 1, is_visible = 1 WHERE slug = 'arudkumaran-vengadeswaran' AND display_order = 100`).run()
  db.prepare(`UPDATE authors SET is_leadership = 1, display_order = 2, is_visible = 1 WHERE slug = 'ravichandran-harini' AND display_order = 100`).run()
  db.prepare(`UPDATE authors SET is_leadership = 1, display_order = 3, is_visible = 1 WHERE slug = 'shehani-lakshika-chandrakumar' AND display_order = 100`).run()

  const authorRows = db.prepare('SELECT id, slug, name FROM authors').all() as Array<{
    id: number
    slug: string
    name: string
  }>
  const authorBySlug = Object.fromEntries(authorRows.map((a) => [a.slug, a.id]))
  const authorByName = Object.fromEntries(authorRows.map((a) => [a.name.toLowerCase(), a.id]))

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
      ['Technical SEO', 'technical-seo'],
      ['AEO', 'aeo'],
      ['GEO', 'geo'],
    ]) {
      insertTag.run(name, slug)
    }
  }
  for (const [name, slug] of [
    ['Technical SEO', 'technical-seo'],
    ['AEO', 'aeo'],
    ['GEO', 'geo'],
  ]) {
    db.prepare('INSERT OR IGNORE INTO tags (name, slug) VALUES (?, ?)').run(name, slug)
  }

  const categories = db.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>
  const catBySlug = Object.fromEntries(categories.map((c) => [c.slug, c.id]))
  const tags = db.prepare('SELECT id, slug FROM tags').all() as Array<{ id: number; slug: string }>
  const tagBySlug = Object.fromEntries(tags.map((t) => [t.slug, t.id]))

  const insertArticle = db.prepare(`
    INSERT INTO articles (
      title, slug, excerpt, content_html, status, featured,
      featured_image_url, featured_image_alt, featured_image_caption, featured_image_position,
      category_id, author_id, author_name, author_role, author_avatar,
      word_count, reading_time_minutes, seo_title, seo_description,
      focus_keyword, secondary_keywords, og_title, og_description, published_at
    ) VALUES (?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertArticleTag = db.prepare('INSERT OR IGNORE INTO article_tags (article_id, tag_id) VALUES (?, ?)')
  const findBySlug = db.prepare('SELECT id, content_html, word_count, focus_keyword FROM articles WHERE slug = ?')
  const upgradeSeeded = db.prepare(`
    UPDATE articles SET
      title = ?, excerpt = ?, content_html = ?, category_id = ?, author_id = ?,
      author_name = ?, author_role = ?, author_avatar = ?,
      featured_image_url = ?, featured_image_alt = ?, featured_image_caption = ?, featured_image_position = ?,
      word_count = ?, reading_time_minutes = ?,
      seo_title = ?, seo_description = ?, focus_keyword = ?, secondary_keywords = ?,
      og_title = ?, og_description = ?, updated_at = datetime('now')
    WHERE id = ?
  `)

  for (const item of INITIAL_ARTICLES) {
    const cleanHtml = sanitizeRichText(item.html.trim())
    const wordCount = countWords(cleanHtml)
    const readTime = estimateReadingTimeMinutes(cleanHtml)
    const authorId = authorBySlug[item.authorSlug] ?? null
    const categoryId = catBySlug[item.categorySlug] ?? null

    const existing = findBySlug.get(item.slug) as
      | { id: number; content_html: string; word_count: number; focus_keyword: string }
      | undefined

    if (!existing) {
      const res = insertArticle.run(
        item.title,
        item.slug,
        item.excerpt,
        cleanHtml,
        item.featured,
        item.featuredImageUrl,
        item.featuredImageAlt,
        item.featuredImageCaption,
        item.featuredImagePosition,
        categoryId,
        authorId,
        item.authorName,
        item.authorRole,
        item.authorAvatar,
        wordCount,
        readTime,
        item.seoTitle || item.title,
        item.seoDescription || item.excerpt,
        item.focusKeyword || '',
        item.secondaryKeywords || '',
        item.ogTitle || '',
        item.ogDescription || '',
        item.publishedAt,
      )
      const articleId = Number(res.lastInsertRowid)
      for (const tSlug of item.tags) {
        const tId = tagBySlug[tSlug]
        if (tId) insertArticleTag.run(articleId, tId)
      }
    } else if (countWords(existing.content_html) < 980 || (!existing.focus_keyword && item.focusKeyword)) {
      // Upgrade short legacy seeded stub to full long-form publication without touching edited custom articles
      upgradeSeeded.run(
        item.title,
        item.excerpt,
        cleanHtml,
        categoryId,
        authorId,
        item.authorName,
        item.authorRole,
        item.authorAvatar,
        item.featuredImageUrl,
        item.featuredImageAlt,
        item.featuredImageCaption,
        item.featuredImagePosition,
        wordCount,
        readTime,
        item.seoTitle || item.title,
        item.seoDescription || item.excerpt,
        item.focusKeyword || '',
        item.secondaryKeywords || '',
        item.ogTitle || '',
        item.ogDescription || '',
        existing.id,
      )
    }
  }

  // Ensure word_count and author_id are synced on existing articles
  const allRows = db
    .prepare('SELECT id, content_html, author_id, author_name, word_count FROM articles')
    .all() as Array<{
    id: number
    content_html: string
    author_id: number | null
    author_name: string
    word_count: number
  }>

  const updateMeta = db.prepare(
    'UPDATE articles SET word_count = ?, reading_time_minutes = ?, author_id = COALESCE(author_id, ?) WHERE id = ?',
  )
  for (const row of allRows) {
    const wc = countWords(row.content_html)
    const rt = estimateReadingTimeMinutes(row.content_html)
    const resolvedAuthorId = row.author_id ?? authorByName[row.author_name.trim().toLowerCase()] ?? null
    if (row.word_count !== wc || (row.author_id === null && resolvedAuthorId !== null)) {
      updateMeta.run(wc, rt, resolvedAuthorId, row.id)
    }
  }

  db.prepare(`UPDATE articles SET author_avatar = '/images/ravichandran-harini.webp' WHERE author_avatar = '/images/ravichandran-harini.png'`).run()
  db.prepare(`UPDATE articles SET author_avatar = '/images/arudkumaran-vengadeswaran.webp' WHERE author_avatar = '/images/arudkumaran-vengadeswaran.jpg'`).run()
  db.prepare(`UPDATE articles SET author_avatar = '/images/shehani-lakshika.webp' WHERE author_avatar = '/images/shehani-lakshika.png'`).run()
  db.prepare(`UPDATE authors SET designation = 'Founder & CEO' WHERE slug = 'arudkumaran-vengadeswaran' AND designation LIKE 'Co-Founder & Chief Executive Officer%'`).run()
  db.prepare(`UPDATE authors SET designation = 'Co-Founder & CTO' WHERE slug = 'ravichandran-harini' AND designation LIKE 'Co-Founder & Chief Technology Officer%'`).run()
  db.prepare(`UPDATE authors SET designation = 'Co-Founder & CISO' WHERE slug = 'shehani-lakshika-chandrakumar' AND designation LIKE 'Co-Founder & Chief Information Security Officer%'`).run()
  db.prepare(`UPDATE articles SET author_role = 'Founder & CEO' WHERE author_role LIKE 'Co-Founder & Chief Executive Officer%'`).run()
  db.prepare(`UPDATE articles SET author_role = 'Co-Founder & CTO' WHERE author_role LIKE 'Co-Founder & Chief Technology Officer%'`).run()
  db.prepare(`UPDATE articles SET author_role = 'Co-Founder & CISO' WHERE author_role LIKE 'Co-Founder & Chief Information Security Officer%'`).run()
  const settings = getAnalyticsSettings()
  pruneExpiredAnalytics(settings.retentionDays)

  const policyCount = (db.prepare('SELECT COUNT(*) as c FROM legal_policies').get() as { c: number }).c
  if (policyCount === 0) {
    const insertPolicy = db.prepare(
      `INSERT INTO legal_policies (
        slug, title, version, effective_date, last_updated_date, status, summary_notice,
        published_sections_json, draft_title, draft_version, draft_effective_date, draft_last_updated_date,
        draft_summary_notice, draft_sections_json, has_unpublished_draft, updated_by, published_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'system-seed', datetime('now'), datetime('now'))`,
    )
    const insertRevision = db.prepare(
      `INSERT INTO legal_policy_revisions (
        policy_slug, version, title, effective_date, last_updated_date, summary_notice,
        sections_json, change_note, published_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'system-seed')`,
    )
    for (const pol of INITIAL_POLICIES) {
      const sectionsJson = JSON.stringify(pol.sections)
      insertPolicy.run(
        pol.slug,
        pol.title,
        pol.version,
        pol.effectiveDate,
        pol.lastUpdatedDate,
        pol.status,
        pol.summaryNotice,
        sectionsJson,
        pol.title,
        pol.version,
        pol.effectiveDate,
        pol.lastUpdatedDate,
        pol.summaryNotice,
        sectionsJson,
      )
      insertRevision.run(
        pol.slug,
        pol.version,
        pol.title,
        pol.effectiveDate,
        pol.lastUpdatedDate,
        pol.summaryNotice,
        sectionsJson,
        'Initial verified policy seed',
      )
    }
  } else {
    const updateSeed = db.prepare(
      `UPDATE legal_policies
       SET title = ?, summary_notice = ?, published_sections_json = ?,
           draft_title = ?, draft_summary_notice = ?, draft_sections_json = ?
       WHERE slug = ? AND updated_by = 'system-seed'`,
    )
    for (const pol of INITIAL_POLICIES) {
      const row = db
        .prepare(`SELECT published_sections_json, updated_by FROM legal_policies WHERE slug = ?`)
        .get(pol.slug) as { published_sections_json: string; updated_by: string } | undefined
      if (!row || row.updated_by !== 'system-seed') continue
      try {
        const parsed = JSON.parse(row.published_sections_json)
        if (Array.isArray(parsed) && parsed.length < pol.sections.length) {
          const fullJson = JSON.stringify(pol.sections)
          updateSeed.run(pol.title, pol.summaryNotice, fullJson, pol.title, pol.summaryNotice, fullJson, pol.slug)
        }
      } catch {
        // Ignore malformed legacy rows
      }
    }
  }

  const cookieItemCount = (db.prepare('SELECT COUNT(*) as c FROM legal_cookie_items').get() as { c: number }).c
  if (cookieItemCount === 0) {
    const insertCookie = db.prepare(
      `INSERT INTO legal_cookie_items (
        name, provider, purpose, category, storage_type, duration, domain, consent_requirement,
        is_first_party, is_persistent, is_active, sort_order, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'system-seed')`,
    )
    for (const item of INITIAL_COOKIE_ITEMS) {
      insertCookie.run(
        item.name,
        item.provider,
        item.purpose,
        item.category,
        item.storageType,
        item.duration,
        item.domain,
        item.consentRequirement,
        item.isFirstParty ? 1 : 0,
        item.isPersistent ? 1 : 0,
        item.sortOrder,
      )
    }
  }

  const academyCatCount = (db.prepare('SELECT COUNT(*) as c FROM academy_categories').get() as { c: number }).c
  if (academyCatCount === 0) {
    const insertCat = db.prepare(
      `INSERT INTO academy_categories (slug, name, description, icon_name, sort_order, is_visible)
       VALUES (?, ?, ?, ?, ?, 1)`,
    )
    for (const cat of INITIAL_ACADEMY_CATEGORIES) {
      insertCat.run(cat.slug, cat.name, cat.description, cat.iconName, cat.sortOrder)
    }
  }

  const academyCourseCount = (db.prepare('SELECT COUNT(*) as c FROM academy_courses').get() as { c: number }).c
  if (academyCourseCount === 0) {
    const getCatId = db.prepare('SELECT id FROM academy_categories WHERE slug = ? LIMIT 1')
    const insertCourse = db.prepare(
      `INSERT INTO academy_courses (
        category_id, slug, title, short_description, skill_level, intended_audience,
        learning_topics_json, delivery_modes_json, status, is_visible, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'coming_soon', 1, ?)`,
    )
    for (const course of INITIAL_ACADEMY_COURSES) {
      const catRow = getCatId.get(course.categorySlug) as { id: number } | undefined
      if (!catRow) continue
      insertCourse.run(
        catRow.id,
        course.slug,
        course.title,
        course.shortDescription,
        course.skillLevel,
        course.intendedAudience,
        JSON.stringify(course.learningTopics),
        JSON.stringify(course.deliveryModes),
        course.sortOrder,
      )
    }
  }
}

seedDatabase()
