import { db } from './db.ts'
import { COMPANY_KNOWLEDGE, type KnowledgeService } from './knowledgeData.ts'

export interface MarkdownRenderResult {
  status: 200 | 404
  canonicalUrl: string
  markdown: string
  tokenEstimate: number
}

const SERVICE_MAP = new Map<string, KnowledgeService>(COMPANY_KNOWLEDGE.services.map((s) => [s.slug, s]))

export function estimateMarkdownTokens(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words * 1.35))
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
}

export function htmlToStructuredMarkdown(html: string): string {
  if (!html) return ''
  let md = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n\n')
    .replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, '\n#### $1\n\n')
    .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, '\n```\n$1\n```\n\n')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**')
    .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, '*$1*')
    .replace(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
    .replace(/<\/(ul|ol|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')

  md = decodeHtmlEntities(md)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return md
}

function getPublishedAuthors() {
  return db
    .prepare(
      'SELECT id, name, slug, designation, biography, expertise, linkedin_url, website_url, is_leadership FROM authors ORDER BY id ASC',
    )
    .all() as Array<{
    id: number
    name: string
    slug: string
    designation: string
    biography: string
    expertise: string
    linkedin_url: string
    website_url: string
    is_leadership: number
  }>
}

function getPublishedArticles(limit = 50) {
  const nowIso = new Date().toISOString()
  return db
    .prepare(
      `SELECT a.title, a.slug, a.excerpt, a.author_name, a.author_role, a.published_at, a.updated_at, a.word_count,
              c.name as category_name, au.slug as author_slug
       FROM articles a
       LEFT JOIN categories c ON c.id = a.category_id
       LEFT JOIN authors au ON au.id = a.author_id
       WHERE a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?)
       ORDER BY a.featured DESC, COALESCE(a.published_at, a.created_at) DESC
       LIMIT ?`,
    )
    .all(nowIso, limit) as Array<{
    title: string
    slug: string
    excerpt: string
    author_name: string
    author_role: string
    published_at: string | null
    updated_at: string | null
    word_count: number
    category_name: string | null
    author_slug: string | null
  }>
}

function renderServiceSection(service: KnowledgeService, baseUrl: string): string {
  const lines = [
    `### [${service.title}](${baseUrl}/services/${service.slug})`,
    '',
    service.summary,
    '',
    '**Key Capabilities:**',
    ...service.capabilities.map((c) => `- ${c}`),
  ]
  if (service.disciplines.length > 0) {
    lines.push('', '**Specialist Practices:**')
    for (const d of service.disciplines) {
      lines.push(`- **${d.title}:** ${d.summary} (${d.items.join('; ')})`)
    }
  }
  lines.push('', `**Value Outcome:** ${service.value}`)
  return lines.join('\n')
}

export function renderMarkdownForRoute(
  basePath: string,
  baseUrl: string,
  localePrefix = '',
  options: { allowPreview?: boolean } = {},
): MarkdownRenderResult {
  const authors = getPublishedAuthors()
  const articles = getPublishedArticles(20)

  if (basePath === '/') {
    const canonicalUrl = `${baseUrl}${localePrefix || '/'}`
    const md = [
      `# ${COMPANY_KNOWLEDGE.name}`,
      '',
      `> ${COMPANY_KNOWLEDGE.primaryTagline}`,
      `> ${COMPANY_KNOWLEDGE.supportingTagline} | Canonical URL: ${canonicalUrl}`,
      '',
      '## Overview & Positioning',
      `${COMPANY_KNOWLEDGE.name} (${COMPANY_KNOWLEDGE.shortName}) is an engineering-focused technology company based in ${COMPANY_KNOWLEDGE.location}`,
      '',
      COMPANY_KNOWLEDGE.valueProposition,
      '',
      '## Who Zentaro Serves',
      ...COMPANY_KNOWLEDGE.whoWeServe.map((w) => `- ${w}`),
      '',
      '## Core Objectives',
      ...COMPANY_KNOWLEDGE.objectives.map((o) => `- ${o}`),
      '',
      '## Seven Core Capabilities',
      ...COMPANY_KNOWLEDGE.services.map((s) => renderServiceSection(s, `${baseUrl}${localePrefix}`)),
      '',
      '## Industries Served',
      ...COMPANY_KNOWLEDGE.industries.map(
        (ind) => `- **${ind.title}:** ${ind.summary} (Applications: ${ind.applications.join(', ')})`,
      ),
      '',
      '## Four Engineering Philosophies',
      ...COMPANY_KNOWLEDGE.philosophies.map((p) => `- **${p.number}. ${p.name} (${p.title}):** ${p.summary}`),
      '',
      '## Engineering Approach',
      ...COMPANY_KNOWLEDGE.approachSteps.map((st) => `- **${st.n}. ${st.title}:** ${st.desc}`),
      '',
      '## Verified Leadership & Authors',
      ...authors.map(
        (a) =>
          `- [${a.name}](${baseUrl}${localePrefix}/${a.is_leadership ? 'leadership' : 'authors'}/${encodeURIComponent(a.slug)}): ${a.designation}${a.expertise ? ` (Expertise: ${a.expertise})` : ''}`,
      ),
      '',
      '## Recent Insights & Engineering Guides',
      ...articles
        .slice(0, 10)
        .map(
          (art) =>
            `- [${art.title}](${baseUrl}${localePrefix}/insights/${encodeURIComponent(art.slug)}) by ${art.author_name}${art.category_name ? ` (${art.category_name})` : ''}: ${art.excerpt}`,
        ),
      '',
      '## Contact & Consultation',
      `- Website Consultation Form: ${baseUrl}${localePrefix}/#contact`,
      `- Direct Email: ${COMPANY_KNOWLEDGE.contactEmail}`,
      `- Privacy Policy: ${baseUrl}${localePrefix}/privacy-policy`,
      `- Cookie Policy: ${baseUrl}${localePrefix}/cookie-policy`,
      `- Website Terms of Use: ${baseUrl}${localePrefix}/terms-and-conditions`,
    ].join('\n')

    return {
      status: 200,
      canonicalUrl,
      markdown: md,
      tokenEstimate: estimateMarkdownTokens(md),
    }
  }

  if (basePath === '/services') {
    const canonicalUrl = `${baseUrl}${localePrefix}/services`
    const md = [
      `# Engineering Capabilities | ${COMPANY_KNOWLEDGE.name}`,
      '',
      `> Canonical URL: ${canonicalUrl}`,
      '',
      'Zentaro Technologies delivers integrated solutions across seven core technology divisions:',
      '',
      ...COMPANY_KNOWLEDGE.services.map((s) => renderServiceSection(s, `${baseUrl}${localePrefix}`)),
      '',
      `## Consultation`,
      `Start an engineering enquiry at ${baseUrl}${localePrefix}/#contact or email ${COMPANY_KNOWLEDGE.contactEmail}.`,
    ].join('\n')
    return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
  }

  if (basePath.startsWith('/services/')) {
    const slug = basePath.slice('/services/'.length)
    const service = SERVICE_MAP.get(slug)
    if (service) {
      const canonicalUrl = `${baseUrl}${localePrefix}/services/${service.slug}`
      const md = [
        `# ${service.title} | ${COMPANY_KNOWLEDGE.name}`,
        '',
        `> ${service.tagline}`,
        `> Canonical URL: ${canonicalUrl}`,
        '',
        '## Overview',
        service.summary,
        '',
        '## Capabilities',
        ...service.capabilities.map((c) => `- ${c}`),
        '',
        ...(service.disciplines.length > 0
          ? [
              '## Specialist Practices',
              ...service.disciplines.flatMap((d) => [
                `### ${d.title}`,
                d.summary,
                ...d.items.map((item) => `- ${item}`),
                '',
              ]),
            ]
          : []),
        '## Practical Applications',
        ...service.applications.map((a) => `- ${a}`),
        '',
        '## Business Value',
        service.value,
        '',
        '## Contact',
        `- Provider: [${COMPANY_KNOWLEDGE.name}](${baseUrl}${localePrefix}/)`,
        `- Consultation Form: ${baseUrl}${localePrefix}/#contact`,
        `- Email: ${COMPANY_KNOWLEDGE.contactEmail}`,
      ].join('\n')
      return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
    }
  }

  if (basePath === '/insights') {
    const canonicalUrl = `${baseUrl}${localePrefix}/insights`
    const md = [
      `# Insights & Engineering Perspectives | ${COMPANY_KNOWLEDGE.name}`,
      '',
      `> Canonical URL: ${canonicalUrl}`,
      '',
      'Published articles and technical engineering guides from Zentaro Technologies:',
      '',
      ...articles.flatMap((a) => [
        `## [${a.title}](${baseUrl}${localePrefix}/insights/${encodeURIComponent(a.slug)})`,
        `- **Author:** ${a.author_name}${a.author_role ? ` (${a.author_role})` : ''}`,
        ...(a.category_name ? [`- **Category:** ${a.category_name}`] : []),
        ...(a.published_at ? [`- **Published:** ${a.published_at}`] : []),
        '',
        a.excerpt,
        '',
      ]),
    ].join('\n')
    return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
  }

  if (basePath.startsWith('/insights/')) {
    const slug = decodeURIComponent(basePath.slice('/insights/'.length))
    const nowIso = new Date().toISOString()
    const row = db
      .prepare(
        options.allowPreview
          ? `SELECT a.title, a.excerpt, a.content_html, a.author_name, a.author_role, a.published_at, a.updated_at, a.canonical_url, a.focus_keyword, a.secondary_keywords, a.word_count,
                    c.name as category_name, au.slug as author_slug, au.biography as author_bio
             FROM articles a
             LEFT JOIN categories c ON c.id = a.category_id
             LEFT JOIN authors au ON au.id = a.author_id
             WHERE a.slug = ?`
          : `SELECT a.title, a.excerpt, a.content_html, a.author_name, a.author_role, a.published_at, a.updated_at, a.canonical_url, a.focus_keyword, a.secondary_keywords, a.word_count,
                    c.name as category_name, au.slug as author_slug, au.biography as author_bio
             FROM articles a
             LEFT JOIN categories c ON c.id = a.category_id
             LEFT JOIN authors au ON au.id = a.author_id
             WHERE a.slug = ? AND (a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?))`,
      )
      .get(...(options.allowPreview ? [slug] : [slug, nowIso])) as
      | {
          title: string
          excerpt: string
          content_html: string
          author_name: string
          author_role: string
          published_at: string | null
          updated_at: string | null
          canonical_url: string
          focus_keyword: string
          secondary_keywords: string
          word_count: number
          category_name: string | null
          author_slug: string | null
          author_bio: string | null
        }
      | undefined

    if (row) {
      const canonicalUrl = row.canonical_url || `${baseUrl}${localePrefix}/insights/${encodeURIComponent(slug)}`
      const bodyMd = htmlToStructuredMarkdown(row.content_html)
      const md = [
        `# ${row.title}`,
        '',
        `> ${row.excerpt}`,
        '',
        '## Publication Metadata',
        `- **Publisher:** ${COMPANY_KNOWLEDGE.name} (${baseUrl})`,
        `- **Canonical URL:** ${canonicalUrl}`,
        `- **Author:** ${row.author_slug ? `[${row.author_name}](${baseUrl}${localePrefix}/authors/${encodeURIComponent(row.author_slug)})` : row.author_name}${row.author_role ? ` (${row.author_role})` : ''}`,
        ...(row.category_name ? [`- **Category:** ${row.category_name}`] : []),
        ...(row.published_at ? [`- **Published Date:** ${row.published_at}`] : []),
        ...(row.updated_at ? [`- **Last Updated:** ${row.updated_at}`] : []),
        ...(row.word_count ? [`- **Word Count:** ${row.word_count}`] : []),
        ...(row.focus_keyword ? [`- **Primary Topic:** ${row.focus_keyword}`] : []),
        ...(row.secondary_keywords ? [`- **Related Topics:** ${row.secondary_keywords}`] : []),
        '',
        '---',
        '',
        bodyMd,
        '',
        ...(row.author_bio ? ['---', '', `## About the Author: ${row.author_name}`, row.author_bio, ''] : []),
      ].join('\n')
      return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
    }
  }

  if (basePath === '/authors' || basePath === '/leadership') {
    const isLeadershipDir = basePath === '/leadership'
    const canonicalUrl = `${baseUrl}${localePrefix}${isLeadershipDir ? '/leadership' : '/authors'}`
    const filtered = isLeadershipDir
      ? authors.filter((a) => Boolean(a.is_leadership))
      : authors
    const list = filtered.length > 0 ? filtered : authors
    const md = [
      `# ${isLeadershipDir ? 'Leadership & Founding Team' : 'Verified Authors & Leadership'} | ${COMPANY_KNOWLEDGE.name}`,
      '',
      `> Canonical URL: ${canonicalUrl}`,
      '',
      ...list.flatMap((a) => {
        const segment = a.is_leadership ? 'leadership' : 'authors'
        return [
          `## [${a.name}](${baseUrl}${localePrefix}/${segment}/${encodeURIComponent(a.slug)})`,
          `- **Role:** ${a.designation}`,
          ...(a.expertise ? [`- **Expertise:** ${a.expertise}`] : []),
          ...(a.linkedin_url ? [`- **LinkedIn:** ${a.linkedin_url}`] : []),
          '',
          a.biography,
          '',
        ]
      }),
    ].join('\n')
    return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
  }

  if (basePath.startsWith('/authors/') || basePath.startsWith('/leadership/')) {
    const isLeadershipPath = basePath.startsWith('/leadership/')
    const slug = decodeURIComponent(
      basePath.slice(isLeadershipPath ? '/leadership/'.length : '/authors/'.length),
    )
    const author = authors.find((a) => a.slug === slug)
    if (author) {
      const profileSegment = author.is_leadership ? 'leadership' : 'authors'
      const canonicalUrl = `${baseUrl}${localePrefix}/${profileSegment}/${encodeURIComponent(author.slug)}`
      const nowIso = new Date().toISOString()
      const authorArticles = db
        .prepare(
          `SELECT title, slug, excerpt, published_at
           FROM articles
           WHERE (author_id = ? OR LOWER(author_name) = LOWER(?))
             AND (status = 'published' OR (status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?))
           ORDER BY COALESCE(published_at, created_at) DESC`,
        )
        .all(author.id, author.name, nowIso) as Array<{
        title: string
        slug: string
        excerpt: string
        published_at: string | null
      }>

      const md = [
        `# ${author.name}`,
        '',
        `> ${author.designation} at ${COMPANY_KNOWLEDGE.name}`,
        `> Canonical URL: ${canonicalUrl}`,
        '',
        '## Biography',
        author.biography,
        '',
        ...(author.expertise ? ['## Areas of Expertise', author.expertise, ''] : []),
        ...(author.linkedin_url ? [`- **Verified LinkedIn:** ${author.linkedin_url}`, ''] : []),
        ...(authorArticles.length > 0
          ? [
              `## Published Articles (${authorArticles.length})`,
              ...authorArticles.map(
                (a) => `- [${a.title}](${baseUrl}${localePrefix}/insights/${encodeURIComponent(a.slug)}): ${a.excerpt}`,
              ),
            ]
          : []),
      ].join('\n')
      return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
    }
  }

  if (basePath === '/careers') {
    const canonicalUrl = `${baseUrl}${localePrefix}/careers`
    const md = [
      `# Careers & Engineering Partnerships | ${COMPANY_KNOWLEDGE.name}`,
      '',
      `> Canonical URL: ${canonicalUrl}`,
      '',
      `${COMPANY_KNOWLEDGE.name} is a founder-led engineering team operating from ${COMPANY_KNOWLEDGE.location}`,
      '',
      '## Core Engineering Areas',
      ...COMPANY_KNOWLEDGE.services.map((s) => `- **${s.title}:** ${s.tagline}`),
      '',
      `For collaboration or career enquiries, contact ${COMPANY_KNOWLEDGE.contactEmail} or visit ${baseUrl}/#contact.`,
    ].join('\n')
    return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
  }

  if (basePath === '/impact') {
    const canonicalUrl = `${baseUrl}${localePrefix}/impact`
    const md = [
      `# Zentaro Impact — Technology with Purpose. Progress for Everyone. | ${COMPANY_KNOWLEDGE.name}`,
      '',
      `> Canonical URL: ${canonicalUrl}`,
      '> Status: ZENTARO IMPACT IS COMING SOON (Planning & Pre-Launch Stage)',
      '',
      'At Zentaro, we believe technological progress should create opportunities for everyone. Through planned initiatives in digital education, technology accessibility, youth empowerment and community development, Zentaro Impact aims to contribute to a more inclusive and opportunity-driven future.',
      '',
      '## Pre-Launch Notice',
      '- Zentaro Impact is currently in development. Our initiatives and community programmes are being planned and have not yet commenced.',
      '- No philanthropic programmes, donations, beneficiaries, or completed impact statistics are claimed.',
      '',
      '## Four Planned Impact Pillars (Coming Soon)',
      '- **Pillar 01: Digital Education & Accessibility (Planned Initiative):** Free introductory technology workshops, digital literacy and programming education, learning opportunities for students with limited resources, potential computer and learning-resource donation initiatives, and collaboration with educational institutions.',
      '- **Pillar 02: Youth Empowerment (Planned Initiative):** Mentorship for aspiring developers, career guidance and technology awareness sessions, portfolio-building guidance, practical learning opportunities, and support for emerging innovators.',
      '- **Pillar 03: Technology for Good (Planned Initiative):** Technology assistance for selected nonprofit organisations, website and digital platform development for eligible community organisations, digital transformation guidance, cybersecurity awareness, and technology solutions addressing relevant social challenges.',
      '- **Pillar 04: Community Welfare (Planned Initiative):** Participation in selected community-support initiatives, potential food and essential-resource assistance programmes, disaster-relief support where appropriate, and collaboration with established charitable organisations.',
      '',
      '## Planned Initiatives (Coming Soon)',
      '- **Code for Communities:** Planned free coding and digital-literacy learning opportunities.',
      '- **Future Innovators:** Planned mentorship and guidance for aspiring technology students.',
      '- **Tech for Nonprofits:** Planned technical assistance for selected nonprofit organisations.',
      '- **Digital Access:** Planned efforts to improve access to computers and digital learning resources.',
      '- **Community Care:** Planned participation in selected community welfare and support activities.',
      '',
      '## How We Intend to Create Impact',
      '- **Financial Contributions:** Potential donations and sponsorships when resources permit.',
      '- **Technical Contributions:** Using engineering expertise to help solve relevant problems.',
      '- **Knowledge Sharing:** Educational workshops, mentoring and digital-skills development.',
      '- **Partnerships:** Exploring collaboration with appropriate community organisations and institutions.',
      '',
      '## Future Impact Reporting',
      '- Accountability Is Part of Our Vision: Once initiatives begin and verified data becomes available, Zentaro intends to publish transparent progress reporting.',
    ].join('\n')
    return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
  }

  if (basePath === '/academy') {
    const canonicalUrl = `${baseUrl}${localePrefix}/academy`
    const categories = db
      .prepare('SELECT id, name, description FROM academy_categories WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC')
      .all() as Array<{ id: number; name: string; description: string }>
    const courses = db
      .prepare(
        `SELECT category_id, slug, title, short_description, skill_level
         FROM academy_courses
         WHERE is_visible = 1 AND status = 'coming_soon'
         ORDER BY sort_order ASC, id ASC`,
      )
      .all() as Array<{
      category_id: number
      slug: string
      title: string
      short_description: string
      skill_level: string
    }>

    const categoryBlocks = categories.flatMap((cat) => {
      const catCourses = courses.filter((c) => c.category_id === cat.id)
      if (catCourses.length === 0) return []
      return [
        `### ${cat.name}`,
        cat.description,
        ...catCourses.map(
          (c) => `- [${c.title}](${baseUrl}${localePrefix}/academy/${c.slug}) (${c.skill_level} · Coming Soon): ${c.short_description}`,
        ),
        '',
      ]
    })

    const md = [
      `# Zentaro Academy — Learn. Build. Become Future-Ready. | ${COMPANY_KNOWLEDGE.name}`,
      '',
      `> Canonical URL: ${canonicalUrl}`,
      '> Status: ZENTARO ACADEMY IS COMING SOON (Pre-Launch Stage)',
      '',
      'Zentaro Academy is preparing practical, industry-oriented technology education designed to help students, professionals and organisations develop relevant technical capabilities through structured learning and real-world application.',
      '',
      '## Pre-Launch Notice',
      '- All programmes are currently marked **Coming Soon**.',
      '- Course pricing, paid enrolments, active registration, and certificate issuance are not yet active.',
      '',
      '## Planned Course Portfolio',
      ...categoryBlocks,
      '## Planned Learning Delivery Models',
      '- **Self-Paced Learning (Planned):** Independent online learning, recorded lessons, practical exercises, learning resources, and progress tracking.',
      '- **Instructor-Paced Learning (Planned):** Structured online programmes, planned learning schedules, instructor guidance, assignments and feedback, and practical projects.',
      '',
      '## Planned Credential Architecture — Learn. Achieve. Get Verified.',
      '- Future eligible learners will receive Zentaro-issued digital certificates featuring unique certificate identification, official verification URLs, QR-code-based verification, and public credential status checks.',
      '- No certificates are issued or verifiable during the pre-launch stage.',
    ].join('\n')
    return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
  }

  if (basePath.startsWith('/academy/')) {
    const slug = decodeURIComponent(basePath.slice('/academy/'.length))
    const course = db
      .prepare(
        `SELECT c.slug, c.title, c.short_description, c.skill_level, c.intended_audience, c.learning_topics_json, c.syllabus_note, cat.name as category_name
         FROM academy_courses c
         JOIN academy_categories cat ON cat.id = c.category_id
         WHERE c.slug = ? AND c.is_visible = 1 AND cat.is_visible = 1 AND c.status = 'coming_soon'
         LIMIT 1`,
      )
      .get(slug) as
      | {
          slug: string
          title: string
          short_description: string
          skill_level: string
          intended_audience: string
          learning_topics_json: string
          syllabus_note: string
          category_name: string
        }
      | undefined

    if (course) {
      const canonicalUrl = `${baseUrl}${localePrefix}/academy/${encodeURIComponent(course.slug)}`
      let topics: string[] = []
      try {
        const parsed = JSON.parse(course.learning_topics_json)
        if (Array.isArray(parsed)) topics = parsed.map(String)
      } catch {
        topics = []
      }
      const md = [
        `# ${course.title} (Coming Soon) | Zentaro Academy`,
        '',
        `> Canonical URL: ${canonicalUrl}`,
        `> Category: ${course.category_name} · Skill Level: ${course.skill_level} · Status: Coming Soon`,
        '',
        course.short_description,
        '',
        course.intended_audience ? `**Intended Audience:** ${course.intended_audience}` : '',
        topics.length ? `**Planned Key Topics:** ${topics.join(', ')}` : '',
        '',
        course.syllabus_note,
      ]
        .filter(Boolean)
        .join('\n')
      return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
    }
  }

  if (basePath === '/privacy-policy' || basePath === '/cookie-policy' || basePath === '/terms-and-conditions') {
    const slug = basePath.slice(1)
    const row = db
      .prepare(`SELECT title, version, effective_date, last_updated_date, summary_notice, published_sections_json FROM legal_policies WHERE slug = ? AND status = 'published'`)
      .get(slug) as
      | {
          title: string
          version: string
          effective_date: string
          last_updated_date: string
          summary_notice: string
          published_sections_json: string
        }
      | undefined
    if (row) {
      const canonicalUrl = `${baseUrl}${localePrefix}/${slug}`
      let sections: Array<{ heading: string; paragraphs: string[]; bullets?: string[] }> = []
      try {
        const parsed = JSON.parse(row.published_sections_json)
        if (Array.isArray(parsed)) sections = parsed
      } catch {
        sections = []
      }
      const md = [
        `# ${row.title} | ${COMPANY_KNOWLEDGE.name}`,
        '',
        `> Version: ${row.version} | Effective: ${row.effective_date} | Last Updated: ${row.last_updated_date}`,
        `> Canonical URL: ${canonicalUrl}`,
        '',
        ...(row.summary_notice ? [`> ${row.summary_notice}`, ''] : []),
        ...sections.flatMap((sec) => [
          `## ${sec.heading}`,
          ...sec.paragraphs,
          ...(sec.bullets ? ['', ...sec.bullets.map((b) => `- ${b}`)] : []),
          '',
        ]),
      ].join('\n')
      return { status: 200, canonicalUrl, markdown: md, tokenEstimate: estimateMarkdownTokens(md) }
    }
  }

  return {
    status: 404,
    canonicalUrl: `${baseUrl}${basePath}`,
    markdown: `# 404 Not Found\n\nThe requested resource (${basePath}) does not exist on ${COMPANY_KNOWLEDGE.name}.`,
    tokenEstimate: 20,
  }
}
