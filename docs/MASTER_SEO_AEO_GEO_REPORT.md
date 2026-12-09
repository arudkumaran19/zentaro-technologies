# Zentaro Technologies: Master SEO, AEO & GEO Audit and Implementation Report

**Target Domain:** `https://zentarotechs.com`  
**Brand Entity:** Zentaro Technologies (`"Everything Digital. One Technology Partner."`)

## 1. Live Production Baseline vs Repository Architecture

Before modifying code, live checks were executed against `https://zentarotechs.com`:
- **Live Edge Shell Observation (`2026-12-09`)**: All HTML routes on live `zentarotechs.com` (`/`, `/services/ai-systems`, `/insights`, `/authors`, `/si/`, `/admin`) returned HTTP 200 with identical 4,405-byte static SPA HTML shell (`<title>Zentaro Technologies | Engineering Intelligence</title>`), empty `<link rel="canonical">`, and missing `X-Robots-Tag` on `/admin`.
- **Live Crawler Discovery**: `https://zentarotechs.com/robots.txt` served a legacy 102-byte file while `/sitemap.xml` (3,187 bytes) and `/llms.txt` (4,533 bytes) were active.
- **Root Cause Identified**: Live production currently serves an earlier static bundle behind the edge layer rather than the full Node/Express SSR + SQLite server (`server/index.ts`). Rebuilding and deploying the updated application (`npm run build && npm run start:server` behind TLS reverse proxy, or syncing updated `dist/` + server routes) activates SSR metadata injection, `X-Robots-Tag: noindex, nofollow` on `/admin`, dynamic sitemaps, and SQLite CMS APIs.

## 2. Implemented Improvements in Codebase

### 2.1 Technical SEO, Canonicalisation & Multilingual Alignment
- **Homepage Metadata (`index.html`, `src/i18n/bundles/en.ts`, `server/index.ts`)**:
  - Title set to `Zentaro Technologies | AI, Software Engineering & Digital Solutions`.
  - Meta description set to `Zentaro Technologies combines AI, software engineering, data, cybersecurity and cloud technologies to build practical digital solutions for businesses.`
  - Added static `<link rel="canonical" href="https://zentarotechs.com/" />`, `<meta property="og:url" content="https://zentarotechs.com/" />`, `<meta property="og:locale" content="en_US" />`, and absolute `https://zentarotechs.com/images/capabilities/ai-systems.webp` Open Graph / Twitter social image URLs.
- **Duplicate `/` vs `/en/` Canonical Fix (`src/i18n/config.ts`, `src/lib/seo.ts`, `server/index.ts`, `public/sitemap.xml`)**:
  - Updated `buildLocalizedPath` so English (`DEFAULT_LOCALE = 'en'`) maps cleanly to root canonical URLs (`/`, `/services/ai-systems`, `/insights`) instead of `/en/...`.
  - `/en/...` routes remain routable and canonicalise directly to their root equivalents (`hreflang="en"` and `hreflang="x-default"` both reference the canonical root path).
  - Removed the duplicate `/en/` entry from both dynamic `/sitemap.xml` (`server/index.ts`) and `public/sitemap.xml`.
- **Clean Heading Hierarchy (`Footer.tsx`, `ServiceDetailPage.tsx`, `ArticleDetailPage.tsx`, `src/styles.css`)**:
  - Eliminated skipped heading levels: converted footer headings (`<h5>` -> `<h2>`), service summary heading (`<h3>` -> `<h2>`), and article gallery / author bio headings (`<h3>` -> `<h2>`) while preserving exact typography via paired CSS selectors.

### 2.2 Core Web Vitals & Font Loading Optimisation
- **Conditional Script Fonts (`index.html`, `src/i18n/I18nContext.tsx`)**:
  - Reduced initial render-blocking Google Fonts CSS in `index.html` strictly to `IBM Plex Mono` and `Manrope` (`display=swap`).
  - Added `ensureLocaleFontLoaded` inside `I18nContext.tsx` so script-specific Noto fonts (`Sinhala`, `Tamil`, `Japanese`, `Simplified Chinese`, `Korean`, `Devanagari`) load dynamically only when those languages are activated.
- **Image Loading Priority (`HomePage.tsx`)**:
  - Shifted the below-the-fold capabilities showcase image from `fetchPriority="high"` / `loading="eager"` to `loading="lazy"` so initial mobile hero load avoids competing with below-the-fold images, while retaining explicit `width` and `height` dimensions to guard CLS.

### 2.3 AI Crawler Governance Policy (`public/robots.txt`, `server/index.ts`)
Evaluated search/citation crawlers separately from bulk training scrapers:
- **Permitted on Public Routes (`Disallow: /admin`, `/api/`)**:
  - `Googlebot`, `Bingbot`, `Applebot` (traditional search indexing)
  - `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Perplexity-User`, `Claude-SearchBot`, `Claude-User` (live AI answer-engine retrieval and citation crawlers)
- **Disallowed**:
  - `GPTBot`, `Google-Extended`, `ClaudeBot` (model pre-training crawlers separated cleanly from live search retrieval)
  - `CCBot`, `Bytespider`, `PetalBot` (bulk third-party dataset harvesters)
  - Wildcard `*` explicitly disallows `/admin` and `/api/` and advertises `Sitemap: https://zentarotechs.com/sitemap.xml`.

### 2.4 Answer Engine Optimisation (AEO) & Topical Authority
- **Expanded AEO Q&A Coverage (`src/i18n/bundles/en.ts`)**:
  - Added direct, grounded answers matching buyer queries including *"Can Zentaro train custom AI models using business datasets?"*, *"Does Zentaro develop custom computer vision systems?"*, *"Can Zentaro develop custom web and mobile applications?"*, and *"How does Zentaro build AI solutions without hallucination or loss of control?"*, synchronised with visible FAQ accordion content and `FAQPage` JSON-LD.
- **Topic Cluster Coverage (`server/seedArticles.ts`, `public/llms.txt`)**:
  - Added an in-depth technical guide under `cloud-devops` (*"Cloud Infrastructure, CI/CD Pipelines & Production Reliability for AI & Software Platforms"*, >= 950 words) interlinked with `/services/cloud-devops`, `/services/software-engineering`, `/services/ai-systems`, `/services/cybersecurity`, and verified author profile `/authors/zentaro-engineering-team`.

### 2.5 Insights CMS SEO Workbench (`server/db.ts`, `server/routes/admin.ts`, `server/routes/public.ts`, `src/lib/api.ts`, `src/components/cms/ArticleSeoPanel.tsx`, `src/pages/AdminPage.tsx`, `src/pages/ArticleDetailPage.tsx`)
- Added persisted article columns `focus_keyword`, `secondary_keywords`, `og_title`, `og_description` in SQLite, API validation/routes, SSR injection, and `TechArticle` JSON-LD `keywords` + `<meta property="article:tag">`.
- Built `<ArticleSeoPanel />` inside `/admin` featuring:
  - Dedicated controls for Focus Keyword, Secondary Keywords, SEO Title (char counter), Meta Description (char counter), Canonical URL, Open Graph Title, and Open Graph Description.
  - Real-time **SERP Search Snippet Preview** and **Social Share Card Preview**.
  - Automated editorial readiness checks: SEO title length, duplicate title/slug conflict check across existing CMS articles, meta description length, focus keyword coverage, featured & inline image `alt` check, heading hierarchy check (blocking embedded `H1`, flagging skipped levels or missing `H2` structure), broken/empty internal link detection, readability/word-count guidance, and expandable live `TechArticle` JSON-LD inspection.

### 2.6 Local vs International Discoverability Evaluation
- Zentaro operates as an international remote digital engineering partner based in Sri Lanka (`Asia/Colombo, UTC+5:30`), without fabricating unverified street office addresses.
- `Organization` schema uses grounded `foundingLocation: { "@type": "Place", name: "Sri Lanka" }` and `areaServed: "Worldwide"` instead of adding a synthetic `LocalBusiness` street address. If Zentaro later establishes a verified public office address, `LocalBusiness` + Google Business Profile verification can be added with matching NAP consistency.

## 3. External Actions Still Required by Site Owner

Codebase changes alone cannot trigger external search engine ownership verification or guarantee rankings/citations. Complete these actions once the updated build is deployed to `https://zentarotechs.com`:
1. **Deploy Updated Build & Node SSR Server**: Ensure `zentarotechs.com` serves the Express SSR server (`dist/` + `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/api/*`, `injectHtmlSeo`) rather than a standalone static edge shell, so search & AI bots immediately receive route-specific `<title>`, `<link rel="canonical">`, JSON-LD, `X-Robots-Tag: noindex` on `/admin`, and semantic SSR snapshots.
2. **Google Search Console**: Verify `https://zentarotechs.com` domain property, submit `https://zentarotechs.com/sitemap.xml`, inspect key URLs (`/`, `/services/ai-systems`, `/insights`, `/authors`), and connect Search Console performance exports to the CMS AI Visibility workspace.
3. **Bing Webmaster Tools**: Verify `https://zentarotechs.com` and submit `https://zentarotechs.com/sitemap.xml` (supports Copilot/Bing discovery).
4. **Structured Data & Live CWV Audits**: Run Google Rich Results Test, Schema Markup Validator, and PageSpeed Insights / Lighthouse directly against live production URLs post-deploy.
5. **External Official Profiles (`sameAs`)**: Populate `VITE_LINKEDIN_URL` and `VITE_GITHUB_URL` once verified official organisation profiles are active, and record periodic sampled AI visibility observations in `/admin` -> `AI Visibility`.
