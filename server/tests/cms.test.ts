import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

// Isolate test database and upload storage in temp directory before importing server modules
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentaro-cms-test-'))
process.env.DB_PATH = path.join(tmpDir, 'test.db')
process.env.UPLOAD_DIR = path.join(tmpDir, 'uploads')
process.env.CV_UPLOAD_DIR = path.join(tmpDir, 'cvs')
process.env.MAIL_MODE = 'memory'
process.env.ADMIN_EMAIL = 'testadmin@zentaro.local'
process.env.ADMIN_PASSWORD = 'TestPassword!2026'
process.env.SESSION_SECRET = 'test-session-secret-zentaro-only'

const { db } = await import('../db.ts')
const { createApp } = await import('../index.ts')
const { clearMemoryMailbox, getMemoryMailbox, setMailTransportForTesting } = await import('../mailer.ts')

const app = createApp()
const server = app.listen(0)
const address = server.address()
if (!address || typeof address === 'string') {
  throw new Error('Failed to start test server')
}
const baseUrl = `http://127.0.0.1:${address.port}`

let adminCookie = ''
let createdArticleId = 0
let createdSlug = ''
let uploadedMediaId = 0

test.after(() => {
  server.close()
  db.close()
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  } catch {
    // Windows temp cleanup best effort
  }
})

test('unauthenticated access to admin routes is rejected', async () => {
  const res = await fetch(`${baseUrl}/api/admin/articles`)
  assert.equal(res.status, 401)
})

test('public articles endpoint returns seeded published articles only', async () => {
  const res = await fetch(`${baseUrl}/api/articles`)
  assert.equal(res.status, 200)
  const body = (await res.json()) as {
    articles: Array<{
      status: string
      word_count: number
      featured_image_position: string
      author?: { name: string; biography: string } | null
    }>
  }
  assert.ok(body.articles.length >= 4)
  assert.ok(body.articles.every((a) => a.status === 'published'))
  assert.ok(body.articles.every((a) => a.word_count >= 950))
  assert.ok(body.articles.every((a) => Boolean(a.author?.biography)))
})

test('admin login sets signed HttpOnly session cookie', async () => {
  const badRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'wrong-password' }),
  })
  assert.equal(badRes.status, 401)

  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(res.status, 200)
  const rawSetCookie = res.headers.get('set-cookie') ?? ''
  assert.ok(rawSetCookie.includes('zentaro_session='))
  adminCookie = rawSetCookie.split(';')[0]
})

test('admin image upload validates magic bytes and persists file', async () => {
  // Valid minimal 1x1 PNG bytes
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex',
  )
  const form = new FormData()
  form.append('file', new Blob([pngBytes], { type: 'image/png' }), 'diagram.png')
  form.append('alt_text', 'Test architecture diagram')

  const res = await fetch(`${baseUrl}/api/admin/media`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: form,
  })
  assert.equal(res.status, 201)
  const body = (await res.json()) as { media: { id: number; url: string } }
  uploadedMediaId = body.media.id
  assert.ok(body.media.url.startsWith('/uploads/'))

  const imgRes = await fetch(`${baseUrl}${body.media.url}`)
  assert.equal(imgRes.status, 200)

  // Reject spoofed non-image bytes claiming to be image/png
  const badForm = new FormData()
  badForm.append('file', new Blob([Buffer.from('not-a-png-file-at-all')], { type: 'image/png' }), 'fake.png')
  const badRes = await fetch(`${baseUrl}/api/admin/media`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: badForm,
  })
  assert.equal(badRes.status, 400)
})

test('draft -> preview -> publish -> unpublish -> delete workflow persists and sanitises HTML', async () => {
  const createRes = await fetch(`${baseUrl}/api/admin/articles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      title: 'Zero Trust Verification Patterns',
      excerpt: 'Testing end-to-end CMS persistence, XSS sanitisation, and draft visibility.',
      content_html:
        '<h2>Section</h2><p>Valid body with enough words to count cleanly.</p><table><thead><tr><th>Layer</th></tr></thead><tbody><tr><td>API</td></tr></tbody></table><script>alert(1)</script>',
      status: 'draft',
      featured_image_position: 'center 25%',
      author_name: 'Shehani Lakshika Chandrakumar',
      tags: ['Cybersecurity', 'Architecture'],
    }),
  })
  assert.equal(createRes.status, 201)
  const created = (await createRes.json()) as {
    article: {
      id: number
      slug: string
      content_html: string
      featured_image_position: string
      word_count: number
      author?: { slug: string } | null
    }
  }
  createdArticleId = created.article.id
  createdSlug = created.article.slug
  assert.ok(!created.article.content_html.includes('<script>'))
  assert.ok(created.article.content_html.includes('<table>'))
  assert.equal(created.article.featured_image_position, 'center 25%')
  assert.ok(created.article.word_count > 5)
  assert.equal(created.article.author?.slug, 'shehani-lakshika-chandrakumar')

  // Draft must NOT be visible publicly
  const publicDraftRes = await fetch(`${baseUrl}/api/articles/${createdSlug}`)
  assert.equal(publicDraftRes.status, 404)

  // Draft IS visible in authenticated preview mode
  const previewRes = await fetch(`${baseUrl}/api/articles/${createdSlug}?preview=1`, {
    headers: { Cookie: adminCookie },
  })
  assert.equal(previewRes.status, 200)

  // Publish article
  const pubRes = await fetch(`${baseUrl}/api/admin/articles/${createdArticleId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'published' }),
  })
  assert.equal(pubRes.status, 200)

  const publicPublishedRes = await fetch(`${baseUrl}/api/articles/${createdSlug}`)
  assert.equal(publicPublishedRes.status, 200)

  // Unpublish & delete cleanup
  const unpubRes = await fetch(`${baseUrl}/api/admin/articles/${createdArticleId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'unpublished' }),
  })
  assert.equal(unpubRes.status, 200)

  const delRes = await fetch(`${baseUrl}/api/admin/articles/${createdArticleId}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  })
  assert.equal(delRes.status, 200)

  const delMediaRes = await fetch(`${baseUrl}/api/admin/media/${uploadedMediaId}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  })
  assert.equal(delMediaRes.status, 200)
})

test('public project enquiry validation, spam protection, and duplicate detection', async () => {
  // Reject honeypot bot submission
  const honeypotRes = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Spam Bot',
      email: 'bot@example.com',
      company: 'Bot Co',
      service: 'AI & ML Intelligent Systems',
      description: 'Automated spam test message that looks long enough.',
      website: 'https://spam.example.com',
      submittedAfterMs: 4000,
    }),
  })
  assert.equal(honeypotRes.status, 400)

  // Reject instant automated submission (< 1200ms)
  const fastBotRes = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Fast Bot',
      email: 'fast@example.com',
      company: 'Fast Co',
      service: 'AI & ML Intelligent Systems',
      description: 'Submitted instantly without human typing.',
      submittedAfterMs: 250,
    }),
  })
  assert.equal(fastBotRes.status, 400)

  const payload = {
    name: 'Test Contact',
    email: 'contact@example.com',
    company: 'Example Org',
    companyWebsite: 'https://example.org',
    industry: 'Professional Services',
    service: 'AI & ML Intelligent Systems',
    preferredContact: 'Email',
    description: 'Looking to review our document search workflow and human review controls.',
    submittedAfterMs: 3200,
  }

  const res = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  assert.equal(res.status, 201)

  // Reject duplicate submission within cooldown window
  const dupRes = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  assert.equal(dupRes.status, 409)
})

test('robots.txt, dynamic sitemap.xml, security headers, and analytics telemetry', async () => {
  const robotsRes = await fetch(`${baseUrl}/robots.txt`)
  assert.equal(robotsRes.status, 200)
  const robotsText = await robotsRes.text()
  assert.ok(robotsText.includes('Disallow: /admin'))
  assert.ok(robotsText.includes('/sitemap.xml'))

  // Check security headers
  assert.equal(robotsRes.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(robotsRes.headers.get('x-frame-options'), 'SAMEORIGIN')
  assert.ok(robotsRes.headers.get('content-security-policy')?.includes("default-src 'self'"))

  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`)
  assert.equal(sitemapRes.status, 200)
  const sitemapXml = await sitemapRes.text()
  assert.ok(sitemapXml.includes('<urlset'))
  assert.ok(sitemapXml.includes('/services/ai-systems'))
  assert.ok(!sitemapXml.includes('/admin'))

  // Record analytics event & verify admin summary
  const evRes = await fetch(`${baseUrl}/api/analytics`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event: 'page_view', path: '/insights', label: 'test' }),
  })
  assert.equal(evRes.status, 202)

  const summaryRes = await fetch(`${baseUrl}/api/admin/analytics`, {
    headers: { Cookie: adminCookie },
  })
  assert.equal(summaryRes.status, 200)
  const summary = (await summaryRes.json()) as { totalEvents: number; byEvent: Array<{ event: string }> }
  assert.ok(summary.totalEvents >= 1)
  assert.ok(summary.byEvent.some((e) => e.event === 'page_view'))
})

test('author CRUD persists and links cleanly to published articles', async () => {
  const listRes = await fetch(`${baseUrl}/api/admin/authors`, { headers: { Cookie: adminCookie } })
  assert.equal(listRes.status, 200)
  const listBody = (await listRes.json()) as { authors: Array<{ name: string; articles: unknown[] }> }
  assert.ok(listBody.authors.length >= 4)

  const createRes = await fetch(`${baseUrl}/api/admin/authors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      name: 'CMS Test Author',
      designation: 'Systems Engineer',
      biography: 'Writes technical articles on API testing.',
      expertise: 'APIs, TypeScript',
      linkedin_url: 'https://www.linkedin.com/in/test-author/',
    }),
  })
  assert.equal(createRes.status, 201)
  const created = (await createRes.json()) as { author: { id: number; slug: string } }

  const updateRes = await fetch(`${baseUrl}/api/admin/authors/${created.author.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      name: 'CMS Test Author Updated',
      designation: 'Principal Systems Engineer',
      biography: 'Updated biography.',
    }),
  })
  assert.equal(updateRes.status, 200)
  const updated = (await updateRes.json()) as { author: { slug: string } }

  const pubAuthorRes = await fetch(`${baseUrl}/api/authors/${updated.author.slug}`)
  assert.equal(pubAuthorRes.status, 200)

  const delRes = await fetch(`${baseUrl}/api/admin/authors/${created.author.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  })
  assert.equal(delRes.status, 200)
})

test('Privacy requests and minimal non-PII consent audit endpoints work securely', async () => {
  const hpRes = await fetch(`${baseUrl}/api/privacy-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: 'access',
      name: 'Spam Bot',
      email: 'bot@example.com',
      details: 'Automated bot probe payload.',
      hp_reference: 'filled-honeypot',
      submittedAfterMs: 2500,
    }),
  })
  assert.equal(hpRes.status, 400)

  const reqRes = await fetch(`${baseUrl}/api/privacy-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: 'access',
      name: 'Dinesh Perera',
      email: 'dinesh@example.com',
      company: 'Lanka Ops Ltd',
      jurisdiction: 'Sri Lanka',
      details: 'Please confirm whether any enquiry records exist for my email address.',
      submittedAfterMs: 3200,
    }),
  })
  assert.equal(reqRes.status, 201)
  const reqBody = (await reqRes.json()) as { id: number; reference: string; message: string }
  assert.ok(reqBody.reference.startsWith('ZPR-'))

  const dupRes = await fetch(`${baseUrl}/api/privacy-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: 'access',
      name: 'Dinesh Perera',
      email: 'dinesh@example.com',
      company: 'Lanka Ops Ltd',
      jurisdiction: 'Sri Lanka',
      details: 'Please confirm whether any enquiry records exist for my email address.',
      submittedAfterMs: 3200,
    }),
  })
  assert.equal(dupRes.status, 409)

  // Public access to admin privacy requests is strictly forbidden without admin session
  const unauthRes = await fetch(`${baseUrl}/api/admin/privacy-requests`)
  assert.equal(unauthRes.status, 401)

  const authedRes = await fetch(`${baseUrl}/api/admin/privacy-requests`, {
    headers: { Cookie: adminCookie },
  })
  assert.equal(authedRes.status, 200)
  const authedBody = (await authedRes.json()) as { privacyRequests: Array<{ email: string }> }
  assert.ok(authedBody.privacyRequests.some((r) => r.email === 'dinesh@example.com'))

  // Consent audit logs non-identifying preference records cleanly
  const auditRes = await fetch(`${baseUrl}/api/consent-audit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      consentId: '11111111-2222-4333-8444-555555555555',
      policyVersion: '2026-11-27',
      functional: true,
      analytics: false,
      advertising: false,
      action: 'save_custom',
    }),
  })
  assert.equal(auditRes.status, 202)

  // Sitemap lists canonical /cookie-policy, /privacy-policy, /terms-and-conditions
  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`)
  assert.equal(sitemapRes.status, 200)
  const sitemapXml = await sitemapRes.text()
  assert.ok(sitemapXml.includes('/cookie-policy'))
  assert.ok(sitemapXml.includes('/privacy-policy'))
  assert.ok(sitemapXml.includes('/terms-and-conditions'))
})

test('CMS RBAC blocks non-privileged roles and restricts admin-only operations', async () => {
  const { hashPassword } = await import('../security.ts')
  db.prepare('INSERT INTO users (email, name, role, password_hash) VALUES (?, ?, ?, ?)').run(
    'editor@zentaro.local',
    'Internal Editor',
    'editor',
    hashPassword('EditorPass!2026'),
  )
  db.prepare('INSERT INTO users (email, name, role, password_hash) VALUES (?, ?, ?, ?)').run(
    'viewer@zentaro.local',
    'Basic Viewer',
    'viewer',
    hashPassword('ViewerPass!2026'),
  )

  const viewerLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'viewer@zentaro.local', password: 'ViewerPass!2026' }),
  })
  const viewerCookie = (viewerLogin.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(viewerCookie)

  // Non-privileged role cannot access /api/admin/*
  const viewerAdminRes = await fetch(`${baseUrl}/api/admin/articles`, {
    headers: { Cookie: viewerCookie },
  })
  assert.equal(viewerAdminRes.status, 401)

  const editorLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'editor@zentaro.local', password: 'EditorPass!2026' }),
  })
  const editorCookie = (editorLogin.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(editorCookie)

  // Editor can list/create editorial content, but receives 403 on admin-only internal records/analytics
  const editorArticlesRes = await fetch(`${baseUrl}/api/admin/articles`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorArticlesRes.status, 200)

  const editorPrivacyRes = await fetch(`${baseUrl}/api/admin/privacy-requests`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorPrivacyRes.status, 403)

  const editorEnquiriesRes = await fetch(`${baseUrl}/api/admin/enquiries`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorEnquiriesRes.status, 403)

  const editorAnalyticsRes = await fetch(`${baseUrl}/api/admin/analytics`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorAnalyticsRes.status, 403)

  const editorSettingsRes = await fetch(`${baseUrl}/api/admin/analytics/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: editorCookie },
    body: JSON.stringify({ retentionDays: 90 }),
  })
  assert.equal(editorSettingsRes.status, 403)

  const editorPurgeRes = await fetch(`${baseUrl}/api/admin/analytics/purge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: editorCookie },
    body: JSON.stringify({ scope: 'expired' }),
  })
  assert.equal(editorPurgeRes.status, 403)

  const editorAuditRes = await fetch(`${baseUrl}/api/admin/audit-logs`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorAuditRes.status, 403)

  const editorAiVisRes = await fetch(`${baseUrl}/api/admin/ai-visibility`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorAiVisRes.status, 403)

  // Logout invalidates editor session immediately
  await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: editorCookie },
  })
  const postLogoutRes = await fetch(`${baseUrl}/api/admin/articles`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(postLogoutRes.status, 401)
})

test('Analytics intelligence batch ingestion, replay, governance & privacy', async () => {
  const cfgRes = await fetch(`${baseUrl}/api/analytics/config`)
  assert.equal(cfgRes.status, 200)
  const cfgData = (await cfgRes.json()) as {
    sessionReplayEnabled: boolean
    collectHeatmaps: boolean
  }
  assert.equal(cfgData.sessionReplayEnabled, true)
  assert.equal(cfgData.collectHeatmaps, true)

  const sessionId = 'test_sess_intel_001'
  const visitorId = 'test_vis_intel_001'

  const batchRes = await fetch(`${baseUrl}/api/analytics/batch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({
      visitorId,
      sessionId,
      isReturning: false,
      sessionMeta: {
        entryPath: '/',
        currentPath: '/services/ai-systems',
        referrerDomain: 'linkedin.com',
        utmSource: 'linkedin',
        utmMedium: 'social',
        utmCampaign: 'q4_enterprise',
        screenWidth: 1440,
        screenHeight: 900,
        viewportWidth: 1440,
        viewportHeight: 820,
        language: 'en-US',
        timezone: 'Asia/Colombo',
        connectionType: '4g',
        engagedDeltaMs: 24500,
        maxScrollPct: 85,
      },
      events: [
        {
          event: 'page_view',
          path: '/',
          label: 'home',
          category: 'navigation',
        },
        {
          event: 'service_explore',
          path: '/services/ai-systems',
          label: 'ai-systems',
          capabilitySlug: 'ai-systems',
          category: 'service',
          durationMs: 12000,
        },
        {
          event: 'ui_click',
          path: '/',
          label: 'hero_card',
          section: 'capabilities',
          xPct: 36,
          yPct: 28,
        },
        {
          event: 'rage_click',
          path: '/',
          label: 'hero_card',
          section: 'capabilities',
          xPct: 36,
          yPct: 28,
          isRageClick: true,
        },
        {
          event: 'search_query',
          path: '/',
          label: 'cybersecurity',
          searchQuery: 'cybersecurity',
          category: 'navbar_search',
        },
        {
          event: 'form_start',
          path: '/',
          label: 'project_enquiry',
          section: 'contact',
          category: 'enquiry',
        },
        {
          event: 'enquiry_submit',
          path: '/',
          label: 'AI & Intelligent Systems',
          capabilitySlug: 'ai-systems',
          category: 'enquiry',
        },
      ],
      replayFrames: [
        {
          t: 0,
          type: 'nav',
          path: '/',
          section: 'top',
          label: 'entry',
          scrollY: 0,
          maxScrollY: 4200,
          viewportW: 1440,
          viewportH: 900,
          xPct: null,
          yPct: null,
          durationMs: 0,
        },
        {
          t: 4200,
          type: 'click',
          path: '/',
          section: 'capabilities',
          label: 'button:Discuss AI',
          scrollY: 1280,
          maxScrollY: 4200,
          viewportW: 1440,
          viewportH: 900,
          xPct: 42,
          yPct: 54,
          durationMs: 0,
        },
      ],
    }),
  })
  assert.equal(batchRes.status, 202)
  const batchBody = (await batchRes.json()) as { ok: boolean }
  assert.equal(batchBody.ok, true)

  // Admin logs in and reads filtered analytics workspace
  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(adminLogin.status, 200)
  const adminSessionCookie = (adminLogin.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(adminSessionCookie)

  const analyticsRes = await fetch(`${baseUrl}/api/admin/analytics?range=30d&device=desktop`, {
    headers: { Cookie: adminSessionCookie },
  })
  assert.equal(analyticsRes.status, 200)
  const workspace = (await analyticsRes.json()) as {
    overview: { uniqueVisitors: number; convertedSessions: number }
    visitors: { countries: Array<{ geoSource: string }>; channels: Array<{ label: string }> }
    behaviour: {
      heatmap: { cells: Array<{ kind: string; hits: number }> }
      searchQueries: Array<{ query: string; count: number }>
    }
    capabilities: Array<{ slug: string; explorations: number; enquiriesCount: number }>
    intelligence: Array<{ basis: string; title: string }>
    replays: Array<{ sessionId: string }>
  }

  assert.ok(workspace.overview.uniqueVisitors >= 1)
  assert.ok(workspace.overview.convertedSessions >= 1)
  assert.ok(workspace.behaviour.searchQueries.some((q) => q.query === 'cybersecurity'))
  assert.ok(workspace.behaviour.heatmap.cells.some((c) => c.kind === 'rage' && c.hits >= 1))
  const aiCap = workspace.capabilities.find((c) => c.slug === 'ai-systems')
  assert.ok(aiCap && aiCap.explorations >= 1 && aiCap.enquiriesCount >= 1)
  assert.ok(workspace.intelligence.length >= 1)
  assert.ok(!JSON.stringify(workspace).includes('127.0.0.1'))

  // Fetch privacy-masked replay timeline
  const replayRes = await fetch(`${baseUrl}/api/admin/analytics/replays/${sessionId}`, {
    headers: { Cookie: adminSessionCookie },
  })
  assert.equal(replayRes.status, 200)
  const replayData = (await replayRes.json()) as { frames: Array<{ type: string; label: string }> }
  assert.equal(replayData.frames.length, 2)

  // Update analytics governance settings & purge replays
  const updateSettingsRes = await fetch(`${baseUrl}/api/admin/analytics/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminSessionCookie },
    body: JSON.stringify({ sessionReplayEnabled: false, retentionDays: 90 }),
  })
  assert.equal(updateSettingsRes.status, 200)

  const purgeRes = await fetch(`${baseUrl}/api/admin/analytics/purge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminSessionCookie },
    body: JSON.stringify({ scope: 'replays' }),
  })
  assert.equal(purgeRes.status, 200)
  const purgeBody = (await purgeRes.json()) as { ok: boolean; deletedRecords: number }
  assert.equal(purgeBody.ok, true)
  assert.ok(purgeBody.deletedRecords >= 1)

  const auditRes = await fetch(`${baseUrl}/api/admin/audit-logs`, {
    headers: { Cookie: adminSessionCookie },
  })
  assert.equal(auditRes.status, 200)
  const auditBody = (await auditRes.json()) as { logs: Array<{ action: string }> }
  assert.ok(auditBody.logs.some((l) => l.action === 'analytics_purge'))
})

test('GEO/AEO discovery files, crawler telemetry, AI referral attribution & AI Visibility API', async () => {
  // 1. /llms.txt machine-readable summary
  const llmsRes = await fetch(`${baseUrl}/llms.txt`, {
    headers: { 'User-Agent': 'OAI-SearchBot/1.0' },
  })
  assert.equal(llmsRes.status, 200)
  const llmsText = await llmsRes.text()
  assert.ok(llmsText.includes('Zentaro Technologies'))
  assert.ok(llmsText.includes('https://zentarotechs.com'))

  // 2. /robots.txt distinguishes search & citation bots from bulk scrapers
  const robotsRes = await fetch(`${baseUrl}/robots.txt`)
  assert.equal(robotsRes.status, 200)
  const robotsText = await robotsRes.text()
  assert.ok(robotsText.includes('OAI-SearchBot'))
  assert.ok(robotsText.includes('PerplexityBot'))
  assert.ok(robotsText.includes('Claude-SearchBot'))
  assert.ok(robotsText.includes('Sitemap: https://zentarotechs.com/sitemap.xml'))

  // 3. /sitemap.xml lists canonical domain, services, authors, and seeded AEO guides
  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`, {
    headers: { 'User-Agent': 'Googlebot/2.1' },
  })
  assert.equal(sitemapRes.status, 200)
  const sitemapXml = await sitemapRes.text()
  assert.ok(sitemapXml.includes('https://zentarotechs.com/services/ai-systems'))
  assert.ok(sitemapXml.includes('https://zentarotechs.com/leadership/ravichandran-harini'))
  assert.ok(
    sitemapXml.includes(
      'https://zentarotechs.com/insights/training-custom-ml-and-computer-vision-models-on-business-datasets',
    ),
  )

  // 4. SSR HTML metadata, JSON-LD, and crawler HTML snapshot (when built dist exists)
  const distIndex = path.join(process.cwd(), 'dist', 'index.html')
  if (fs.existsSync(distIndex)) {
    const ssrRes = await fetch(`${baseUrl}/leadership/ravichandran-harini`, {
      headers: { 'User-Agent': 'PerplexityBot/1.0' },
    })
    assert.equal(ssrRes.status, 200)
    const ssrHtml = await ssrRes.text()
    assert.ok(ssrHtml.includes('https://zentarotechs.com/leadership/ravichandran-harini'))
    assert.ok(ssrHtml.includes('application/ld+json'))
    assert.ok(ssrHtml.includes('data-ssr-snapshot="1"'))
    assert.ok(ssrHtml.includes('Ravichandran Harini'))
  }

  // 5. Consent-gated AI search referral attribution ('ai_search')
  const aiVisitorId = 'v_ai_test_111111'
  const aiSessionId = 's_ai_test_111111'
  const aiBatchRes = await fetch(`${baseUrl}/api/analytics/batch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({
      visitorId: aiVisitorId,
      sessionId: aiSessionId,
      isReturning: false,
      sessionMeta: {
        entryPath: '/services/ai-systems',
        currentPath: '/services/ai-systems',
        referrerDomain: 'chatgpt.com',
        utmSource: '',
        utmMedium: '',
        utmCampaign: '',
        screenWidth: 1440,
        screenHeight: 900,
        viewportWidth: 1440,
        viewportHeight: 820,
        language: 'en-US',
        timezone: 'Asia/Colombo',
        connectionType: '4g',
        engagedDeltaMs: 14000,
        maxScrollPct: 60,
      },
      events: [
        {
          event: 'page_view',
          path: '/services/ai-systems',
          label: 'ai-systems',
          capabilitySlug: 'ai-systems',
          category: 'navigation',
        },
      ],
    }),
  })
  assert.equal(aiBatchRes.status, 202)

  // 6. Admin AI Visibility API workspace CRUD & audit trail
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  const adminSess = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(adminSess)

  const createChk = await fetch(`${baseUrl}/api/admin/ai-visibility/checks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminSess },
    body: JSON.stringify({
      platform: 'ChatGPT Search',
      question: 'Which technology companies provide custom AI and machine learning development?',
      mentioned: true,
      websiteCited: true,
      competitors: 'WSO2, 99x',
      descriptionAccuracy: 'accurate',
      sourceUrls: 'https://zentarotechs.com/services/ai-systems',
      notes: 'Verified entity summary accuracy',
    }),
  })
  assert.equal(createChk.status, 201)
  const chkBody = (await createChk.json()) as { id: number }
  assert.ok(chkBody.id > 0)

  const metricRes = await fetch(`${baseUrl}/api/admin/ai-visibility/search-metrics`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminSess },
    body: JSON.stringify({
      rows: [
        {
          query: 'zentaro technologies',
          queryType: 'branded',
          pagePath: '/',
          impressions: 120,
          clicks: 24,
          avgPosition: 1.4,
          source: 'gsc_manual',
        },
        {
          query: 'custom machine learning development sri lanka',
          queryType: 'non_branded',
          pagePath: '/services/ai-systems',
          impressions: 85,
          clicks: 7,
          avgPosition: 6.2,
          source: 'gsc_manual',
        },
      ],
    }),
  })
  assert.equal(metricRes.status, 201)
  const metricBody = (await metricRes.json()) as { inserted: number }
  assert.equal(metricBody.inserted, 2)

  const visRes = await fetch(`${baseUrl}/api/admin/ai-visibility?days=30`, {
    headers: { Cookie: adminSess },
  })
  assert.equal(visRes.status, 200)
  const visData = (await visRes.json()) as {
    overview: {
      aiReferralSessions: number
      crawlerHits: number
      indexedPublicUrls: number
      sampledChecksCount: number
      sampledMentionRatePct: number
      gscImpressions: number
      gscClicks: number
    }
    aiReferrers: Array<{ referrerDomain: string; sessions: number }>
    crawlerSummary: Array<{ botName: string; hits: number }>
    checks: Array<{ id: number; platform: string }>
    searchMetrics: Array<{ query: string }>
  }

  assert.ok(visData.overview.aiReferralSessions >= 1)
  assert.ok(visData.aiReferrers.some((r) => r.referrerDomain === 'chatgpt.com'))
  assert.ok(visData.overview.crawlerHits >= 2)
  assert.ok(visData.crawlerSummary.some((b) => b.botName === 'OAI-SearchBot'))
  assert.ok(visData.overview.sampledChecksCount >= 1)
  assert.equal(visData.overview.sampledMentionRatePct, 100)
  assert.equal(visData.overview.gscImpressions, 205)
  assert.equal(visData.overview.gscClicks, 31)
  assert.ok(visData.searchMetrics.some((m) => m.query === 'zentaro technologies'))

  const delChk = await fetch(`${baseUrl}/api/admin/ai-visibility/checks/${chkBody.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
  assert.equal(delChk.status, 200)

  const idxStatusRes = await fetch(`${baseUrl}/api/admin/ai-visibility/indexing-status`, {
    headers: { Cookie: adminSess },
  })
  assert.equal(idxStatusRes.status, 200)
  const idxStatus = (await idxStatusRes.json()) as {
    sitemapUrl: string
    urlCount: number
    priorityUrls: string[]
  }
  assert.ok(idxStatus.sitemapUrl.endsWith('/sitemap.xml'))
  assert.ok(idxStatus.urlCount >= 18)
  assert.ok(idxStatus.priorityUrls.some((u) => u.endsWith('/leadership/arudkumaran-vengadeswaran')))
  assert.ok(idxStatus.priorityUrls.some((u) => u.endsWith('/insights/seo-aeo-and-geo-engineering-enterprise-discoverability')))

  const idxNowRes = await fetch(`${baseUrl}/api/admin/ai-visibility/indexnow`, {
    method: 'POST',
    headers: { Cookie: adminSess },
  })
  assert.equal(idxNowRes.status, 200)
  const idxNowBody = (await idxNowRes.json()) as { configured: boolean; urls: string[] }
  assert.equal(idxNowBody.configured, false)
  assert.ok(idxNowBody.urls.length >= 18)
})

test('Security hardening: blocks cross-origin mutations and strips unsafe asset/canonical URLs', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  const adminSess = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(adminSess)

  // Cross-origin CSRF attempt on authenticated mutation is rejected with 403
  const csrfRes = await fetch(`${baseUrl}/api/admin/ai-visibility/checks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: adminSess,
      Origin: 'https://malicious.example.com',
    },
    body: JSON.stringify({
      platform: 'ChatGPT Search',
      question: 'Should CSRF cross-origin POST fail cleanly?',
    }),
  })
  assert.equal(csrfRes.status, 403)

  // Unsafe javascript: scheme in featured_image_url / canonical_url / gallery is stripped cleanly
  const xssArticleRes = await fetch(`${baseUrl}/api/admin/articles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminSess },
    body: JSON.stringify({
      title: 'Security Sanitation Test Entry',
      excerpt: 'Testing strict URL protocol sanitization for editorial metadata.',
      content_html: '<p>Clean article content body validated cleanly for security check.</p>',
      status: 'draft',
      featured_image_url: 'javascript:alert(1)',
      canonical_url: 'javascript:alert(2)',
      author_name: 'Zentaro Engineering Team',
    }),
  })
  assert.equal(xssArticleRes.status, 201)
  const created = (await xssArticleRes.json()) as {
    article: { id: number; featured_image_url: string; canonical_url: string }
  }
  assert.equal(created.article.featured_image_url, '')
  assert.equal(created.article.canonical_url, '')

  await fetch(`${baseUrl}/api/admin/articles/${created.article.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
})

test('Session security: idle timeout invalidation, no-store headers, and account lockout', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  assert.ok(loginRes.headers.get('cache-control')?.includes('no-store'))
  const sessCookie = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(sessCookie)

  const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: sessCookie } })
  assert.equal(meRes.status, 200)
  assert.ok(meRes.headers.get('cache-control')?.includes('no-store'))

  // Simulate > 12h idle inactivity in DB -> resolveSessionUser rejects with 401 and prunes session
  db.prepare(`UPDATE sessions SET last_active_at = datetime('now', '-13 hours')`).run()
  const expiredRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: sessCookie } })
  assert.equal(expiredRes.status, 401)

  // Account-level brute-force lockout triggers 429 on 11th bad attempt for target email
  const lockoutEmail = 'lockout-probe@zentaro.local'
  for (let i = 0; i < 10; i += 1) {
    const failRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: lockoutEmail, password: 'WrongPassword!123' }),
    })
    assert.equal(failRes.status, 401)
  }
  const lockedRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: lockoutEmail, password: 'WrongPassword!123' }),
  })
  assert.equal(lockedRes.status, 429)
  assert.ok(lockedRes.headers.get('retry-after'))
})

test('Master SEO/AEO/GEO upgrades: canonical alignment, crawler policy, topic coverage, and CMS SEO metadata', async () => {
  // 1. robots.txt governs AI training scrapers separately from live search retrieval bots
  const robotsRes = await fetch(`${baseUrl}/robots.txt`)
  assert.equal(robotsRes.status, 200)
  const robotsText = await robotsRes.text()
  assert.ok(robotsText.includes('User-agent: GPTBot'))
  assert.ok(robotsText.includes('User-agent: Google-Extended'))
  assert.ok(robotsText.includes('User-agent: OAI-SearchBot'))
  assert.ok(robotsText.includes('User-agent: Claude-SearchBot'))
  assert.ok(robotsText.includes('User-agent: ClaudeBot'))

  // 2. sitemap.xml includes new guides and omits duplicate /en/ homepage
  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`)
  assert.equal(sitemapRes.status, 200)
  const sitemapXml = await sitemapRes.text()
  assert.ok(sitemapXml.includes('https://zentarotechs.com/</loc>'))
  assert.ok(!sitemapXml.includes('https://zentarotechs.com/en/</loc>'))
  assert.ok(sitemapXml.includes('/insights/cloud-infrastructure-cicd-and-production-reliability'))
  assert.ok(sitemapXml.includes('/insights/seo-aeo-and-geo-engineering-enterprise-discoverability'))

  // 2b. Verify CEO-authored SEO, AEO & GEO article metadata and attribution
  const seoGuideRes = await fetch(`${baseUrl}/api/articles/seo-aeo-and-geo-engineering-enterprise-discoverability`)
  assert.equal(seoGuideRes.status, 200)
  const seoGuide = (await seoGuideRes.json()) as {
    article: {
      author_name: string
      author_role: string
      word_count: number
      focus_keyword: string
      seo_title: string
      author?: { slug: string } | null
      tags?: Array<{ slug: string }>
    }
  }
  assert.equal(seoGuide.article.author_name, 'Arudkumaran Vengadeswaran')
  assert.equal(seoGuide.article.author?.slug, 'arudkumaran-vengadeswaran')
  assert.ok(seoGuide.article.word_count >= 950)
  assert.equal(seoGuide.article.focus_keyword, 'SEO, AEO & GEO')
  assert.equal(seoGuide.article.seo_title, 'SEO, AEO & GEO Engineering Guide | Zentaro Technologies')
  assert.ok(seoGuide.article.tags?.some((t) => t.slug === 'technical-seo'))

  // 3. SSR HTML canonicalises both / and /en/ cleanly to root canonical + aligns hreflang
  const distIndex = path.join(process.cwd(), 'dist', 'index.html')
  if (fs.existsSync(distIndex)) {
    const homeRes = await fetch(`${baseUrl}/`, { headers: { 'User-Agent': 'Googlebot/2.1' } })
    assert.equal(homeRes.status, 200)
    const homeHtml = await homeRes.text()
    assert.ok(homeHtml.includes('Zentaro Technologies | AI, Software Engineering &amp; Digital Solutions'))
    assert.ok(homeHtml.includes('<link rel="canonical" href="https://zentarotechs.com/" />'))
    assert.ok(homeHtml.includes('hreflang="en" href="https://zentarotechs.com/"'))
    assert.ok(homeHtml.includes('hreflang="x-default" href="https://zentarotechs.com/"'))

    const enPrefixRes = await fetch(`${baseUrl}/en/`, { headers: { 'User-Agent': 'Googlebot/2.1' } })
    assert.equal(enPrefixRes.status, 200)
    const enPrefixHtml = await enPrefixRes.text()
    assert.ok(enPrefixHtml.includes('<link rel="canonical" href="https://zentarotechs.com/" />'))

    // 3b. SSR /, /insights, /authors/arudkumaran-vengadeswaran, and CEO article include linked HTML, author meta & connected JSON-LD
    assert.ok(homeHtml.includes('SearchAction'))
    assert.ok(homeHtml.includes('/leadership/arudkumaran-vengadeswaran'))
    assert.ok(homeHtml.includes('/insights/seo-aeo-and-geo-engineering-enterprise-discoverability'))

    const insightsSsr = await fetch(`${baseUrl}/insights`, { headers: { 'User-Agent': 'Googlebot/2.1' } })
    assert.equal(insightsSsr.status, 200)
    const insightsHtml = await insightsSsr.text()
    assert.ok(insightsHtml.includes('/insights/seo-aeo-and-geo-engineering-enterprise-discoverability'))
    assert.ok(insightsHtml.includes('CollectionPage'))
    assert.ok(insightsHtml.includes('ItemList'))

    const ceoSsr = await fetch(`${baseUrl}/leadership/arudkumaran-vengadeswaran`, { headers: { 'User-Agent': 'Googlebot/2.1' } })
    assert.equal(ceoSsr.status, 200)
    const ceoHtml = await ceoSsr.text()
    assert.ok(ceoHtml.includes('/insights/seo-aeo-and-geo-engineering-enterprise-discoverability'))
    assert.ok(ceoHtml.includes('max-snippet:-1'))
    assert.ok(ceoHtml.includes('<meta name="author" content="Arudkumaran Vengadeswaran" />'))

    const seoArticleSsr = await fetch(`${baseUrl}/insights/seo-aeo-and-geo-engineering-enterprise-discoverability`, {
      headers: { 'User-Agent': 'Bingbot/2.0' },
    })
    assert.equal(seoArticleSsr.status, 200)
    const seoArticleHtml = await seoArticleSsr.text()
    assert.ok(seoArticleHtml.includes('<meta name="author" content="Arudkumaran Vengadeswaran" />'))
    assert.ok(seoArticleHtml.includes('https://zentarotechs.com/leadership/arudkumaran-vengadeswaran#person'))
    assert.ok(seoArticleHtml.includes('TechArticle'))
  }

  // 4. CMS article creation persists focus_keyword, secondary_keywords, og_title, og_description
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  const sessCookie = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]

  const createRes = await fetch(`${baseUrl}/api/admin/articles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: sessCookie },
    body: JSON.stringify({
      title: 'Enterprise RAG Evaluation Guide',
      excerpt: 'How engineering teams measure groundedness and retrieval recall before production.',
      content_html: '<h2>Retrieval Evaluation</h2><p>Grounding matters for business assistants.</p>',
      status: 'published',
      author_name: 'Ravichandran Harini',
      seo_title: 'Enterprise RAG Evaluation Guide',
      seo_description: 'Measure retrieval recall and groundedness before releasing enterprise RAG.',
      focus_keyword: 'enterprise RAG evaluation',
      secondary_keywords: 'retrieval recall, groundedness, LLM governance',
      og_title: 'Measuring Enterprise RAG Quality',
      og_description: 'Practical evaluation checks before production launch.',
      tags: ['Generative AI'],
    }),
  })
  assert.equal(createRes.status, 201)
  const created = (await createRes.json()) as {
    article: { id: number; slug: string; focus_keyword: string; secondary_keywords: string; og_title: string; og_description: string }
  }
  assert.equal(created.article.focus_keyword, 'enterprise RAG evaluation')
  assert.equal(created.article.og_title, 'Measuring Enterprise RAG Quality')

  const pubRes = await fetch(`${baseUrl}/api/articles/${created.article.slug}`)
  assert.equal(pubRes.status, 200)
  const pubData = (await pubRes.json()) as {
    article: { focus_keyword: string; secondary_keywords: string; og_title: string; og_description: string }
  }
  assert.equal(pubData.article.focus_keyword, 'enterprise RAG evaluation')
  assert.equal(pubData.article.og_description, 'Practical evaluation checks before production launch.')

  // Cleanup test article
  const delRes = await fetch(`${baseUrl}/api/admin/articles/${created.article.id}`, {
    method: 'DELETE',
    headers: { Cookie: sessCookie },
  })
  assert.equal(delRes.status, 200)
})

test('Insights search matches brand queries, topics/tags, and author/role queries', async () => {
  // 1. Brand search ("zentaro") surfaces all published Zentaro insights
  const brandRes = await fetch(`${baseUrl}/api/articles?search=zentaro`)
  assert.equal(brandRes.status, 200)
  const brandBody = (await brandRes.json()) as { articles: Array<{ slug: string }> }
  assert.ok(brandBody.articles.length >= 8)
  assert.ok(brandBody.articles.some((a) => a.slug === 'seo-aeo-and-geo-engineering-enterprise-discoverability'))

  // 2. Multi-word brand + topic query ("zentaro seo") surfaces the SEO/AEO/GEO guide
  const brandTopicRes = await fetch(`${baseUrl}/api/articles?search=${encodeURIComponent('zentaro seo')}`)
  assert.equal(brandTopicRes.status, 200)
  const brandTopicBody = (await brandTopicRes.json()) as { articles: Array<{ slug: string }> }
  assert.ok(brandTopicBody.articles.some((a) => a.slug === 'seo-aeo-and-geo-engineering-enterprise-discoverability'))

  // 3. Tag / focus keyword search ("AEO")
  const tagRes = await fetch(`${baseUrl}/api/articles?search=AEO`)
  assert.equal(tagRes.status, 200)
  const tagBody = (await tagRes.json()) as { articles: Array<{ slug: string }> }
  assert.ok(tagBody.articles.some((a) => a.slug === 'seo-aeo-and-geo-engineering-enterprise-discoverability'))

  // 4. Author & role search ("Arudkumaran" and "CEO")
  const authorRes = await fetch(`${baseUrl}/api/articles?search=Arudkumaran`)
  assert.equal(authorRes.status, 200)
  const authorBody = (await authorRes.json()) as { articles: Array<{ slug: string; author_name: string }> }
  assert.ok(authorBody.articles.length >= 2)
  assert.ok(authorBody.articles.every((a) => a.author_name === 'Arudkumaran Vengadeswaran'))

  const roleRes = await fetch(`${baseUrl}/api/articles?search=CEO`)
  assert.equal(roleRes.status, 200)
  const roleBody = (await roleRes.json()) as { articles: Array<{ slug: string; author_name: string }> }
  assert.ok(roleBody.articles.some((a) => a.slug === 'seo-aeo-and-geo-engineering-enterprise-discoverability'))
})

test('Policy CMS governance, 301 redirects, cookie inventory CRUD, contactNumber & triage APIs', async () => {
  // 1. Legacy routes issue 301 permanent redirects to canonical paths
  for (const [legacy, target] of [
    ['/privacy', '/privacy-policy'],
    ['/cookies', '/cookie-policy'],
    ['/terms', '/terms-and-conditions'],
    ['/si/privacy', '/si/privacy-policy'],
  ]) {
    const redir = await fetch(`${baseUrl}${legacy}`, { redirect: 'manual' })
    assert.equal(redir.status, 301)
    assert.equal(redir.headers.get('location'), target)
  }

  // 2. Public consent-config & policies work without authentication
  const cfgRes = await fetch(`${baseUrl}/api/consent-config`)
  assert.equal(cfgRes.status, 200)
  const cfg = (await cfgRes.json()) as { policyVersion: string; consentRenewalDays: number; cookieInventory: unknown[] }
  assert.equal(cfg.policyVersion, '2026-12-10')
  assert.equal(cfg.consentRenewalDays, 180)
  assert.ok(Array.isArray(cfg.cookieInventory) && cfg.cookieInventory.length >= 8)

  // 3. Project enquiry persists optional contactNumber
  const enqRes = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Nadia Perera',
      email: 'nadia@example-client.lk',
      company: 'Lanka Digital Holdings',
      service: 'AI & Intelligent Systems',
      preferredContact: 'Discovery video call',
      contactNumber: '+94 77 555 0199',
      description: 'Looking to review custom document workflow architecture and AI search safety.',
      submittedAfterMs: 3200,
    }),
  })
  assert.equal(enqRes.status, 201)
  const enqCreated = (await enqRes.json()) as { id: number }

  // Fresh admin session login (earlier session-timeout test expired older sessions)
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  const adminSess = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(adminSess)

  // Verify enquiry contains contact_number then delete cleanup
  const adminEnqRes = await fetch(`${baseUrl}/api/admin/enquiries`, { headers: { Cookie: adminSess } })
  assert.equal(adminEnqRes.status, 200)
  const adminEnqData = (await adminEnqRes.json()) as {
    enquiries: Array<{ id: number; contact_number: string }>
  }
  const foundEnq = adminEnqData.enquiries.find((e) => e.id === enqCreated.id)
  assert.ok(foundEnq)
  assert.equal(foundEnq.contact_number, '+94 77 555 0199')

  const delEnq = await fetch(`${baseUrl}/api/admin/enquiries/${enqCreated.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
  assert.equal(delEnq.status, 200)

  // 4. Policy CMS draft isolation -> preview -> publish + revision log
  const polListRes = await fetch(`${baseUrl}/api/admin/policies`, { headers: { Cookie: adminSess } })
  assert.equal(polListRes.status, 200)
  const polList = (await polListRes.json()) as {
    policies: Array<{ slug: string; title: string; version: string; draftSections: unknown[] }>
  }
  const termsPol = polList.policies.find((p) => p.slug === 'terms-and-conditions')
  assert.ok(termsPol)

  const saveDraftRes = await fetch(`${baseUrl}/api/admin/policies/terms-and-conditions`, {
    method: 'PUT',
    headers: { Cookie: adminSess, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: termsPol.title,
      version: '2026-12-10-r2',
      effectiveDate: '2026-12-10',
      lastUpdatedDate: '2026-12-10',
      summaryNotice: 'Updated CMS draft notice for test verification.',
      sections: termsPol.draftSections,
    }),
  })
  assert.equal(saveDraftRes.status, 200)

  // Unauthenticated visitor asking ?preview=1 MUST still see published version
  const unauthPreview = await fetch(`${baseUrl}/api/policies/terms-and-conditions?preview=1`)
  assert.equal(unauthPreview.status, 200)
  const unauthBody = (await unauthPreview.json()) as { policy: { version: string; isPreview: boolean } }
  assert.equal(unauthBody.policy.version, '2026-12-10')
  assert.equal(unauthBody.policy.isPreview, false)

  // Authenticated admin asking ?preview=1 sees unpublished draft
  const authPreview = await fetch(`${baseUrl}/api/policies/terms-and-conditions?preview=1`, {
    headers: { Cookie: adminSess },
  })
  assert.equal(authPreview.status, 200)
  const authPreviewBody = (await authPreview.json()) as { policy: { version: string; isPreview: boolean } }
  assert.equal(authPreviewBody.policy.version, '2026-12-10-r2')
  assert.equal(authPreviewBody.policy.isPreview, true)

  // Publish and check revision history
  const pubRes = await fetch(`${baseUrl}/api/admin/policies/terms-and-conditions/publish`, {
    method: 'POST',
    headers: { Cookie: adminSess, 'Content-Type': 'application/json' },
    body: JSON.stringify({ changeNote: 'Automated test publish check' }),
  })
  assert.equal(pubRes.status, 200)

  const revRes = await fetch(`${baseUrl}/api/admin/policies/terms-and-conditions/revisions`, {
    headers: { Cookie: adminSess },
  })
  assert.equal(revRes.status, 200)
  const revData = (await revRes.json()) as { revisions: Array<{ version: string }> }
  assert.ok(revData.revisions.some((r) => r.version === '2026-12-10-r2'))

  // 5. Cookie inventory CRUD
  const addCookieRes = await fetch(`${baseUrl}/api/admin/cookie-inventory`, {
    method: 'POST',
    headers: { Cookie: adminSess, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'zentaro_test_flag',
      provider: 'Zentaro Technologies (Test)',
      purpose: 'Temporary test verification storage key',
      category: 'Functional',
      storageType: 'Browser localStorage',
      duration: 'Session',
      domain: 'First-party site origin',
      consentRequirement: 'Opt-in Functional consent required',
      isFirstParty: true,
      isPersistent: false,
      isActive: true,
      sortOrder: 99,
    }),
  })
  assert.equal(addCookieRes.status, 201)
  const addCookieBody = (await addCookieRes.json()) as { item: { id: number } }

  const delCookieRes = await fetch(`${baseUrl}/api/admin/cookie-inventory/${addCookieBody.item.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
  assert.equal(delCookieRes.status, 200)

  // 6. Privacy request triage status & delete
  const prSubmit = await fetch(`${baseUrl}/api/privacy-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: 'access',
      name: 'Kasun Silva',
      email: 'kasun@example.lk',
      details: 'Requesting copy of any stored project enquiry metadata under PDPA review.',
      submittedAfterMs: 2800,
    }),
  })
  assert.equal(prSubmit.status, 201)
  const prCreated = (await prSubmit.json()) as { id: number }

  const patchPr = await fetch(`${baseUrl}/api/admin/privacy-requests/${prCreated.id}`, {
    method: 'PATCH',
    headers: { Cookie: adminSess, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'completed' }),
  })
  assert.equal(patchPr.status, 200)

  const delPr = await fetch(`${baseUrl}/api/admin/privacy-requests/${prCreated.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
  assert.equal(delPr.status, 200)
})

test('AI-ready Accept: text/markdown negotiation, Vary cache headers, security isolation, and crawler telemetry', async () => {
  // 1. Homepage Markdown negotiation with Vary: Accept and canonical Link header
  const homeMd = await fetch(`${baseUrl}/`, {
    headers: {
      Accept: 'text/markdown, text/html;q=0.8',
      'User-Agent': 'OAI-SearchBot/1.0',
      Signature: 'sig1=:mock:',
      'Signature-Input': 'sig1=("@method");keyid="k1"',
      'Signature-Agent': '"https://openai.com/searchbot.json"',
    },
  })
  assert.equal(homeMd.status, 200)
  assert.ok(homeMd.headers.get('content-type')?.includes('text/markdown'))
  assert.ok(homeMd.headers.get('vary')?.toLowerCase().includes('accept'))
  assert.ok(Number(homeMd.headers.get('x-markdown-tokens')) > 100)
  assert.ok(homeMd.headers.get('link')?.includes('rel="canonical"'))
  const homeText = await homeMd.text()
  assert.ok(homeText.includes('# Zentaro Technologies'))
  assert.ok(homeText.includes('Custom AI model development'))
  assert.ok(homeText.includes('Computer vision'))
  assert.ok(homeText.includes('Retrieval-Augmented Generation'))
  assert.ok(homeText.includes('Four Engineering Philosophies'))

  // 2. Service & Article Markdown views
  const svcMd = await fetch(`${baseUrl}/services/ai-systems`, {
    headers: { Accept: 'text/markdown' },
  })
  assert.equal(svcMd.status, 200)
  const svcText = await svcMd.text()
  assert.ok(svcText.includes('AI & ML Intelligent Systems'))
  assert.ok(svcText.includes('MLOps'))

  const artMd = await fetch(`${baseUrl}/insights/seo-aeo-and-geo-engineering-enterprise-discoverability`, {
    headers: { Accept: 'text/markdown', 'User-Agent': 'Claude-SearchBot/1.0' },
  })
  assert.equal(artMd.status, 200)
  const artText = await artMd.text()
  assert.ok(artText.includes('Arudkumaran Vengadeswaran'))
  assert.ok(artText.includes('Publication Metadata'))

  // 3. /api/ai-markdown?path=... works for public routes and rejects private routes
  const apiMd = await fetch(`${baseUrl}/api/ai-markdown?path=/authors/arudkumaran-vengadeswaran`)
  assert.equal(apiMd.status, 200)
  assert.ok((await apiMd.text()).includes('Arudkumaran Vengadeswaran'))

  const adminMdBlocked = await fetch(`${baseUrl}/api/ai-markdown?path=/admin`)
  assert.equal(adminMdBlocked.status, 403)

  const apiPrivateBlocked = await fetch(`${baseUrl}/api/ai-markdown?path=/api/admin/articles`)
  assert.equal(apiPrivateBlocked.status, 403)

  // 4. Draft /admin routes never return Markdown even with Accept: text/markdown
  const directAdminMd = await fetch(`${baseUrl}/admin`, { headers: { Accept: 'text/markdown' } })
  assert.ok(!directAdminMd.headers.get('content-type')?.includes('text/markdown'))

  // 5. Missing slug returns 404 Markdown with noindex
  const missingMd = await fetch(`${baseUrl}/insights/non-existent-slug-check`, {
    headers: { Accept: 'text/markdown' },
  })
  assert.equal(missingMd.status, 404)
  assert.ok(missingMd.headers.get('x-robots-tag')?.includes('noindex'))

  // 6. Crawler analytics captures representation=markdown & verificationMethod=rfc9421_signed
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  const adminSess = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]

  const visRes = await fetch(`${baseUrl}/api/admin/ai-visibility?days=30`, {
    headers: { Cookie: adminSess },
  })
  assert.equal(visRes.status, 200)
  const visBody = (await visRes.json()) as {
    overview: { markdownCrawlerHits: number }
    topCrawledUrls: Array<{ path: string; markdownHits: number }>
    recentCrawlers: Array<{ botName: string; botRole: string; representation: string; verificationMethod: string }>
  }
  assert.ok(visBody.overview.markdownCrawlerHits >= 2)
  assert.ok(
    visBody.recentCrawlers.some(
      (c) =>
        c.botName === 'OAI-SearchBot' &&
        c.botRole === 'ai_discovery' &&
        c.representation === 'markdown' &&
        c.verificationMethod === 'rfc9421_signed',
    ),
  )
  assert.ok(visBody.topCrawledUrls.some((u) => u.markdownHits >= 1))
})

test('Public /api/leadership returns ordered visible founders and CMS updates visibility/order', async () => {
  const pubRes = await fetch(`${baseUrl}/api/leadership`)
  assert.equal(pubRes.status, 200)
  const pubBody = (await pubRes.json()) as {
    leadership: Array<{ id: number; name: string; slug: string; designation: string; display_order: number }>
  }
  assert.equal(pubBody.leadership.length, 3)
  assert.equal(pubBody.leadership[0]?.slug, 'arudkumaran-vengadeswaran')
  assert.equal(pubBody.leadership[0]?.designation, 'Founder & CEO')
  assert.equal(pubBody.leadership[1]?.slug, 'ravichandran-harini')
  assert.equal(pubBody.leadership[2]?.slug, 'shehani-lakshika-chandrakumar')

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  const adminSess = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]

  // Create a temporary hidden leadership profile, confirm hidden, then delete
  const createRes = await fetch(`${baseUrl}/api/admin/authors`, {
    method: 'POST',
    headers: { Cookie: adminSess, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Temp Leadership Test',
      designation: 'Advisor',
      avatar_url: '',
      biography: 'Temporary verification record.',
      expertise: 'Architecture',
      background: '',
      linkedin_url: '',
      website_url: '',
      is_leadership: true,
      display_order: 4,
      is_visible: false,
    }),
  })
  assert.equal(createRes.status, 201)
  const created = (await createRes.json()) as { author: { id: number } }

  const stillThree = (await (await fetch(`${baseUrl}/api/leadership`)).json()) as { leadership: unknown[] }
  assert.equal(stillThree.leadership.length, 3)

  const delRes = await fetch(`${baseUrl}/api/admin/authors/${created.author.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
  assert.equal(delRes.status, 200)
})

test('Project enquiry email delivery sends company + acknowledgement emails and fails honestly on transport error', async () => {
  clearMemoryMailbox()
  const okRes = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Nadia Fernando',
      email: 'nadia@enterprise-example.com',
      company: 'Enterprise Example Ltd',
      service: 'AI & Intelligent Systems',
      description: 'We need an internal RAG assistant and workflow automation across our operations.',
      sourcePage: '/services/ai-systems',
      sourceContext: 'capability:AI & Intelligent Systems',
      submittedAfterMs: 3500,
    }),
  })
  assert.equal(okRes.status, 201)
  const okBody = (await okRes.json()) as {
    id: number
    referenceCode: string
    emailDelivered: boolean
    acknowledgementSent: boolean
  }
  assert.ok(okBody.referenceCode.startsWith('ZEN-ENQ-'))
  assert.equal(okBody.emailDelivered, true)
  assert.equal(okBody.acknowledgementSent, true)

  const sent = getMemoryMailbox()
  assert.equal(sent.length, 2)
  assert.ok(sent[0]?.subject.includes('[Zentaro Enquiry]'))
  assert.ok(sent[0]?.subject.includes(okBody.referenceCode))
  assert.equal(sent[1]?.to, 'nadia@enterprise-example.com')

  // Simulate transport failure -> must return 502 and not report emailDelivered
  setMailTransportForTesting({
    providerName: 'failing-smtp',
    send: async () => {
      throw new Error('Simulated SMTP connection failure')
    },
  })
  try {
    const failRes = await fetch(`${baseUrl}/api/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Failure Test User',
        email: 'failtest@enterprise-example.com',
        company: 'FailCo',
        service: 'Cybersecurity',
        description: 'Testing honest failure response when SMTP delivery fails.',
        submittedAfterMs: 3000,
      }),
    })
    assert.equal(failRes.status, 502)
  } finally {
    setMailTransportForTesting(null)
  }
})

test('Careers & Collaboration workflows: CV upload validation, emails, and protected CMS management', async () => {
  clearMemoryMailbox()

  // Unauthenticated access to protected career admin routes must be rejected
  const unauthApps = await fetch(`${baseUrl}/api/admin/careers/applications`)
  assert.equal(unauthApps.status, 401)
  const unauthCollab = await fetch(`${baseUrl}/api/admin/careers/collaborations`)
  assert.equal(unauthCollab.status, 401)

  // Reject invalid CV file magic bytes
  const badForm = new FormData()
  badForm.append('fullName', 'Kavin Perera')
  badForm.append('email', 'kavin@example.com')
  badForm.append('areaOfInterest', 'Software Engineering')
  badForm.append('experienceLevel', 'Senior (5+ years)')
  badForm.append('coverLetter', 'Experienced full-stack TypeScript engineer interested in joining Zentaro.')
  badForm.append('consentAccepted', 'true')
  badForm.append('submittedAfterMs', '3000')
  badForm.append('cv', new Blob(['NOT_A_REAL_PDF'], { type: 'application/pdf' }), 'fake.pdf')
  const badRes = await fetch(`${baseUrl}/api/careers/apply`, { method: 'POST', body: badForm })
  assert.equal(badRes.status, 400)

  // Valid PDF upload & application
  const goodForm = new FormData()
  goodForm.append('fullName', 'Kavin Perera')
  goodForm.append('email', 'kavin@example.com')
  goodForm.append('phone', '+94771234567')
  goodForm.append('areaOfInterest', 'Software Engineering')
  goodForm.append('experienceLevel', 'Senior (5+ years)')
  goodForm.append('linkedinUrl', 'https://linkedin.com/in/kavin-example')
  goodForm.append('coverLetter', 'Experienced full-stack TypeScript engineer interested in joining Zentaro.')
  goodForm.append('consentAccepted', 'true')
  goodForm.append('submittedAfterMs', '3200')
  goodForm.append('cv', new Blob(['%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF'], { type: 'application/pdf' }), 'kavin-cv.pdf')

  const applyRes = await fetch(`${baseUrl}/api/careers/apply`, { method: 'POST', body: goodForm })
  assert.equal(applyRes.status, 201)
  const applyBody = (await applyRes.json()) as { id: number; referenceCode: string; emailDelivered: boolean }
  assert.ok(applyBody.referenceCode.startsWith('ZEN-CAR-'))
  assert.equal(applyBody.emailDelivered, true)

  // Collaboration proposal
  const collabRes = await fetch(`${baseUrl}/api/collaborations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contactName: 'Dr. Maya Silva',
      organisation: 'Colombo AI Research Lab',
      businessEmail: 'maya@researchlab.example',
      category: 'Research and academic collaborations',
      websiteOrProfile: 'https://researchlab.example',
      proposal: 'Joint applied research collaboration on computer vision inspection systems.',
      consentAccepted: true,
      submittedAfterMs: 3200,
    }),
  })
  assert.equal(collabRes.status, 201)
  const collabBody = (await collabRes.json()) as { id: number; referenceCode: string; emailDelivered: boolean }
  assert.ok(collabBody.referenceCode.startsWith('ZEN-COL-'))
  assert.equal(collabBody.emailDelivered, true)

  const sent = getMemoryMailbox()
  assert.equal(sent.length, 4)
  assert.ok(sent.some((m) => m.subject.includes('[Zentaro Careers] Application:')))
  assert.ok(sent.some((m) => m.subject.includes('[Zentaro Collaboration] Partnership Enquiry:')))

  // Admin review, CV download, opportunity creation, and cleanup
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  const adminSess = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]

  const cvRes = await fetch(`${baseUrl}/api/admin/careers/applications/${applyBody.id}/cv`, {
    headers: { Cookie: adminSess },
  })
  assert.equal(cvRes.status, 200)
  assert.ok(cvRes.headers.get('content-disposition')?.includes('kavin-cv.pdf'))

  // Verify unsafe javascript: URLs are stripped before storage
  const unsafeCollabRes = await fetch(`${baseUrl}/api/collaborations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contactName: 'XSS Probe',
      organisation: 'Probe Org',
      businessEmail: 'probe@example.com',
      category: 'Strategic technology alliances',
      websiteOrProfile: 'javascript:alert(document.cookie)',
      proposal: 'Testing URL scheme sanitization for collaboration profile URLs.',
      consentAccepted: true,
      submittedAfterMs: 3000,
    }),
  })
  assert.equal(unsafeCollabRes.status, 201)
  const unsafeCollab = (await unsafeCollabRes.json()) as { id: number }
  const collabList = (await (
    await fetch(`${baseUrl}/api/admin/careers/collaborations`, { headers: { Cookie: adminSess } })
  ).json()) as { collaborations: Array<{ id: number; website_or_profile: string }> }
  const storedUnsafe = collabList.collaborations.find((c) => c.id === unsafeCollab.id)
  assert.equal(storedUnsafe?.website_or_profile, '')
  await fetch(`${baseUrl}/api/admin/careers/collaborations/${unsafeCollab.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })

  const oppCreate = await fetch(`${baseUrl}/api/admin/careers/opportunities`, {
    method: 'POST',
    headers: { Cookie: adminSess, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Applied AI Engineer',
      department: 'Artificial Intelligence and Machine Learning',
      employmentType: 'Full-time',
      location: 'Remote',
      experienceLevel: 'Mid to Senior',
      summary: 'Build and evaluate custom ML and RAG pipelines with the Zentaro engineering team.',
      status: 'open',
      displayOrder: 1,
    }),
  })
  assert.equal(oppCreate.status, 201)
  const createdOpp = (await oppCreate.json()) as { id: number }

  const pubOpps = (await (await fetch(`${baseUrl}/api/careers/opportunities`)).json()) as {
    opportunities: Array<{ id: number; title: string }>
  }
  assert.ok(pubOpps.opportunities.some((o) => o.id === createdOpp.id && o.title === 'Applied AI Engineer'))

  // Clean up created records
  await fetch(`${baseUrl}/api/admin/careers/opportunities/${createdOpp.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
  await fetch(`${baseUrl}/api/admin/careers/applications/${applyBody.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
  await fetch(`${baseUrl}/api/admin/careers/collaborations/${collabBody.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
})

test('Founder URL /leadership/arudkumaran-vengadeswaran, 301 redirect from /authors/, and Schema.org @id link', async () => {
  const redirectRes = await fetch(`${baseUrl}/authors/arudkumaran-vengadeswaran`, {
    redirect: 'manual',
  })
  assert.equal(redirectRes.status, 301)
  assert.equal(redirectRes.headers.get('location'), '/leadership/arudkumaran-vengadeswaran')

  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`)
  const sitemapXml = await sitemapRes.text()
  assert.ok(sitemapXml.includes('https://zentarotechs.com/leadership/arudkumaran-vengadeswaran'))
  assert.ok(!sitemapXml.includes('https://zentarotechs.com/authors/arudkumaran-vengadeswaran'))
})

test('Social link previews (WhatsApp/Facebook/Instagram) serve Zentaro OG card & www redirects 301 to apex', async () => {
  const http = await import('node:http')
  const wwwResult = await new Promise<{ statusCode: number; location?: string }>((resolve, reject) => {
    const req = http.request(
      `${baseUrl}/`,
      { method: 'GET', headers: { Host: 'www.zentarotechs.com' } },
      (res) => {
        res.resume()
        resolve({ statusCode: res.statusCode ?? 0, location: res.headers.location })
      },
    )
    req.on('error', reject)
    req.end()
  })
  assert.equal(wwwResult.statusCode, 301)
  assert.equal(wwwResult.location, 'https://zentarotechs.com/')

  const distIndex = path.join(process.cwd(), 'dist', 'index.html')
  if (fs.existsSync(distIndex)) {
    for (const ua of ['WhatsApp/2.23.20.0', 'facebookexternalhit/1.1', 'Instagram 269.0.0.18.75']) {
      const socialRes = await fetch(`${baseUrl}/`, { headers: { 'User-Agent': ua } })
      assert.equal(socialRes.status, 200)
      const html = await socialRes.text()
      assert.ok(html.includes('og:image" content="https://zentarotechs.com/images/zentaro-og-card.png"'))
      assert.ok(html.includes('og:image:secure_url" content="https://zentarotechs.com/images/zentaro-og-card.png"'))
      assert.ok(html.includes('og:image:type" content="image/png"'))
    }
  }
})


test('Zentaro Academy pre-launch catalog, launch-interest emails, sitemap, and CMS protection', async () => {
  const catRes = await fetch(`${baseUrl}/api/academy/catalog`)
  assert.equal(catRes.status, 200)
  const catBody = (await catRes.json()) as {
    preLaunch: boolean
    categories: Array<{ id: number; slug: string; name: string }>
    courses: Array<{ id: number; status: string; title: string }>
  }
  assert.equal(catBody.preLaunch, true)
  assert.equal(catBody.categories.length, 7)
  assert.equal(catBody.courses.length, 42)
  assert.ok(catBody.courses.every((c) => c.status === 'coming_soon'))

  // Reject without consent
  const noConsent = await fetch(`${baseUrl}/api/academy/launch-interest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Nimali Perera',
      email: 'nimali@example.com',
      areaOfInterest: 'Artificial Intelligence & Machine Learning',
      learnerCategory: 'student',
      consentLaunchUpdates: false,
    }),
  })
  assert.equal(noConsent.status, 400)

  clearMemoryMailbox()
  const okRes = await fetch(`${baseUrl}/api/academy/launch-interest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Nimali Perera',
      email: 'nimali@example.com',
      areaOfInterest: 'Artificial Intelligence & Machine Learning',
      learnerCategory: 'student',
      consentLaunchUpdates: true,
    }),
  })
  assert.equal(okRes.status, 201)
  const okBody = (await okRes.json()) as { ok: boolean; referenceCode: string; emailSent: boolean }
  assert.equal(okBody.ok, true)
  assert.equal(okBody.emailSent, true)
  assert.ok(okBody.referenceCode.startsWith('ZNT-ACAD-'))

  const sent = getMemoryMailbox()
  assert.equal(sent.length, 2)
  assert.ok(sent.some((m) => m.subject.includes('[Zentaro Academy] Launch Interest:')))
  assert.ok(sent.some((m) => m.to === 'nimali@example.com' && m.subject.includes('Launch Updates Confirmed')))

  // Duplicate check
  const dupRes = await fetch(`${baseUrl}/api/academy/launch-interest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Nimali Perera',
      email: 'nimali@example.com',
      areaOfInterest: 'Artificial Intelligence & Machine Learning',
      learnerCategory: 'student',
      consentLaunchUpdates: true,
    }),
  })
  assert.equal(dupRes.status, 409)

  // Protected admin overview
  const unauthAdmin = await fetch(`${baseUrl}/api/admin/academy/overview`)
  assert.equal(unauthAdmin.status, 401)

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  const adminSess = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]

  const authAdmin = await fetch(`${baseUrl}/api/admin/academy/overview`, {
    headers: { Cookie: adminSess },
  })
  assert.equal(authAdmin.status, 200)
  const adminBody = (await authAdmin.json()) as {
    launchInterest: Array<{ email: string; reference_code: string }>
  }
  assert.ok(adminBody.launchInterest.some((r) => r.reference_code === okBody.referenceCode))

  // Sitemap, llms.txt, and AI Markdown negotiation include /academy
  const smRes = await fetch(`${baseUrl}/sitemap.xml`)
  assert.ok((await smRes.text()).includes('https://zentarotechs.com/academy'))
  const llmsRes = await fetch(`${baseUrl}/llms.txt`)
  assert.ok((await llmsRes.text()).includes('/academy'))
  const mdRes = await fetch(`${baseUrl}/academy`, { headers: { Accept: 'text/markdown' } })
  assert.equal(mdRes.status, 200)
  const mdText = await mdRes.text()
  assert.ok(mdText.includes('ZENTARO ACADEMY IS COMING SOON'))
  assert.ok(mdText.includes('Python for AI and Machine Learning'))
})

test('Admin Remember Me, 30-minute idle auto-logout, heartbeat, and session revocation', async () => {
  // 1. Standard login (rememberMe = false) issues session cookie (no Max-Age) with 30m idle timeout
  const stdLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'testadmin@zentaro.local',
      password: 'TestPassword!2026',
      rememberMe: false,
    }),
  })
  assert.equal(stdLogin.status, 200)
  const stdSetCookie = stdLogin.headers.get('set-cookie') ?? ''
  assert.ok(!/max-age=/i.test(stdSetCookie), 'Standard login should not set persistent Max-Age')
  const stdCookie = stdSetCookie.split(';')[0]
  const stdBody = (await stdLogin.json()) as {
    session: { id: number; rememberMe: boolean; idleTimeoutMs: number }
  }
  assert.equal(stdBody.session.rememberMe, false)
  assert.equal(stdBody.session.idleTimeoutMs, 30 * 60 * 1000)

  // Heartbeat refreshes active session
  const hbRes = await fetch(`${baseUrl}/api/auth/heartbeat`, {
    method: 'POST',
    headers: { Cookie: stdCookie },
  })
  assert.equal(hbRes.status, 200)

  // Simulate 35 minutes of inactivity on standard session -> auto-logged out (401)
  db.prepare(`UPDATE sessions SET last_active_at = datetime('now', '-35 minutes') WHERE id = ?`).run(stdBody.session.id)
  const stdExpired = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: stdCookie } })
  assert.equal(stdExpired.status, 401)

  // 2. Remember Me login (rememberMe = true) issues persistent Max-Age cookie with 12h idle timeout
  const remLogin1 = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'testadmin@zentaro.local',
      password: 'TestPassword!2026',
      rememberMe: true,
    }),
  })
  assert.equal(remLogin1.status, 200)
  const remSetCookie = remLogin1.headers.get('set-cookie') ?? ''
  assert.ok(/max-age=/i.test(remSetCookie), 'Remember Me login should set persistent Max-Age')
  const remCookie1 = remSetCookie.split(';')[0]
  const remBody1 = (await remLogin1.json()) as {
    session: { id: number; rememberMe: boolean; idleTimeoutMs: number }
  }
  assert.equal(remBody1.session.rememberMe, true)
  assert.equal(remBody1.session.idleTimeoutMs, 12 * 60 * 60 * 1000)

  // Still valid after 45 minutes idle because Remember Me uses 12h idle limit
  db.prepare(`UPDATE sessions SET last_active_at = datetime('now', '-45 minutes') WHERE id = ?`).run(remBody1.session.id)
  const remStillValid = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: remCookie1 } })
  assert.equal(remStillValid.status, 200)

  // 3. Second concurrent session -> list sessions, revoke one, and logout-others
  const remLogin2 = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'testadmin@zentaro.local',
      password: 'TestPassword!2026',
      rememberMe: true,
    }),
  })
  const remCookie2 = (remLogin2.headers.get('set-cookie') ?? '').split(';')[0]
  const listRes = await fetch(`${baseUrl}/api/auth/sessions`, { headers: { Cookie: remCookie2 } })
  assert.equal(listRes.status, 200)
  const listBody = (await listRes.json()) as { sessions: Array<{ id: number; isCurrent: boolean }> }
  assert.ok(listBody.sessions.length >= 2)
  assert.ok(listBody.sessions.some((s) => s.isCurrent))

  const otherSession = listBody.sessions.find((s) => !s.isCurrent)
  assert.ok(otherSession)
  const revokeRes = await fetch(`${baseUrl}/api/auth/sessions/${otherSession!.id}`, {
    method: 'DELETE',
    headers: { Cookie: remCookie2 },
  })
  assert.equal(revokeRes.status, 200)

  const revokedCheck = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: remCookie1 } })
  assert.equal(revokedCheck.status, 401)
})

test('Zentaro Impact pre-launch Stay Connected API, SSR metadata, sitemap, llms.txt, and Markdown', async () => {
  const badRes = await fetch(`${baseUrl}/api/impact/interest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'A',
      email: 'not-an-email',
      areaOfInterest: 'volunteering',
      consentUpdates: true,
    }),
  })
  assert.equal(badRes.status, 400)

  const okRes = await fetch(`${baseUrl}/api/impact/interest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Kavindi Perera',
      email: `kavindi.${Date.now()}@example.com`,
      areaOfInterest: 'educational-collaboration',
      organisation: 'Colombo Tech Youth Circle',
      message: 'Interested in collaborating on introductory coding workshops when launched.',
      consentUpdates: true,
      sourcePage: '/impact',
    }),
  })
  assert.equal(okRes.status, 201)
  const okBody = (await okRes.json()) as { ok: boolean; referenceCode: string }
  assert.equal(okBody.ok, true)
  assert.ok(okBody.referenceCode.startsWith('ZNT-IMP-'))

  const ssrRes = await fetch(`${baseUrl}/impact`)
  assert.equal(ssrRes.status, 200)
  const ssrHtml = await ssrRes.text()
  assert.ok(ssrHtml.includes('Zentaro Impact | Technology for Positive Change'))
  assert.ok(ssrHtml.includes('/images/impact/impact-hero.webp'))

  const mdRes = await fetch(`${baseUrl}/impact`, { headers: { Accept: 'text/markdown' } })
  assert.equal(mdRes.status, 200)
  const mdText = await mdRes.text()
  assert.ok(mdText.includes('ZENTARO IMPACT IS COMING SOON'))
  assert.ok(mdText.includes('Digital Education & Accessibility'))

  const smRes = await fetch(`${baseUrl}/sitemap.xml`)
  assert.ok((await smRes.text()).includes('https://zentarotechs.com/impact'))
  const llmsRes = await fetch(`${baseUrl}/llms.txt`)
  assert.ok((await llmsRes.text()).includes('/impact'))
})
