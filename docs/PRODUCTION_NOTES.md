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

---

## Phase 1 — Critical Security & Crash Fixes *(Do First)*

*Zero external services required. Eliminates real event-loop freezes, SSRF risk, and `500` crashes.*

### 1.1 Fix ReDoS Event-Loop Freeze in `analyzeReadmeDepth`
- **File:** `src/lib/github.ts` (`analyzeReadmeDepth`, lines 140–168)
- **Root cause:** Regexes such as `!\[.*\]\(.*\)`, `https?:\/\/.*\.(vercel\.app|...)`, and `` /```[\s\S]{15,}```/ `` run on unbounded README text. A crafted README repeating `![` 100,000 times stalls Node's event loop for ~30 seconds, blocking other visitors.
- **Fix:**
  - Slice README text to `40,000` characters **before** any regex check.
  - Replace `.*` with bounded negated classes (e.g., `[^\]\n]{0,200}`, `[^)\n]{0,300}`, `[^\s\n]{0,200}`).
  - Bound code-block check length similarly.
- **Verify:** Unit test with `"![".repeat(100_000)` completes in `< 100ms`.

### 1.2 Fix SSRF Risk in `checkLiveUrl`
- **File:** `src/lib/github.ts` (`checkLiveUrl`, lines 466–476)
- **Root cause:** Only validates `/^https?:\/\//i` and uses `redirect: "follow"`. A repository `homepage` pointing to `http://127.0.0.1`, `localhost`, `169.254.169.254`, or private RFC-1918 ranges (directly or via HTTP redirect) makes the server request internal addresses.
- **Fix:**
  - Parse URL with `new URL()` and reject non-`http:`/`https:` protocols.
  - Block `localhost`, `.local`, loopback (`127.0.0.0/8`, `::1`), link-local (`169.254.0.0/16`, `fe80::/10`), and private RFC-1918/ULA IP ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`).
  - Use `redirect: "manual"` and revalidate any `Location` header target before following (max 2–3 hops).
- **Verify:** Unit test rejecting loopback, link-local, and private IP URLs while allowing normal public `https://` URLs.

### 1.3 Guard `decodeURIComponent` Against Malformed Cookies
- **Files:**
  - `src/lib/guest-quota.ts` (`parseCookieHeader`, line 48)
  - `src/lib/cookie-consent.ts` (`loadCookieConsent`, line 83)
- **Root cause:** Any cookie containing a bare or invalid `%` sequence throws `URIError`, crashing API routes with `500`.
- **Fix:** Wrap `decodeURIComponent()` in `try/catch` and safely skip malformed cookie pairs.
- **Verify:** Unit test passing `"ga_guest=%E0%A4%A"` returns clean default quota without throwing.

### 1.4 Validate API Request JSON Bodies & Field Types
- **Files:**
  - `src/app/api/analyze/route.ts`
  - `src/app/api/repo-audit/route.ts`
- **Root cause:** `await request.json()` is cast directly to TypeScript types without checking `null`, invalid JSON (`SyntaxError`), or wrong field types (e.g., `"apiKey": 1`).
- **Fix:**
  - Parse `request.json()` inside a dedicated `try/catch` returning `400` with a plain message.
  - Verify the parsed value is a plain non-null object and validate optional fields (`typeof field === "string"` / `"boolean"`), rejecting invalid shapes with `400`.
- **Verify:** Unit test helper covering `null`, invalid JSON, arrays, and wrong types.

### 1.5 Delete Unused `/api/ideas` Route
- **File:** `src/app/api/ideas/route.ts`
- **Root cause:** Confirmed zero references anywhere in `src/`. The route accepts unbounded `username` input (e.g., 100,000 chars) and sends it straight to Gemini.
- **Fix:** Delete `src/app/api/ideas/route.ts` (and remove any stale documentation reference in `docs/API.md` and `README.md`).

---

## Phase 2 — Quota, Caching & Test Script

*Tightens API quota protection and prevents stale/partial scores from getting cached.*

### 2.1 Apply Guest Limits & Ignore Anonymous `refresh: true`
- **Files:** `src/app/api/repo-audit/route.ts`, `src/app/api/analyze/route.ts`
- **Root cause:** `/api/repo-audit` has no guest limit and honors `refresh: true` even for anonymous visitors. `/api/analyze` also lets anonymous callers bypass the 5-minute server cache via `refresh: true`.
- **Fix:**
  - Ignore `refresh: true` for unauthenticated guests (allow cache bypass only for signed-in users or BYO-token users, or enforce a short per-user cooldown).
  - Apply guest access controls on `/api/repo-audit` consistent with `/api/analyze` (allowing Flagship audits within the guest allowance or requiring Sign-In / BYO token beyond it).

### 2.2 Do Not Cache Partial Rate-Limited Reports
- **File:** `src/app/api/analyze/route.ts`
- **Root cause:** Each analysis triggers 3 GitHub Search requests. Under load, search rate limits drop collaboration counts to `0`, and `analyzePublicCache.set(...)` currently caches that degraded score for 5 minutes.
- **Fix:** Skip writing to `analyzePublicCache` when `github.analysisMeta?.rateLimitedPartial === true` or `github.collaboration?.searchSucceeded === false`.

### 2.3 Add `"test"` Script to `package.json` & Security Tests
- **Files:** `package.json`, `tests/*`
- **Fix:**
  - Add `"test": "node --test tests/recruiter-score.test.mts tests/flagship-and-routes.test.mts tests/repo-score.test.mts tests/repo-audit-ai.test.mts tests/repo-export.test.mts tests/security.test.mts tests/guest-quota.test.mts"` (plus any new security test file).
  - Add tests for ReDoS bounding, SSRF rejection, malformed cookie decoding, and JSON body validation.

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

### 4.1 Migrate Routes to Page-Only Paths
- **Current:** `/u/[username]`, `/u/[username]/repos`, `/u/[username]/repos/[repo]`, `/u/[username]/brand`, `/u/[username]/roadmap`
- **Target:** `/overview`, `/repos`, `/repo-audit`, `/brand`, `/roadmap`
- **Behavior:**
  - Store the active analyzed username (and selected repo for `/repo-audit`) in browser state / `sessionStorage`.
  - If someone visits `/overview`, `/repos`, or `/repo-audit` with no active profile selected, redirect safely back to `/`.
  - Update `src/lib/routes.ts`, `Navbar.tsx`, `ProfileDashboard.tsx`, `RepositoriesTab.tsx`, `RepoAuditView.tsx`, `Footer.tsx`, and `src/app/sitemap/page.tsx`.

### 4.2 Verify Live Tab Navigation
- Confirm clicking **Repositories** from `/overview` switches smoothly on `https://gitveda.vercel.app/` after Phase 4.

---

## Phase 5 — External Services & Deferred Features *(Optional / When Needed)*

### 5.1 Cloudflare Turnstile Client Widget
- **Current state:** Server verification exists (`src/lib/turnstile.ts`) and `/api/auth/session` returns `turnstileSiteKey`, but no frontend widget is rendered.
- **Warning:** Do **not** set `TURNSTILE_SECRET_KEY` in Vercel until the widget is added to `/` and `ProfileDashboard.tsx` (otherwise every guest search returns `403`).

### 5.2 Distributed Rate Limiting, Guest IP Counter & Cache (Upstash Redis)
- **Root cause:** In-memory rate limits (`src/lib/security.ts`), public caches (`src/lib/server-cache.ts`), and cookie-only guest counts (`src/lib/guest-quota.ts`) are weak across serverless cold starts and can be bypassed by omitting cookies.
- **Fix:** Back all three with **Upstash Redis** (or Cloudflare KV) when traffic scales.
- **Note:** Vercel automatically overwrites `x-forwarded-for`, so IP header spoofing applies mainly outside Vercel.

### 5.3 Deferred Dashboard Tabs
- `src/components/BrandStudioTab.tsx` and `src/components/RoadmapTab.tsx` remain `DEV` placeholders for future milestones.

---

## Deployment Configuration Reminders
- Ensure **`AUTH_SECRET`** is set in Vercel (prevents signed cookies from resetting across cold starts).
- Keep **`GITHUB_TOKEN`** fine-grained, public-only, read-only (zero private repo permissions).
- Keep **`TURNSTILE_SECRET_KEY`** unset until Phase 5.1 is completed.
