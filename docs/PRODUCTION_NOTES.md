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

## Phase 3 — UX & Reliability Polish ✅ Completed

*Quick, low-risk quality-of-life improvements.*

### 3.1 Keep Existing Report Visible on Failed Refresh ✅ Completed
- **File:** `src/components/ProfileDashboard.tsx`
- **Resolution:** Renders refresh/deep-scan errors as a dismissible banner above the existing report instead of hiding loaded data.

### 3.2 Align Home Page Guest-Limit Copy with Server Rules ✅ Completed
- **File:** `src/app/page.tsx`
- **Resolution:** Clarified that unlimited scans require **GitHub Sign-In** or a **personal GitHub token** in Settings (not a Gemini key alone).

### 3.3 Add Branded `src/app/error.tsx` Error Boundary ✅ Completed
- **File:** `src/app/error.tsx` *(new)*
- **Resolution:** Clean GitVeda recovery card with **Try Again** (`reset()`) and **Back to Home** (`/`).

### 3.4 Use Deterministic `isStale` Timestamp in `RepositoriesTab` ✅ Completed
- **File:** `src/components/RepositoriesTab.tsx`
- **Resolution:** Compares `repo.pushed_at` against `new Date(report.analyzedAt).getTime()` instead of `Date.now()`.

### 3.5 Deduplicate `GET /api/auth/session` Calls ✅ Completed
- **Files:** `src/lib/auth-client.ts` *(new)*, `src/components/Navbar.tsx`, `src/app/page.tsx`, `src/components/ProfileDashboard.tsx`
- **Resolution:** Shared in-flight promise + 30s TTL cache (`invalidateAuthSessionCache()` called on sign-out).

---

## Phase 4 — Page-Only URL Routing *(Standalone Refactor)*

*Keeps GitHub account and repository names completely out of the browser URL bar.*

### 4.1 Migrate Routes to Page-Only Paths ✅ Completed
- **New canonical routes:** `/overview`, `/repos`, `/repo-audit`, `/brand`, `/roadmap` (legacy `/m/...` routes seamlessly hand off via `LegacyProfileHandoff` and strip usernames from the URL).
- **Behavior:** Active username & selected repo are stored in `src/lib/active-profile.ts` (memory + `sessionStorage`); opening dashboard routes with no active profile redirects cleanly to `/`.

### 4.2 Verify Live Tab Navigation
- Confirm clicking **Repositories** from `/overview` switches smoothly on `https://gitveda.vercel.app/` after Phase 4.

---

## Phase 5 — Perceived Latency, Navigation & Modal UX Investigation ✅ Completed

*Eliminated sluggish/jarring transitions when opening/closing Settings and moving between Repositories and Full Audit.*

### 5.1 Settings Modal Open/Close Latency & Cache Invalidation ✅ Completed
- **Files:** `src/components/Navbar.tsx`, `src/components/SettingsModal.tsx`
- **Root cause fixed:** Closing Settings unconditionally called all 3 `save*` helpers, dispatching `SETTINGS_UPDATED_EVENT` 3 times even when nothing changed — wiping the session cache and triggering full re-fetches!
- **Resolution:** Diffs values before saving/dispatching, removes expensive `backdrop-blur-sm` overlay repaint, and adds `Escape` + click-outside close.

### 5.2 Full Audit Open / Back Navigation Flow ✅ Completed
- **File:** `src/components/RepositoriesTab.tsx`
- **Resolution:** Preserves search query, filter pill, domain filter, sort mode, `Hide Archived` toggle, and scroll position in memory per profile so returning from `/repo-audit` restores the exact view immediately.

### 5.3 Overall Navigation Smoothness ✅ Completed
- **Resolution:** Combined with `window.history.replaceState` instant tab switching and `useLayoutEffect` cache hydration from Phase 4.

---

## Phase 6 — External Services & Deferred Features *(Optional / When Needed)*

### 6.1 Cloudflare Turnstile Client Widget ✅ Completed
- **Files:** `src/lib/turnstile-client.ts` *(new)*, `src/components/TurnstileWidget.tsx` *(new)*, `src/app/page.tsx`, `src/components/ProfileDashboard.tsx`
- **Resolution:** Renders an explicit dark-mode `interaction-only` Turnstile widget for anonymous guests whenever `TURNSTILE_SITE_KEY` is configured (hidden for signed-in users and BYO GitHub token users). Hands off single-use tokens cleanly from `/` to `/overview`, waits smoothly on `/overview` if needed, sends `turnstileToken` to `POST /api/analyze`, and resets after each request.
- **Deployment note:** Safe to set both `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in Vercel once this change is deployed.

### 6.2 Distributed Rate Limiting, Guest IP Counter & Cache (Upstash Redis) ✅ Completed
- **Files:** `src/lib/redis.ts` *(new)*, `src/lib/security.ts`, `src/lib/server-cache.ts`, `src/lib/guest-quota.ts`, `src/app/api/analyze/route.ts`, `src/app/api/repo-audit/route.ts`
- **Resolution:** Added lazy singleton Upstash Redis REST client (`@upstash/redis`), distributed `checkRateLimitAsync` / `guardApiRequestAsync`, L1+L2 `PublicResponseCache` (15-min Redis TTL), and IP-backed `evaluateGuestIpQuota` Redis set. Falls back gracefully to in-memory stores when `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are unset.
- **Bug fixed:** `/api/repo-audit` no longer fails Turnstile for guests whose profile username is already verified in their signed `ga_guest` cookie.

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
- Keep **`TURNSTILE_SECRET_KEY`** paired with `TURNSTILE_SITE_KEY` in Vercel now that Phase 6.1 is implemented (deploy the widget before enabling the secret in production).
