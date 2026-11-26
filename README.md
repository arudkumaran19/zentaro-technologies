# Zentaro Technologies — Enterprise Website & Insights CMS

Corporate website, interactive 3D brand architecture, engineering reference diagrams, and SQLite-backed Insights Content Management System for Zentaro Technologies.

Built with React 19, TypeScript, Vite, React Three Fiber (`@react-three/fiber` + `@react-three/drei`), Framer Motion, GSAP, Lenis, TipTap, Express 5, and Node's built-in `node:sqlite`.

## Requirements

- Node.js 22.13+ or 24+ (for native `node:sqlite`), and npm.

## Run locally

Install dependencies and copy environment defaults:

```bash
npm ci
cp .env.example .env
```

Start both the Vite frontend (`http://localhost:5173`) and the Express CMS API (`http://localhost:3001`):

```bash
npm run dev
```

## Production build & verification

```bash
npm run check          # Typecheck frontend + server and build production bundle
npm run test:api       # Run backend CMS, auth, upload, and DB persistence tests
npm start              # Serve built dist/ + /api + /uploads from Express
```

## Architecture

- `src/styles/tokens.css` — Centralised Obsidian (`#191B20`), Warm Porcelain (`#F5F2EA`), Rich Cobalt (`#3457D5`), Mist (`#D8DCE5`), and Restrained Champagne (`#B89B72`) colour tokens and typography scale (`Manrope`, `Inter`, `IBM Plex Mono`).
- `src/components/three/` — Studio-lit PBR 3D Zentaro sculpture (`HeroScene.tsx`), orbital engineering core (`AmbientScene.tsx`), and coordinate particle backdrop (`NeuralCanvas.tsx`) with WebGL error boundaries and `prefers-reduced-motion` support.
- `src/components/diagrams/` — Interactive, inspectable engineering architecture diagrams (`ArchitectureDiagrams.tsx`) across all 7 service divisions and working concepts.
- `src/components/layout/` — Mega-menu header with instant topic search (`Navbar.tsx`) and Graphite enterprise footer (`Footer.tsx`) with Privacy, Terms, and Cookie Preferences.
- `src/pages/` — Homepage (`HomePage.tsx`), Insights editorial archive (`InsightsPage.tsx`), article reader (`ArticleDetailPage.tsx`), legal/careers pages (`LegalAndCareersPages.tsx`), and protected CMS studio (`AdminPage.tsx` with TipTap `RichTextEditor.tsx`).
- `server/` — Express API (`index.ts`), `node:sqlite` persistence (`db.ts`), `scrypt` + signed `HttpOnly` session auth (`middleware.ts`, `routes/auth.ts`), XSS-sanitised article CRUD & revision history (`routes/admin.ts`, `security.ts`), magic-byte verified image uploads (`server/uploads/`), and public enquiry/article endpoints (`routes/public.ts`).

## Environment Variables

Configure server secrets only in `.env` (never prefix private keys with `VITE_`):

- `PORT` — API server port (default `3001`)
- `PUBLIC_SITE_URL` / `VITE_SITE_URL` — Canonical HTTPS origin used in `sitemap.xml`, `robots.txt`, and `<link rel="canonical">` (e.g. `https://zentaro.example`)
- `TRUST_PROXY` — Set `true` behind TLS reverse proxies (Nginx, Cloudflare, Render, Railway, AWS ALB)
- `FORCE_HTTPS` — Automatically redirects HTTP traffic to HTTPS with HSTS in production (`true` by default when `NODE_ENV=production`)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — Initial administrator credentials seeded into SQLite (must be set explicitly in production)
- `SESSION_SECRET` — HMAC secret for signing session cookies (must be set explicitly in production)
- `CORS_ORIGIN` — Allowed development origin
- `DB_PATH` — Path to SQLite database file (`server/data/zentaro.db`)
- `UPLOAD_DIR` — Local directory for uploaded media (`server/uploads`)
- `VITE_CONTACT_ENDPOINT` — Public enquiry endpoint (`/api/enquiries` by default)
- `VITE_PLAUSIBLE_DOMAIN` / `VITE_GA_MEASUREMENT_ID` — Optional consent-gated external analytics IDs (first-party non-PII analytics works automatically after user consent)
