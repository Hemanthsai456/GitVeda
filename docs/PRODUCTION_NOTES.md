# Production Notes & Execution Plan

> **Live Website:** [https://gitveda.vercel.app](https://gitveda.vercel.app/)  
> **Repository:** [https://github.com/Hemanthsai456/GitVeda](https://github.com/Hemanthsai456/GitVeda)  
> **Last Updated:** 2026-12-29

This document tracks all verified security findings, stability fixes, UX polish, routing changes, and optional scaling upgrades for **GitVeda**, sorted in recommended execution order.

---

## Completed Hardening

- [x] **Cookie consent enforcement:** `ThemeToggle` (`ga_theme`) and `session-cache` (`ga_cache_v1:*`) check `loadCookieConsent()` before writing non-essential browser storage.
- [x] **GitHub OAuth error handling:** `/` reads `?authError=`, displays a dismissible notice, and cleans the URL bar.
- [x] **`AUTH_SECRET` production warning:** `getSigningSecret()` logs a warning in production if `AUTH_SECRET` is missing.
- [x] **OAuth callback `returnTo` hardening:** Rejects protocol-relative (`//`) and backslash (`\`) paths before redirecting.
- [x] **1.1 ReDoS-safe README parsing:** Replaced backtracking regexes with true `O(n)` single-pass scanners capped at `40,000` chars (`src/lib/readme-safe.ts`, `src/lib/flagship-ranker.ts`).
- [x] **1.2 Full SSRF guard in `checkLiveUrl`:** Blocks loopback, private, link-local, metadata, alternate IPv4 encodings (decimal/hex/octal/shorthand), IPv4-mapped IPv6, single-label hosts, DNS rebinding, and unsafe HTTP redirects (`src/lib/url-safety.ts`).
- [x] **1.3 Malformed cookie decoding safety:** Wrapped `decodeURIComponent()` in `try/catch` in `src/lib/guest-quota.ts` and `src/lib/cookie-consent.ts`.
- [x] **1.4 API JSON body validation:** Added `src/lib/request-validation.ts` and wired runtime shape/type checks + `SyntaxError` handling into `POST /api/analyze` and `POST /api/repo-audit`.
- [x] **1.5 Deleted unused `/api/ideas` route:** Removed `src/app/api/ideas/route.ts` and cleaned stale docs references.
- [x] **2.1 Guest limits & refresh guard:** Enforced guest allowance on `/api/repo-audit` and ignored anonymous `refresh: true` on both `/api/analyze` and `/api/repo-audit` (`src/lib/cache-policy.ts`). Added `3 / 5 min` refresh cooldown for signed-in users and masked unexpected `500` error messages.
- [x] **2.2 Skip caching partial reports:** Stopped writing `rateLimitedPartial` or `!searchSucceeded` reports to `analyzePublicCache` and `rateLimited` inspections to `repoAuditPublicCache`.
- [x] **2.3 Added `npm test` script:** Added `"test"` to `package.json` and unit tests for cache/refresh policy.

---

## Phase 1 — Critical Security & Crash Fixes *(Do First)*

*Zero external services required. Eliminates real event-loop freezes, SSRF risk, and `500` crashes.*

### 1.1 Fix ReDoS Event-Loop Freeze in `analyzeReadmeDepth` ✅ Completed
- **Files:** `src/lib/readme-safe.ts` (new), `src/lib/github.ts`, `src/lib/flagship-ranker.ts`
- **Resolution:** Replaced unbounded backtracking regexes with true `O(n)` single-pass scanners capped at `40,000` chars and escaped regex metacharacters in username matching. Verified against 100k+ repeated pathological inputs (`~43ms` total across all 6 payloads).

### 1.2 Fix SSRF Risk in `checkLiveUrl` ✅ Completed
- **Files:** `src/lib/url-safety.ts` (new), `src/lib/github.ts`
- **Resolution:** Enforces strict `http:`/`https:`, blocks credentials, private/loopback/link-local/metadata/CGNAT/reserved IPv4 & IPv6 (including IPv4-mapped IPv6), alternate IPv4 encodings (decimal, hex, octal, shorthand), single-label/internal hostnames, DNS resolution to blocked IPs, and manual redirects (max 3 hops, revalidating every `Location`).

### 1.3 Guard `decodeURIComponent` Against Malformed Cookies ✅ Completed
- **Files:** `src/lib/guest-quota.ts`, `src/lib/cookie-consent.ts`
- **Resolution:** Wrapped `decodeURIComponent()` in `try/catch` so malformed `%` sequences never throw `URIError` (`500`).

### 1.4 Validate API Request JSON Bodies & Field Types ✅ Completed
- **Files:** `src/lib/request-validation.ts` (new), `src/app/api/analyze/route.ts`, `src/app/api/repo-audit/route.ts`
- **Resolution:** Parses JSON inside `try/catch`, rejects `null`/arrays/wrong field types/oversized inputs with plain `400` responses instead of throwing `500`.

### 1.5 Delete Unused `/api/ideas` Route ✅ Completed
- **Resolution:** Deleted `src/app/api/ideas/route.ts` and synced `docs/API.md` and `README.md`.

---

## Phase 2 — Quota, Caching & Test Script

*Tightens API quota protection and prevents stale/partial scores from getting cached.*

### 2.1 Apply Guest Limits & Ignore Anonymous `refresh: true` ✅ Completed
- **Files:** `src/lib/cache-policy.ts` (new), `src/app/api/analyze/route.ts`, `src/app/api/repo-audit/route.ts`
- **Resolution:** Guests can audit repos within their 3-profile allowance, `refresh: true` is ignored for anonymous guests, signed-in users have a `3 / 5 min` refresh cooldown on `/api/analyze`, and unexpected `500` errors log server-side only with plain client messages.

### 2.2 Do Not Cache Partial Rate-Limited Reports ✅ Completed
- **Files:** `src/lib/cache-policy.ts`, `src/app/api/analyze/route.ts`, `src/app/api/repo-audit/route.ts`
- **Resolution:** Skips writing to server caches when `rateLimitedPartial`, `!searchSucceeded`, or `result.rateLimited` is true (returns `X-Cache: SKIP-PARTIAL`).

### 2.3 Add `"test"` Script to `package.json` & Security Tests ✅ Completed
- **Files:** `package.json`, `tests/security-hardening.test.mts`
- **Resolution:** Added `"test"` script covering all 8 test files (39 tests passing).

---

## Phase 3 — UX & Reliability Polish

*Quick, low-risk quality-of-life improvements.*

### 3.1 Keep Existing Report Visible on Failed Refresh
- **File:** `src/components/ProfileDashboard.tsx`
- **Root cause:** Render logic checks `error` before `report`, so a transient Refresh failure replaces the already-loaded report with an error screen.
- **Fix:** When `report !== null`, display refresh errors as a dismissible banner above the report instead of hiding it.

### 3.2 Align Home Page Guest-Limit Copy with Server Rules
- **File:** `src/app/page.tsx`
- **Root cause:** Copy says *"Sign in with GitHub or add your own GitHub token / Gemini key in Settings for unlimited scans"*, while `/api/analyze` only exempts GitHub Sign-In or a personal `githubToken` (not a Gemini key alone).
- **Fix:** Clarify that unlimited scans require **GitHub Sign-In** or a **personal GitHub token** in Settings.

### 3.3 Add Branded `src/app/error.tsx` Error Boundary
- **File:** `src/app/error.tsx` *(new)*
- **Fix:** Clean GitVeda recovery card with a **Try Again** button and link back to `/` instead of Next.js's default error page.

### 3.4 Use Deterministic `isStale` Timestamp in `RepositoriesTab`
- **File:** `src/components/RepositoriesTab.tsx`
- **Root cause:** Compares `repo.pushed_at` against `Date.now()` directly during render.
- **Fix:** Compare against `new Date(report.analyzedAt).getTime()` for pure, repeatable renders.

### 3.5 Deduplicate `GET /api/auth/session` Calls
- **Files:** `src/components/Navbar.tsx`, `src/app/page.tsx`, `src/components/ProfileDashboard.tsx`
- **Root cause:** Both `Navbar` and the active page component fetch `/api/auth/session` independently on every mount.
- **Fix:** Share session state via a lightweight React context or module-level promise cache.

---

## Phase 4 — Page-Only URL Routing *(Standalone Refactor)*

*Keeps GitHub account and repository names completely out of the browser URL bar.*

### 4.1 Migrate Routes to Page-Only Paths ✅ Completed
- **New canonical routes:** `/overview`, `/repos`, `/repo-audit`, `/brand`, `/roadmap` (legacy `/m/...` routes seamlessly hand off via `LegacyProfileHandoff` and strip usernames from the URL).
- **Behavior:** Active username & selected repo are stored in `src/lib/active-profile.ts` (memory + `sessionStorage`); opening dashboard routes with no active profile redirects cleanly to `/`.

### 4.2 Verify Live Tab Navigation
- Confirm clicking **Repositories** from `/overview` switches smoothly on `https://gitveda.vercel.app/` after Phase 4.

---

## Phase 5 — Perceived Latency, Navigation & Modal UX Investigation

*Investigate and eliminate sluggish/jarring transitions when opening/closing Settings, opening Full Audit and returning, and moving across dashboard views.*

### 5.1 Settings Modal Open/Close Latency & Cache Invalidation
- **Files:** `src/components/Navbar.tsx`, `src/components/SettingsModal.tsx`, `src/components/ProfileDashboard.tsx`
- **Root-cause areas to check:**
  - Verify closing Settings only dispatches `SETTINGS_UPDATED_EVENT` (and clears `session-cache`) when a key/toggle **actually changed** — not on simply opening and clicking **Done** or **X**.
  - Check whether `backdrop-blur-sm` + full-screen fixed overlay causes paint lag on lower-end GPUs.
  - Add smooth, lightweight open/close transitions and `Escape` / click-outside close.

### 5.2 Full Audit Open / Back Navigation Flow
- **Files:** `src/components/RepositoriesTab.tsx`, `src/components/RepoAuditView.tsx`, `src/components/ActiveProfilePage.tsx`
- **Root-cause areas to check:**
  - Opening `/repo-audit` and navigating back to `/repos` should feel instant without flashing, re-fetching, or losing scroll/filter position (`mode`, `domainFilter`, `sortBy`, search query).
  - Investigate whether client-side state, route transitions, or real network latency on `/api/repo-audit` causes the perceived lag (profile both API response time and React render time).
  - Consider keeping repo audit view mounted cleanly or preserving filter & scroll state in `sessionStorage` / memory.

### 5.3 Overall Navigation Smoothness & Render Profiling
- Measure real render counts & paint timings across `/`, `/overview`, `/repos`, `/repo-audit`, and `SettingsModal` to distinguish true API latency from React/CSS UI lag, then fix both cleanly.

---

## Phase 6 — External Services & Deferred Features *(Optional / When Needed)*

### 6.1 Cloudflare Turnstile Client Widget
- **Current state:** Server verification exists (`src/lib/turnstile.ts`) and `/api/auth/session` returns `turnstileSiteKey`, but no frontend widget is rendered.
- **Warning:** Do **not** set `TURNSTILE_SECRET_KEY` in Vercel until the widget is added to `/` and `ProfileDashboard.tsx` (otherwise every guest search returns `403`).

### 6.2 Distributed Rate Limiting, Guest IP Counter & Cache (Upstash Redis)
- **Root cause:** In-memory rate limits (`src/lib/security.ts`), public caches (`src/lib/server-cache.ts`), and cookie-only guest counts (`src/lib/guest-quota.ts`) are weak across serverless cold starts and can be bypassed by omitting cookies.
- **Fix:** Back all three with **Upstash Redis** (or Cloudflare KV) when traffic scales.
- **Note:** Vercel automatically overwrites `x-forwarded-for`, so IP header spoofing applies mainly outside Vercel.

### 6.3 Deferred Dashboard Tabs
- `src/components/BrandStudioTab.tsx` and `src/components/RoadmapTab.tsx` remain `DEV` placeholders for future milestones.

---

## Phase 7 — SEO, GEO, AEO, Discovery Files & Analytics

*Make GitVeda fully crawl-friendly, indexable, and citable by search engines and AI answer engines.*

### 7.1 Discovery & Standard Well-Known Files
- [x] **`robots.txt`** (`src/app/robots.ts`) — review & update rules for search/AI crawlers (`OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, `Googlebot`, etc.) as needed.
- [x] **`sitemap.xml`** (`src/app/sitemap.ts`) & **HTML `/sitemap`** (`src/app/sitemap/page.tsx`) — keep routes and `lastModified` dates synced after any routing change (e.g., Phase 4).
- [ ] **`public/humans.txt`** — creator credit, team, site stack, and standards.
- [ ] **`public/.well-known/security.txt`** (RFC 9116) — vulnerability reporting contact (`Contact`, `Expires`, `Preferred-Languages`, `Policy`).
- [ ] **`public/llms.txt`** *(and optional `llms-full.txt`)* — concise machine-readable overview of GitVeda, scoring methodology, key routes, and usage rules for AI agents.
- [ ] **`public/ai.txt`** — clear AI crawler / citation / training preferences.
- [ ] **Favicon, App Icons & Web Manifest** (`src/app/icon.tsx` or `favicon.ico`, `apple-icon.png`, `src/app/manifest.ts`) — crisp brand icons across tabs, mobile home screens, and bookmarks.
- [ ] **Open Graph & Twitter Preview Image** (`src/app/opengraph-image.tsx` + `twitter-image.tsx`, `1200×630`) — rich preview cards on LinkedIn, X, Discord, WhatsApp, and Slack.

### 7.2 SEO, GEO & AEO Optimization
- [ ] **Per-page metadata & canonical URLs:** Unique `title`, `description`, `alternates.canonical`, `openGraph`, and `twitter` metadata on every public page (`/`, `/privacy`, `/terms`, `/cookies`, `/disclaimer`, `/sitemap`).
- [ ] **Structured Data (JSON-LD):** Add `SoftwareApplication` / `WebApplication` / `WebSite` / `FAQPage` schema on `/` and `BreadcrumbList` where appropriate for rich search snippets and AEO/GEO citations.
- [ ] **Semantic HTML & Crawlability:** Verify clear heading hierarchy (`h1` → `h2` → `h3`), descriptive link text, `alt` attributes, and clean FAQ/explainer copy answering common queries directly for answer engines.
- [ ] **Search Engine Verification & Indexing:**
  - Verify `https://gitveda.vercel.app/` in **Google Search Console** (and Bing Webmaster Tools / IndexNow).
  - Submit `https://gitveda.vercel.app/sitemap.xml` and re-submit whenever routes change.

### 7.3 Analytics & Tag Management
- [ ] **Vercel Web Analytics** — enable cookieless visitor & page-view tracking in Vercel Dashboard (`@vercel/analytics`).
- [ ] **Google Analytics 4 (GA4) / Google Tag (`gtag.js`):** Optional — wire via `NEXT_PUBLIC_GA_ID` and **gate loading strictly on Cookie Consent** (`consent.performance` / analytics toggle in `CookieConsent.tsx`).
- [ ] **Recent & Most Frequent Profile Counters:** Track aggregate counts in Upstash Redis (or Supabase Postgres) without storing personal visitor identities.
- [ ] **Sync `/cookies` & `/privacy`:** Update Cookie Policy inventory and Privacy Policy processors immediately before enabling GA4, Google Tag, or analytics counters.

---

## Phase 8 — Custom Loading & Analysis Animations

*Replace generic spinning `Loader2` buffering icons with purposeful, domain-relevant animations that communicate real progress (respecting `prefers-reduced-motion`).*

### Places to Implement
1. **Profile Analysis Loading (`src/components/ProfileDashboard.tsx`)**
   - *Current:* Simple `Loader2` spinner + `"Analyzing @username"`.
   - *Proposed animation:* Step-by-step live scanning pipeline / radar pulse cycling through real stages (e.g., *Fetching profile & repos* → *Inspecting tests, CI & README depth* → *Checking PRs, reviews & forks* → *Computing 1000-pt Signal Index* → *Generating summary*), paired with subtle shimmer skeleton placeholders for the Identity card, ScoreRing, and 4 pillar cards.
2. **Home / Search Submission Transition (`src/app/page.tsx` & `src/components/Navbar.tsx`)**
   - *Current:* Plain button spinner or instant click with no visual momentum.
   - *Proposed animation:* Crisp inline progress bar / glowing search border pulse and animated button label (*"Scanning..."*) as navigation starts.
3. **Single-Repository Full Audit (`src/components/RepoAuditView.tsx`)**
   - *Current:* Simple `Loader2` spinner + `"Auditing username/repo"`.
   - *Proposed animation:* Animated file-tree / checklist scan effect (showing checklist items lighting up softly as *README* → *Tests & CI* → *Standards & Reproducibility* → *Architecture* → *Health Score* are evaluated) with skeleton cards matching the audit layout.
4. **All-Repo Deep Scan (`src/components/RepositoriesTab.tsx`)**
   - *Current:* Small spinner inside the **`Deep Scan All Repos`** button.
   - *Proposed animation:* Smooth progress/sweep shimmer across non-flagship repository cards and a live animated pulse badge indicating batch scanning is underway.
5. **Refresh Analysis (`src/components/RepositoriesTab.tsx` & `ProfileDashboard.tsx`)**
   - *Current:* Spinning `RefreshCw` icon (and full-screen wipe when loading).
   - *Proposed animation:* Subtle top indeterminate progress bar while keeping the current report visible until fresh data arrives (pairs with Phase 3.1).
6. **GitHub OAuth Redirect / Active Route Hydration (`src/components/ActiveProfilePage.tsx`)**
   - *Current:* Blank dashboard area below `<Navbar />` during the brief frame before redirect/hydration.
   - *Proposed animation:* Minimal brand mark pulse (`GitVeda` icon breathing subtly) if redirecting or waiting on auth callback.

---

## Deployment Configuration Reminders
- Ensure **`AUTH_SECRET`** is set in Vercel (prevents signed cookies from resetting across cold starts).
- Keep **`GITHUB_TOKEN`** fine-grained, public-only, read-only (zero private repo permissions).
- Keep **`TURNSTILE_SECRET_KEY`** unset until Phase 6.1 is completed.
