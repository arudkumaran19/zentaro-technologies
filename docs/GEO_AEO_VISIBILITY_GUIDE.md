# Zentaro Technologies: AI Search Visibility, GEO, AEO & Technical SEO Guide

## 1. Canonical Brand Entity & Technical Foundation

All canonical URLs, Schema.org `@id` references, sitemaps, and `/llms.txt` now resolve consistently to **`https://zentarotechs.com`** (default fallback updated from legacy `.com` spelling across `src/config/site.ts`, `server/config.ts`, `.env.example`, `src/lib/seo.ts`, `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`, and `server/index.ts`).

### Implemented Technical Signals

- **Vercel Routing Exclusions (`vercel.json`)**: `/sitemap.xml` and `/llms.txt` are excluded from the client SPA rewrite alongside `/robots.txt` and `/api/*` so crawlers always receive authoritative text/XML rather than `index.html`.
- **Selective Bot Governance (`public/robots.txt` & `server/index.ts`)**:
  - Explicitly allows traditional search and live AI citation crawlers: `Googlebot`, `Bingbot`, `Applebot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Perplexity-User`, `Claude-SearchBot`, `Claude-User`.
  - Disallows `/admin`, `/cms`, and `/api/`.
  - Blocks known bulk scraping/training-only bots (`CCBot`, `Bytespider`, `PetalBot`) from consuming crawl bandwidth without search citation value.
- **Machine-Readable LLM Directory (`public/llms.txt` & `GET /llms.txt`)**: Summarises Zentaro Technologies' factual services, delivery workflow, engineering principles, leadership/authors (`/authors`), verified capabilities, and contact policy for AI indexing systems.
- **Dynamic Sitemap (`GET /sitemap.xml` & `public/sitemap.xml`)**: Lists `/`, `/insights`, `/authors`, `/authors/:slug`, all seven `/services/:slug` pages, `/privacy-policy`, `/cookie-policy`, and every published insight article from SQLite.
- **Crawler-Friendly SSR Metadata & HTML Snapshot (`server/index.ts`)**:
  - Injects route-accurate `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph, and JSON-LD Schema (`Organization`, `WebSite`, `WebPage`, `Service`, `Person`/`ProfilePage`, `TechArticle`, `FAQPage`) directly into HTTP HTML for non-JavaScript crawlers (`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`, etc.).
  - Renders a semantic `<main data-ssr-snapshot="1">` fallback inside `<div id="root">` containing primary headings, capability/author descriptions, or published article body content before React hydrates.

## 2. Author Credibility (`E-E-A-T`) & Editorial Standards

- Added public contributor directory and profile routes at **`/authors`** and **`/authors/:slug`** (`src/pages/AuthorPage.tsx`), linked from article bylines (`ArticleDetailPage.tsx`, `InsightsPage.tsx`) and the footer (`Footer.tsx`).
- Every profile outputs connected Schema.org `ProfilePage` + `Person` nodes (`@id` linked back to `Organization` `#organization`).
- Insights explicitly distinguish educational engineering articles (`Technical Guide`) from confidential client project delivery outcomes.
- Grounded educational guides added in `server/seedArticles.ts`:
  - `training-custom-ml-and-computer-vision-models-on-business-datasets`
  - `ai-agents-and-workflow-automation-designing-auditable-execution`

## 3. Competitive Landscape Reference (Publicly Verified Positioning)

When evaluating how AI engines position Sri Lanka and regional APAC software/AI engineering partners, compare Zentaro strictly on verified capabilities:

| Company | Public Primary Focus | Zentaro Technologies Differentiation |
| --- | --- | --- |
| **WSO2** | Enterprise API management, IAM, and middleware products | Zentaro builds bespoke full-lifecycle AI, software, cloud, and cybersecurity systems tailored to client data rather than platform middleware licensing. |
| **99x** | Nordic/APAC digital product engineering teams | Zentaro combines bespoke software engineering with custom ML dataset training, computer vision, cybersecurity governance, and cloud DevOps. |
| **Surge Global** | Hybrid digital consultancy, data/AI, and growth marketing | Zentaro unifies product architecture, security-first engineering, custom model development, and operational reliability across startups and growing enterprises. |

## 4. Admin AI Visibility Monitoring Workspace (`/admin`)

The **`AI Visibility`** tab inside `/admin` (Administrator role only) tracks:

1. **Measured Telemetry (Live Database)**:
   - Consented visitor referral traffic attributed to `ai_search` (`chatgpt.com`, `chat.openai.com`, `perplexity.ai`, `gemini.google.com`, `copilot.microsoft.com`, `claude.ai`, `you.com`, `phind.com`, and matching `utm_source` tags) alongside conversions to project enquiries.
   - HTTP server requests matching search/AI crawler User-Agents stored in `crawler_activity_logs` (no visitor PII or IP addresses exposed).
   - Live count of indexable URLs (static routes, capabilities, authors, and published insights).
2. **Sampled Observations & Search Console Snapshots (Operator-Entered)**:
   - Periodic prompt audit logger (`ai_visibility_checks`) with preset client buyer questions covering custom AI/ML, dataset training, computer vision, custom software, AI agents, cloud/DevOps, cybersecurity, and startup engineering partners.
   - Google Search Console / Bing Webmaster query tracker (`search_console_metrics`) distinguishing branded vs non-branded impressions, clicks, and average position.
   - Clearly labelled in both UI and API responses as sampled/manual observations rather than opaque AI ranking guarantees.

## 5. External Verification & Founder Action Checklist

Complete the following steps outside the codebase once deployed to Vercel / hosting:

1. **Google Search Console (`https://search.google.com/search-console`)**:
   - Add a **Domain property** for `zentarotechs.com` and verify via DNS `TXT` record.
   - Submit `https://zentarotechs.com/sitemap.xml` under **Sitemaps**.
   - Use **URL Inspection** on `/`, `/services/ai-systems`, `/authors`, and published `/insights/...` URLs to confirm live indexing and canonical selection (`https://zentarotechs.com`).
2. **Bing Webmaster Tools (`https://www.bing.com/webmasters`)** *(feeds Microsoft Copilot & ChatGPT Search index signals)*:
   - Import verified site from Google Search Console or verify via DNS `CNAME`/`TXT`.
   - Submit `https://zentarotechs.com/sitemap.xml`.
3. **Structured Data & Crawler Verification**:
   - Validate rendered URLs via Schema Markup Validator (`validator.schema.org`) and Google Rich Results Test (`search.google.com/test/rich-results`).
   - Verify HTTP responses directly with `OAI-SearchBot` and `Googlebot` headers for `/`, `/robots.txt`, `/sitemap.xml`, and `/llms.txt`.
4. **Pending Founder Confirmations (Not Fabricated in Code)**:
   - Official LinkedIn Company Page URL, GitHub Organization URL, and optional Wikidata/Crunchbase/Clutch profiles to populate `siteConfig.social` in `src/config/site.ts` (feeds Schema `sameAs`).
   - Confirm whether `arudkumaranv@gmail.com` should transition to a domain inbox (e.g. `contact@zentarotechs.com`).
   - Physical office street address (currently kept accurately as country-level `Sri Lanka` / worldwide delivery) and permissioned case-study metrics once approved.
