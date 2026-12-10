# Zentaro Technologies: Privacy, Cookie Consent, Legal Policies & Forms Audit and Implementation Report

**Target Platform:** https://zentarotechs.com (Frontend SPA, Express/SQLite SSR Server, and Internal Editorial CMS)  
**Assessment & Implementation Date:** December 10, 2026  
**Notice:** This report documents technical engineering changes, codebase verification, primary legal research references, and policy-readiness improvements. It is not formal legal advice and does not certify statutory regulatory compliance. Qualified legal counsel must review legal entity disclosures, statutory applicability, cross-border transfer mechanisms, and mandatory governance filings before commercial sign-off.

---

## 1. Initial Audit Findings

Before editing any file, the live production deployment (`https://zentarotechs.com`) and the full client/server codebase were audited end-to-end:

- **Production Routing Snapshot (`2026-12-10`):** Public requests to `/privacy`, `/cookies`, `/terms`, `/privacy-policy`, `/cookie-policy`, and `/terms-and-conditions` returned HTTP `200` with the static Vite SPA shell (`4,405` bytes). Legacy URLs `/privacy`, `/cookies`, and `/terms` were listed in `public/sitemap.xml`, `public/llms.txt`, `server/index.ts`, and `src/components/layout/Footer.tsx` rather than canonical `/privacy-policy`, `/cookie-policy`, and `/terms-and-conditions`.
- **Cookie Consent Architecture:** Non-essential analytics telemetry (`zentaro_vid_v1`, `zentaro_sid_v1`, `/api/analytics/batch`, GA4 Consent Mode v2, Plausible, Clarity) and `localStorage` locale persistence (`zentaro_locale_v1`) were already gated behind `src/lib/consent.ts` and `src/lib/analytics.ts`. However, UI parity and accessibility controls had critical gaps (see Section 2).
- **Legal Documentation & Technical Alignment:** While detailed policy drafts existed in `src/data/legalCompliance.ts`, four concrete code-to-policy discrepancies and a shortened 3-section Terms placeholder existed.
- **Internal CMS Governance:** Articles, authors, categories, analytics, and AI Visibility existed under `/admin`, but legal policy documents and the declared cookie/storage inventory were hardcoded in TypeScript without CMS draft/preview/publish, revision history, or CRUD triage controls for enquiries and privacy requests.

---

## 2. Existing Problems Discovered (With Severity)

| Severity | Area | Finding in Initial Audit |
|---|---|---|
| **Critical** | Cookie Banner (`src/components/legal/CookieConsentBanner.tsx`) | Banner omitted the first-layer `Customize Preferences` action (showing only 2 buttons), lacked a keyboard `Tab` focus trap and trigger focus return when opening/closing the Preference Centre modal, and lacked expandable per-category cookie inspection. |
| **High** | Legal/Code Parity (`src/data/legalCompliance.ts`) | Four technical mismatches existed: (1) `zentaro_locale_v1` listed 8 locales while `src/i18n/config.ts` supports 12 (`en, si, ta, ja, zh, ko, es, no, it, de, nl, hi`); (2) analytics retention stated 180-day default instead of `server/db.ts` implemented `90` days (configurable `7` to `730` days); (3) `zentaro_sstart_v1` (`sessionStorage`) was omitted; (4) `12 hours` idle session timeout on `zentaro_session` (`server/middleware.ts`) was omitted. |
| **High** | Canonical Legal URLs & Terms Scope (`src/App.tsx`, `server/index.ts`, `src/pages/LegalAndCareersPages.tsx`) | Public routes exposed `/privacy`, `/cookies`, and `/terms` without canonical `/privacy-policy`, `/cookie-policy`, `/terms-and-conditions` and without HTTP `301` redirects; `TermsPage` rendered only 3 summary sections from `ui.termsPage` instead of a full 14-section Website Terms of Use notice distinguishing website use from commercial MSA/SOW contracts. |
| **High** | Forms & CMS Privacy Management (`src/pages/HomePage.tsx`, `src/components/legal/PrivacyRequestForm.tsx`, `server/routes/admin.ts`) | Project Enquiry form omitted optional Contact Number, `aria-describedby` links to field helper/error notes, and the explicit pre-submission acknowledgment statement; `/admin` had no UI/API to manage versioned legal policies, manage the cookie inventory, delete enquiries, or update/delete privacy rights requests. |
| **Medium** | Floating Banner Scroll Occlusion (`src/styles.css`, caught during initial `1440x900` Playwright check) | When scrolling to the very bottom on first visit while the fixed bottom-right `.ent-consent-banner` was open, it occluded the footer `Cookie Preferences` and `Top` buttons. Fixed by toggling `data-consent-banner="open"` spacing on `.ent-footer`. |
| **Low** | Shared Rate Limiter (`server/routes/public.ts`) | `/api/enquiries` and `/api/privacy-requests` shared one rate limiter instance (`enquiryLimiter`), meaning high enquiry volume could rate-limit a privacy rights submission. Split into dedicated `privacyRequestLimiter`. |

---

## 3. Legal and Regulatory Sources Reviewed (Verified December 10, 2026)

- **Sri Lanka Personal Data Protection Act, No. 9 of 2022 & Personal Data Protection (Amendment) Act, No. 22 of 2025 (certified October 30, 2025):**
  - *Operational provisions as of December 10, 2026:* **Part V** (establishment of the Data Protection Authority of Sri Lanka, Gazette Extraordinary No. 2341/59 dated July 17, 2023) and **Parts VI, VIII, IX, and X** (Gazette Extraordinary No. 2366/08 dated December 1, 2023).
  - *Amendment Act No. 22 of 2025:* Amended `s.1(3)` commencement rules, repealed older fixed calendar deadlines, amended `s.17` response extensions (1 month extendable by up to 2 months), `s.19`, and `s.26`.
  - *Upcoming commencement:* **Gazette Extraordinary No. 2498/16 (July 22, 2026)** appoints **January 1, 2027** for **Sections 2 and 3, Part I, and Part III**; **Part II (Data Subject Rights)**, **Part IV**, and **Part VII (Penalties)** remain pending separate Gazette orders. Accordingly, Zentaro policies explicitly distinguish active controls from provisions commencing on or after January 1, 2027.
- **European Union GDPR (Regulation (EU) 2016/679) & ePrivacy Directive (2002/58/EC):** Prior opt-in consent before setting or reading non-essential browser storage, comparable prominence between Accept and Reject options, granular preference toggles, easy consent withdrawal, and data-minimised consent records where EEA visitors are concerned.
- **United Kingdom GDPR, Data Protection Act 2018 & PECR (updated alongside the Data (Use and Access) Act):** Strict consent gate before optional analytics/functional storage, transparent cookie disclosures, and opt-outParity where UK visitors access the platform.
- **Documentation location:** Encoded in `REGULATORY_FRAMEWORKS` inside [src/data/legalCompliance.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/data/legalCompliance.ts).

---

## 4. Policies Created or Revised

- **Privacy Policy (`/privacy-policy`):** Revised to 23 numbered sections (`1. Introduction` through `23. Contact Information and Privacy Enquiries`) in [src/data/legalCompliance.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/data/legalCompliance.ts) and seeded via [server/seedPolicies.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/seedPolicies.ts). Updated to reflect all 12 supported locales, `contact_number` collection, `90`-day default / `7–730`-day configurable analytics retention, `12`-hour idle timeout on CMS sessions, `180`-day consent renewal window, and accurate Sri Lanka PDPA/Gazette timelines.
- **Cookie Policy (`/cookie-policy`):** Revised to 6 comprehensive sections (`1. What Cookies and Browser Storage Technologies Are` through `6. Policy Updates & Versioning`) plus the live 8-item verified cookie/storage table synced from `GET /api/policies/cookie-policy`.
- **Website Terms of Use (`/terms-and-conditions`):** Expanded from 3 summary blocks into 14 full numbered sections (`TERMS_POLICY_SECTIONS` in [src/data/legalCompliance.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/data/legalCompliance.ts) and [server/seedPolicies.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/seedPolicies.ts)), explicitly separating website usage from signed Master Services Agreements / Statements of Work and avoiding invented corporate numbers or office addresses.
- **Canonical Routing & Legacy 301 Redirects:** Updated [server/index.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/index.ts), [src/App.tsx](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/App.tsx), [src/components/layout/Footer.tsx](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/components/layout/Footer.tsx), [public/sitemap.xml](file:///c:/Users/arudk/Downloads/Zentaro%20Website/public/sitemap.xml), and [public/llms.txt](file:///c:/Users/arudk/Downloads/Zentaro%20Website/public/llms.txt) so `/privacy-policy`, `/cookie-policy`, and `/terms-and-conditions` are canonical, while `/privacy`, `/cookies`, `/terms` (and `/:locale/*` equivalents) return HTTP `301` server redirects and `<Navigate replace />` client redirects.

---

## 5. Cookie and Browser Storage Technologies Identified (Verified Inventory)

Verified directly in [src/lib/consent.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/lib/consent.ts), [src/lib/analytics.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/lib/analytics.ts), [src/i18n/I18nContext.tsx](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/i18n/I18nContext.tsx), [server/middleware.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/middleware.ts), [server/routes/auth.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/routes/auth.ts), and seeded into `legal_cookie_items` in [server/seedPolicies.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/seedPolicies.ts):

| Name | Provider | Category | Storage / First-Party | Duration | Consent Requirement |
|---|---|---|---|---|---|
| `zentaro_consent_v1` | Zentaro Technologies | Strictly Necessary | `localStorage` (1st-party) | Persistent (180-day renewal check / policy version change) | Not required (stores consent choice) |
| `zentaro_session` | Zentaro Technologies | Strictly Necessary | HTTP Cookie `HttpOnly; SameSite=Lax; Secure` (1st-party) | 7 days max / 12 hours idle timeout | Not required (`/admin` auth only) |
| `zentaro_locale_v1` | Zentaro Technologies | Functional | `localStorage` (1st-party) | Persistent while Functional active | Opt-in Functional consent |
| First-Party Event Telemetry (`/api/analytics`, `/api/analytics/batch`) | Zentaro Technologies | Analytics & Performance | Stateless API POST (1st-party) | Default 90 days (configurable 7 to 730 days) | Opt-in Analytics consent |
| `zentaro_vid_v1`, `zentaro_sid_v1`, `zentaro_sstart_v1` | Zentaro Technologies | Analytics & Performance | `localStorage` & `sessionStorage` (1st-party) | Session / persistent until opt-out or renewal | Opt-in Analytics consent |
| `_ga`, `_ga_<container-id>` (Conditional GA4) | Google LLC | Analytics & Performance | HTTP Cookie via `gtag.js` (when env set) | GA4 property setting (expired on opt-out) | Opt-in Analytics consent + `VITE_GA_MEASUREMENT_ID` |
| Plausible Script (Conditional) | Plausible Insights OU | Analytics & Performance | External script, cookieless (when env set) | Sessionless | Opt-in Analytics consent + `VITE_PLAUSIBLE_DOMAIN` |
| `_clck`, `_clsk` (Conditional Microsoft Clarity) | Microsoft Corporation | Analytics & Performance | HTTP Cookie via `clarity.ms` (when env set) | 1 day to 1 year (expired on opt-out) | Opt-in Analytics consent + `VITE_CLARITY_PROJECT_ID` |

Advertising & Targeting technologies in codebase: **0 installed** (category retained transparently and off by default).

---

## 6. Consent-Management Changes

- **[src/lib/consent.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/lib/consent.ts):** Incremented `CONSENT_VERSION` to `3` and `POLICY_VERSION` to `'2026-12-10'`; added `CONSENT_RENEWAL_DAYS = 180` (`expiresAt` enforcement triggering `needsRenewal`), and added `syncExpectedPolicyVersion()` so publishing a new CMS policy version automatically prompts returning visitors for updated consent.
- **[src/components/legal/CookieConsentBanner.tsx](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/components/legal/CookieConsentBanner.tsx):** Restored all three banner controls (`Reject Non-Essential`, `Customize Preferences`, `Accept All`) with equal button legibility; implemented modal keyboard `Tab` focus-trapping, `Escape` closing, trigger focus restoration, `.ent-modal-scroll-body` independent vertical scrolling with sticky modal header/footer, per-category expandable `Inspect X declared item(s)` inspector synced from `GET /api/consent-config`, and `data-consent-banner="open"` document flag.
- **[src/styles.css](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/styles.css):** Styled `.ent-consent-banner` (`min(390px, calc(100vw - 28px))`), `.ent-consent-modal` flex layout, `.ent-modal-scroll-body`, `.ent-consent-inspect-*`, and footer clearance (`padding-bottom: 190px` desktop / `245px` mobile when banner is open).
- **[src/i18n/bundles/en.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/i18n/bundles/en.ts):** Updated `ui.cookie` labels (`customise: 'Customize Preferences'`, `2026-12-10` version and 180-day renewal copy).

---

## 7. Forms and Validation Improvements

- **Project Enquiry Form ([src/pages/HomePage.tsx](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/pages/HomePage.tsx), [src/i18n/types.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/i18n/types.ts), [src/i18n/bundles/en.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/i18n/bundles/en.ts), [server/routes/public.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/routes/public.ts), [server/db.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/db.ts)):**
  - Added optional `contactNumber` (`#enquiry-contact-number`, `maxLength={40}`) validated by Zod (`contactNumber: z.string().trim().max(40).optional().default('')`) and persisted in `enquiries.contact_number`.
  - Added explicit `id`, `htmlFor`, contextual `.ent-field-helper` notes, `aria-invalid`, and `aria-describedby` links across enquiry inputs.
  - Updated pre-submission privacy acknowledgment directly under the submit button: `"By submitting this form, you acknowledge that Zentaro Technologies will use the information provided to respond to your enquiry in accordance with our Privacy Policy."` linking to `/privacy-policy`.
  - Confirmed zero pre-checked marketing consent checkboxes exist (`Zentaro` does not run an email newsletter).
- **Privacy & Data Rights Request Portal ([src/components/legal/PrivacyRequestForm.tsx](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/components/legal/PrivacyRequestForm.tsx), [server/routes/public.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/routes/public.ts)):**
  - Added per-field `id`, `aria-invalid`, and `aria-describedby` error/helper associations plus dedicated `privacyRequestLimiter` (`12` requests / 15 min) separate from `/api/enquiries`, preserving honeypot + dwell-time + SHA-256 10-minute deduplication.

---

## 8. Analytics Privacy Changes

- Verified in [src/lib/analytics.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/lib/analytics.ts) and [server/routes/public.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/routes/public.ts) that zero analytics calls (`/api/analytics`, `/api/analytics/batch`, GA4, Plausible, Clarity) execute prior to explicit Analytics consent.
- Withdrawing consent clears `zentaro_locale_v1`, `zentaro_vid_v1`, `zentaro_sid_v1`, and `zentaro_sstart_v1`, halts batching, expires client-accessible `_ga` / `_clck` / `_clsk` cookies, revokes Clarity consent, and updates Google Consent Mode v2 (`denied`).
- Backend analytics retain keyed HMAC-SHA256 visitor hashes in memory only (zero raw IPs persisted), mask all form text/passwords/keystrokes, default to `90` days retention (`7–730` days configurable), and reconcile documentation accuracy inside `legalCompliance.ts` and `seedPolicies.ts`.

---

## 9. CMS Improvements

- **Database Schema ([server/db.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/db.ts), [server/seedPolicies.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/seedPolicies.ts)):** Added `legal_policies` (separate published vs unpublished `draft_*` columns + `has_unpublished_draft`), `legal_policy_revisions`, and `legal_cookie_items` tables idempotently seeded on startup.
- **Public & Admin Policy APIs ([server/routes/public.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/routes/public.ts), [server/routes/admin.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/routes/admin.ts), [src/lib/api.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/lib/api.ts)):**
  - Public endpoints: `GET /api/policies`, `GET /api/policies/:slug` (serves unpublished drafts ONLY when `?preview=1` AND caller holds a valid privileged CMS session; unauthenticated `?preview=1` receives published copy only), and `GET /api/consent-config`.
  - Role-restricted admin endpoints (`requireRole('admin')` + audit logging): `GET /api/admin/policies`, `GET /api/admin/policies/:slug/revisions`, `PUT /api/admin/policies/:slug`, `POST /api/admin/policies/:slug/publish`, `GET/POST/PUT/DELETE /api/admin/cookie-inventory`, `DELETE /api/admin/enquiries/:id`, `PATCH /api/admin/privacy-requests/:id`, and `DELETE /api/admin/privacy-requests/:id`.
- **CMS Workspace UI ([src/components/cms/PoliciesWorkspace.tsx](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/components/cms/PoliciesWorkspace.tsx), [src/pages/AdminPage.tsx](file:///c:/Users/arudk/Downloads/Zentaro%20Website/src/pages/AdminPage.tsx)):** Added `Policies & Privacy` tab with 4 sub-tabs (`Legal Policies` with Draft Save / Preview Draft / Publish + Revision History, `Cookie Inventory` CRUD, `Privacy Requests` status triage/delete, and `Project Enquiries` inspection/delete), enforcing `admin` role checks cleanly.

---

## 10. Testing Performed

1. **Em-Dash Hygiene Check:** Recursive `Select-String` across `src`, `server`, `docs`, `public` (`*.ts, *.tsx, *.css, *.md, *.txt`) returned `0` prohibited `U+2014` characters.
2. **Type-Check & Production Build (`npm run check`):** Passed cleanly (`tsc -b`, `tsc -p tsconfig.server.json`, and `vite build` completed with exit code `0`).
3. **API & CMS Integration Suite (`npm run test:api`):** All **17 / 17** tests in [server/tests/cms.test.ts](file:///c:/Users/arudk/Downloads/Zentaro%20Website/server/tests/cms.test.ts) passed (`0` failures, `0` skipped), covering RBAC, session idle timeout & lockout, `/privacy` / `/cookies` / `/terms` / `/si/privacy` HTTP `301` redirects, `/sitemap.xml` canonical URLs, `contactNumber` persistence, policy draft preview access isolation, revision history logging, cookie inventory CRUD, privacy request status updates, and enquiry deletion.
4. **End-to-End Multi-Viewport Browser Verification (`http://localhost:4175`):**
   - **Pre-Consent & Cookie Controls:** Confirmed zero `/api/analytics/*` calls fired before consent, non-essential toggles defaulted to `false`, modal opened with 4 categories, expandable cookie inspection displayed declared entries, `.ent-modal-scroll-body` scrolled independently (`-500px` body delta vs `0px` header delta), `Escape` closed modal, `Tab` focus remained inside dialog (`12/12` consecutive presses), Functional + Analytics opt-in persisted across reload (`GET /api/analytics/config -> 200`, `POST /api/analytics/batch -> 202`), and `/cookie-policy` withdrawal immediately reset chips and expired tracking state.
   - **Canonical Policy Routes & Content Counts:** `/privacy`, `/cookies`, `/terms` resolved cleanly to `/privacy-policy` (`26` section `h2` headings including all 23 numbered sections), `/cookie-policy` (`7` section `h2` headings including all 6 sections + 8 inventory rows), and `/terms-and-conditions` (`14` section `h2` headings).
   - **Responsive Width Verification (All 11 Widths):** Tested `320px`, `360px`, `375px`, `390px`, `414px`, `430px`, `768px`, `1024px`, `1280px`, `1440px`, and `1920px` on `/`, `/privacy-policy`, and `/cookie-policy` (including open modal bounds at `320x740` and `375x812`). Zero horizontal page overflow observed at any width; data tables scrolled horizontally inside `.legal-table-wrap`.
   - **Forms & CMS Governance Flow:** Verified Project Enquiry validation (`aria-invalid="true"` + error messages), valid submission with `contactNumber` (`POST /api/enquiries -> 201`), Privacy Request submission (`POST /api/privacy-requests -> 201`, `ZPR-00001`), `/admin` login, status update to `completed` persisted across reload, and `?preview=1` draft notice rendering.

---

## 11. Outstanding Issues and Limitations

- **First-Visit Floating Banner Re-Verification After Footer Clearance CSS Fix:** During the initial `1440x900` check prior to adding `html[data-consent-banner='open'] .ent-footer` clearance, the first-visit banner occluded the footer `Cookie Preferences` button when scrolled to the page bottom. During the second browser verification pass after the CSS fix, footer layout (`1440x900` and `375x812`) passed cleanly, but the browser profile retained stored `zentaro_consent_v1` (`bannerCount: 0`), and isolated sandbox constraints prevented clearing `localStorage` via `page.evaluate`. Re-verify in an incognito browser tab on production deployment.
- **Unconfigured Optional Third-Party Analytics Variables:** `VITE_GA_MEASUREMENT_ID`, `VITE_PLAUSIBLE_DOMAIN`, and `VITE_CLARITY_PROJECT_ID` are documented conditionally in the Cookie Inventory and remain unconfigured (dormant) by default unless supplied in hosting environment settings.
- **Static Fonts CDN Transmission:** Public pages load Manrope, IBM Plex Mono, and Noto Sans from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`), which inherently transmits visitor IP/User-Agent headers to Google CDN unless self-hosted later.

---

## 12. Items Requiring Qualified Legal Review

Before relying on these policies for formal regulatory compliance sign-off, qualified legal counsel in Sri Lanka and target export jurisdictions should review:

1. **Legal Entity Registration Details & Physical Notice Address:** Confirm official registered corporate name, business registration / incorporation number, and designated physical office address for Privacy Policy Section 2 and Website Terms of Use Section 13 (currently omitted intentionally rather than fabricated).
2. **Sri Lanka PDPA Part I / Part III Commencement Readiness (January 1, 2027) & Data Protection Officer (DPO) Criteria:** Confirm whether Zentaro Technologies' processing volume or activities trigger mandatory DPO appointment thresholds once relevant Gazette orders take effect.
3. **Cross-Border Transfer Safeguards:** Validate Standard Contractual Clauses (EU SCCs), UK IDTA, or Sri Lanka PDPA adequacy/transfer mechanisms covering Vercel CDN edge hosting, cloud backend deployments, and Google Fonts CDN.
4. **Governing Law, Venue & Liability Caps:** Review Website Terms of Use Section 11 (Limitation of Liability) and Section 13 (Governing Law and Jurisdiction) alongside Zentaro's commercial Master Services Agreements.
5. **Sector-Specific Client Contracts:** Ensure client engagements involving banking, healthcare, AI datasets, or regulated European/UK personal data include executed DPAs/MSAs independent of these public website terms.
