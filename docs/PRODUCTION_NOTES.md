# Production Notes & Execution Plan

> **Live Website:** [https://gitveda.vercel.app](https://gitveda.vercel.app/)  
> **Repository:** [https://github.com/Hemanthsai456/GitVeda](https://github.com/Hemanthsai456/GitVeda)  
> **Last Updated:** 2027-01-01

This document tracks the remaining **incomplete** work for **GitVeda**. All earlier completed phases (security hardening, quota/caching, UX reliability, page-only routing, modal/navigation smoothness, Turnstile widget, and Upstash Redis) have been removed for clarity — see `git log` for full history.

---

## Phase 1 — SEO, GEO, AEO, Discovery Files & Analytics

*Make GitVeda fully crawl-friendly, indexable, citable by search engines & AI answer engines, and instrumented with free analytics.*

### 1.1 Discovery & Standard Well-Known Files
- [ ] **`robots.txt`** (`src/app/robots.ts`) — explicitly allow major search & AI crawlers (`Googlebot`, `Bingbot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, etc.) while keeping `/api/*` and dashboard session routes disallowed.
- [ ] **`sitemap.xml`** (`src/app/sitemap.ts`) & **HTML `/sitemap`** (`src/app/sitemap/page.tsx`) — sync all public routes and `lastModified` dates with current page-only routing.
- [ ] **`public/humans.txt`** — creator credit, stack, and standards.
- [x] **`SECURITY.md`** — repository root security policy (supported versions, both private reporting contacts, response timeline, scope, architecture highlights).
- [ ] **`public/.well-known/security.txt`** (RFC 9116) — list **both** vulnerability reporting contacts:
  - Contact email (`NEXT_PUBLIC_CONTACT_EMAIL` / configured contact email)
  - GitHub Security Advisories: `https://github.com/Hemanthsai456/GitVeda/security/advisories/new`
  - Plus `Expires`, `Preferred-Languages`, and `Policy`.
- [ ] **`public/llms.txt`** *(and optional `llms-full.txt`)* — concise machine-readable overview of GitVeda, scoring methodology, key routes, and usage rules for AI agents.
- [ ] **`public/ai.txt`** — clear AI crawler, citation, and attribution rules.
- [ ] **Favicon, App Icons & Web Manifest** (`src/app/icon.tsx`, `src/app/apple-icon.tsx`, `src/app/manifest.ts`) — crisp brand icons across tabs, mobile home screens, and bookmarks (also eliminates the `/favicon.ico` 404).
- [ ] **Open Graph & Twitter Preview Images** (`src/app/opengraph-image.tsx` + `src/app/twitter-image.tsx`, `1200x630`) — rich link preview cards on LinkedIn, X, Discord, WhatsApp, and Slack.

### 1.2 SEO, GEO & AEO Optimization
- [ ] **Per-page metadata & canonical URLs:** Unique `title`, `description`, `alternates.canonical`, `openGraph`, and `twitter` metadata on every public page (`/`, `/privacy`, `/terms`, `/cookies`, `/disclaimer`, `/sitemap`).
- [ ] **Structured Data (JSON-LD):** Add `WebSite`, `WebApplication` / `SoftwareApplication`, `BreadcrumbList`, and concise `FAQPage` schema on `/` for rich search snippets and AEO/GEO citations.
- [ ] **Semantic HTML & Crawlability:** Verify clear heading hierarchy (`h1` -> `h2` -> `h3`), descriptive link text, `alt` attributes, and concise answer-ready copy.

### 1.3 Free Analytics Stack (Each Covers a Distinct Need)
- [ ] **Vercel Web Analytics (`@vercel/analytics`)** — cookieless page views, unique visitors, referrers, countries, devices, and Core Web Vitals (zero cookie banner dependency).
- [ ] **Google Analytics 4 / GA4 (`gtag.js`)** — deeper funnels, retention, events (profile analyzed, repo audited, PDF exported), search/campaign attribution. Wire via `NEXT_PUBLIC_GA_ID` and **gate strictly on Cookie Consent** (`consent.performance` / analytics toggle in `CookieConsent.tsx`).
- [ ] **Upstash Redis Aggregate Counters *(optional, free)*** — tracks *most frequently analyzed* & *recently analyzed* GitHub profiles across all users with zero personal visitor data (something neither Vercel Analytics nor GA4 tracks as clean structured counts inside the app).
- [ ] **Sync `/cookies` & `/privacy`:** Update Cookie Policy inventory and Privacy Policy processors to accurately list Vercel Analytics, GA4, and (if enabled) aggregate Redis counters.

### 1.4 External Setup Checklist (Manual Steps)
- [ ] **Google Search Console (free):** Verify `https://gitveda.vercel.app/` and submit `https://gitveda.vercel.app/sitemap.xml`.
- [ ] **Bing Webmaster Tools (free):** Import from Google Search Console in 1 click (also feeds ChatGPT/Copilot search) and confirm `sitemap.xml`.
- [ ] **Vercel Dashboard:** Enable **Analytics** for the GitVeda project.
- [ ] **Google Analytics 4:** Create a property at [analytics.google.com](https://analytics.google.com/) and add `NEXT_PUBLIC_GA_ID` (`G-XXXXXXXXXX`) in Vercel Environment Variables.

---

## Phase 2 — Custom Loading & Analysis Animations

*Replace generic spinning `Loader2` buffering icons with purposeful, domain-relevant animations that communicate real progress (respecting `prefers-reduced-motion`).*

### Places to Implement
1. **Profile Analysis Loading (`src/components/ProfileDashboard.tsx`)**
   - *Current:* Simple `Loader2` spinner + `"Analyzing @username"`.
   - *Target:* Step-by-step live scanning pipeline / radar pulse cycling through real stages (*Fetching profile & repos* -> *Inspecting tests, CI & README depth* -> *Checking PRs, reviews & forks* -> *Computing 1000-pt Signal Index* -> *Generating summary*), paired with shimmer skeleton placeholders for the Identity card, ScoreRing, and 4 pillar cards.
2. **Home / Search Submission Transition (`src/app/page.tsx` & `src/components/Navbar.tsx`)**
   - *Current:* Plain button spinner or instant click with no visual momentum.
   - *Target:* Crisp inline progress bar / glowing search border pulse and animated button label (*"Scanning..."*) as navigation starts.
3. **Single-Repository Full Audit (`src/components/RepoAuditView.tsx`)**
   - *Current:* Simple `Loader2` spinner + `"Auditing username/repo"`.
   - *Target:* Animated file-tree / checklist scan effect (*README* -> *Tests & CI* -> *Standards & Reproducibility* -> *Architecture* -> *Health Score*) with skeleton cards matching the audit layout.
4. **All-Repo Deep Scan (`src/components/RepositoriesTab.tsx`)**
   - *Current:* Small spinner inside the **`Deep Scan All Repos`** button.
   - *Target:* Smooth sweep shimmer across non-flagship repository cards and a live animated pulse badge while batch scanning runs.
5. **Refresh Analysis (`src/components/RepositoriesTab.tsx` & `src/components/ProfileDashboard.tsx`)**
   - *Current:* Spinning `RefreshCw` icon.
   - *Target:* Subtle top indeterminate progress bar while keeping the current report visible until fresh data arrives.
6. **GitHub OAuth Redirect / Active Route Hydration (`src/components/ActiveProfilePage.tsx`)**
   - *Current:* Blank dashboard area below `<Navbar />` during the brief frame before redirect/hydration.
   - *Target:* Minimal brand mark pulse (`GitVeda` icon breathing subtly) while redirecting or waiting on auth callback.

---

## Phase 3 — Verified Deep Audit Backlog *(Security, Scoring Integrity, Docs & Positioning)*

*All 33 external audit findings verified against the current source code, plus 4 additional issues found during verification. Nothing omitted.*

### 3.1 API Access, Abuse Protection & Runtime Hardening
- [ ] **Finding 1 — CORS is not API access control *(Confirmed)*:** `src/lib/security.ts` `isAllowedOrigin()` accepts requests with no `Origin` header (`if (!origin) return true;`). Direct scripts/CLI callers bypass origin checks; only server-side quotas and verification provide real protection.
- [ ] **Finding 2 — Turnstile is optional when unset *(Confirmed)*:** `src/lib/turnstile.ts` returns `{ ok: true, skipped: true }` if `TURNSTILE_SECRET_KEY` is missing. Acceptable in local dev, dangerous as a silent default in production. Require explicit production config or a documented degraded mode.
- [ ] **Finding 3 — BYO GitHub token bypasses guest quota & Turnstile *(Confirmed — Decision Needed)*:** Both `/api/analyze` and `/api/repo-audit` skip Turnstile and the 3-search guest cap when `githubToken` is provided (still hits IP rate limit). Decide whether BYO-token users should stay unlimited or also require a website session.
- [ ] **Finding 4 — Redis failure fails open to weaker per-instance limits *(Confirmed Trade-off)*:** `evaluateGuestIpQuota()` returns `allowed: true` when Redis is absent/errors (cookie quota remains active, clearable by client). `checkRateLimitAsync()` falls back to non-shared in-memory buckets across serverless instances. Define an explicit degraded-security policy.
- [ ] **Finding 12 — Redis rate limiter is fixed-window, not sliding-window *(Confirmed)*:** `src/lib/security.ts` uses `Math.floor(now / windowMs)` buckets, allowing up to `2x` bursts across window boundaries (e.g., 15 before + 15 after = 30). In-memory limiter uses sliding window. Align algorithm (sorted-set sliding window or sliding counter) and fix inaccurate comments.
- [ ] **Finding 13 — Guest IP quota updates are not atomic *(Confirmed)*:** `evaluateGuestIpQuota()` executes separate `SISMEMBER`, `SCARD`, `SADD`, and `PEXPIRE` calls. Concurrent requests at `2/3` used can race and exceed the cap. Replace with an atomic Redis Lua script.
- [ ] **Finding 14 — IP extraction trusts forwarding headers *(Potential / Deployment-Dependent)*:** `getClientIp()` reads the first entry of `x-forwarded-for`. Safe on Vercel (which overwrites the header), risky if hosted behind a proxy that does not sanitize client-supplied headers. Document/verify proxy trust assumptions.
- [ ] **Finding 19 — Turnstile site/secret keys can fall out of sync *(Deployment-Dependent)*:** `TURNSTILE_SITE_KEY` (via `/api/auth/session`) and `TURNSTILE_SECRET_KEY` (in `src/lib/turnstile.ts`) are checked independently: site-without-secret skips verification; secret-without-site breaks every guest request. Validate both as a required pair in production.
- [ ] **Finding 20 — Missing `AUTH_SECRET` falls back to ephemeral random secret *(Confirmed)*:** `getSigningSecret()` in `src/lib/guest-quota.ts` generates a random per-instance secret with only a console warning when `AUTH_SECRET` is unset, breaking OAuth sessions and signed guest cookies across instances/cold starts. Require `AUTH_SECRET` in production.
- [ ] **Finding 23 — Client API endpoints are inherently public *(Architectural Note)*:** Calling `/api/analyze` and `/api/repo-audit` from browser JS is normal; do not waste effort trying to obscure URLs or obfuscate JS. Keep the real security boundary on the server.
- [ ] **Finding 24 — GitHub OAuth scope is minimal (`read:user`), secret stability required *(Confirmed Good + Requirement)*:** OAuth exchanges the code, reads basic identity, and discards the access token. Keep that design; enforce stable `AUTH_SECRET` in production.
- [ ] **Finding 28 — SSRF DNS-rebinding TOCTOU gap *(Potential Security Issue)*:** `src/lib/url-safety.ts` resolves and checks DNS records, then calls `fetch()` with the hostname again without pinning the connection to the validated IP. Evaluate pinning the resolved IP on the outbound socket or using a dedicated safe fetch agent.
- [ ] **Finding 31 — Guest quota counts unique usernames, not audit requests *(Confirmed Quota-Scope Weakness)*:** After 1 profile search, a guest's signed `ga_guest` cookie and Redis IP set allow repeated `/api/repo-audit` calls for any repo on that account (bounded only by the general 30/10m rate limit). Decide whether to add a per-guest repo-audit cap.
- [ ] **Finding 32 — Asymmetric access paths across guest, OAuth, and BYO-token *(Confirmed Policy Note)*:** Guest = Turnstile + quota + rate limit; OAuth = user+IP rate limit; BYO GitHub token = IP rate limit only. A GitHub token proves GitHub account access, not website usage. Align with final access policy (see Finding 3).
- [ ] **Finding 33 — Bot protection cannot guarantee human-only access *(Reality Constraint)*:** Automated real browsers can still obtain valid Turnstile tokens. Target realistic defense-in-depth (server-side quotas, bounded resources, multi-signal anomaly detection, hard Turnstile/Redis enforcement) rather than perfection.

### 3.2 Scoring Logic Bugs & Scope Mismatches
- [ ] **Finding 5 — Engineering Craft evaluates selected flagships, not all personal repos *(Confirmed Scope Mismatch)*:** `src/lib/git-score.ts` runs `computeCraftPillar(flagshipInspections)`. Decide whether Craft should inspect a broader set or explicitly label its scope as selected flagship repositories.
- [ ] **Finding 6 — `issuesResolved` actually counts closed issues authored by the user *(Confirmed Logic Bug)*:** `src/lib/github.ts:552` queries `author:${username} is:issue is:closed`. This does not prove the user resolved them (someone else may have closed them). Fix query/semantics or rename the signal and update UI + docs.
- [ ] **Finding 7 — Collaboration pillar description vs. `reviewed-by:` signal *(Confirmed Alignment Issue)*:** Pillar copy asks *"Have other engineers reviewed and accepted their work?"*, while `src/lib/github.ts:551` queries `reviewed-by:${username} -author:${username} is:pr` (reviews *given* by the user). Reframe pillar wording around contribution & collaboration and keep signals named accurately.
- [ ] **Finding 8 — `ciPassing` marks CI as passing even when latest runs failed *(Confirmed Logic Bug)*:** `src/lib/github.ts:427` uses `ciRuns.some((r) => r.conclusion === "success")` across the 5 most recent runs. Switch to a clear policy (e.g., latest completed run per workflow, or pass-rate over the window).
- [ ] **Finding 9 — `tsconfig.json` falsely counts as a linter/formatter *(Confirmed Bug)*:** `src/lib/github.ts:268` includes `tsconfig\.json` inside the linter/formatter detection regex. Remove it from that check (track TypeScript config separately if desired).
- [ ] **Finding 10 — Architecture detector conflates CI/Docker with deployment layer *(Confirmed)*:** `src/lib/github.ts:304` pushes `"deploy"` when Docker, CI, or config files exist. Separate application layers, data layers, deployment/infra evidence, and CI/automation evidence.
- [ ] **Finding 11 — Test-file/script detection measures presence, not quality *(Labeling Issue)*:** Path heuristics and `package.json` test scripts cannot prove tests are meaningful, valid, or passing. Relabel as *"test infrastructure detected"*.
- [ ] **Finding 15 — Network/5xx failures can silently produce incomplete scores *(Confirmed)*:** `fetchJsonSafe()` converts network failures to `{ ok: false, status: 0 }`, while several paths only set `rateLimitedPartial` on `403`/`429`. Track explicit evidence states (`inspected`, `confirmed_absent`, `unavailable_permissions`, `unavailable_rate_limit`, `unavailable_network`) instead of collapsing failures to `false`/`0`/`[]`.
- [ ] **Finding 16 — Depth pillar denominator ignores failed tree inspections *(Confirmed Inconsistency)*:** Craft divides by successfully tree-inspected repos; Depth divides architecture/README scores by total flagship inspections even when tree inspection failed. Align missing-data handling across both pillars.
- [ ] **Finding 17 — "Deep scan all repos" is capped at 30 non-flagship repos *(Confirmed)*:** `src/lib/github.ts:915` slices `.slice(0, 30)` and still sets `deepScanComplete = true` (line 949). Return explicit coverage metadata (`eligibleCount`, `inspectedCount`, `omittedCount`, `coveredAll`).
- [ ] **Finding 18 — Flagship selection favors presentation/popularity signals *(Design Note)*:** Candidate ranking uses README, description, topics, homepage, license, recency, pinned, forks, language, size, lifespan, and stars. Clearly distinguish "showcase-ready" selection from "technically strongest".
- [ ] **Finding 25 — Popularity indirectly affects final scores *(Confirmed Methodology Note)*:** Stars/forks/size are excluded from direct RSI points, but they help choose the Top 6 flagships fed into Craft & Depth. Benchmark how much selection sensitivity affects final scores.
- [ ] **Finding 26 — Navigation & Cadence includes 15 pts of community/popularity signals *(Methodology Note)*:** Forks (`10 pts`) and followers (`5 pts`) sit inside Pillar 4. Either justify explicitly or reconsider grouping without adding a 5th pillar.
- [ ] **Finding 27 — Depth includes portfolio-wide `size > 200` KB metric *(Confirmed)*:** `src/lib/git-score.ts:384` counts `activeRepos.filter((r) => r.size > 200)` (not just flagships), and repo size is easily inflated by assets/binaries/datasets. Revisit scope and signal choice.
- [ ] **Finding 29 — `deepScanAllRepos` / `deepScanComplete` overstates coverage *(Confirmed)*:** Replace the boolean with a structured coverage object matching Finding 17.

### 3.3 Product Positioning & Documentation Sync
- [ ] **Product wording consistency (Section 6):** `src/lib/gemini.ts` prompts as a "technical recruiter" (`recruiterFirstImpression`, `recruiterImpression`) and `/` says "recruiter audit". Explicitly distinguish *portfolio presentation to recruiters* from *predicting hiring outcomes* across landing page, score copy, AI prompts, and docs.
- [ ] **Finding 21 — `docs/SCORING.md` describes an outdated Gemini ranking flow *(Confirmed Doc Mismatch)*:** Docs claim Gemini semantic ranking runs first with deterministic fallback. Code actually runs deterministic Top 6 first, then Gemini enriches metadata and may add up to 2 secondary `Gemini Pick` repos without altering the Top 6. Update `docs/SCORING.md`.
- [ ] **Finding 22 — `docs/SCORING.md` repeats the old issue-solving claim *(Confirmed Doc Mismatch)*:** Update once Finding 6 is resolved.
- [ ] **Finding 30 — General `README.md` / `docs/SCORING.md` drift *(Confirmed)*:** Sync docs for Gemini ranking, issue-solving evidence, deep-scan coverage, `ciPassing` semantics, and scoring scope.

### 3.4 Additional Verified Issues Found During Cross-Check
- [ ] **Extra A — Stale route in `docs/SCORING.md` line 57 *(Confirmed Doc Bug)*:** Still references `/m/{username}/repos/{repo}` instead of the Phase 4 page-only route `/repo-audit`.
- [ ] **Extra B — Missing `EXTERNAL_WORKFLOW_LIKELY` in `docs/SCORING.md` *(Confirmed Doc Gap)*:** The `info` flag added in `src/lib/git-score.ts` is not listed under *Safeguards & Integrity Context*.
- [ ] **Extra C — `/api/repo-audit` blocks cold guest requests when Turnstile is active *(Confirmed Trade-off)*:** If a guest hasn't already analyzed that username via `/api/analyze` (so it isn't in `ga_guest`), `src/app/api/repo-audit/route.ts` calls `verifyTurnstileToken(undefined, ...)` and returns `403`. Expected for bot protection, worth documenting clearly in `docs/API.md`.
- [ ] **Extra D — Redis cache outage increases GitHub API load *(Confirmed Operational Note)*:** When L2 Redis reads/writes fail in `src/lib/server-cache.ts`, cold serverless instances miss cache and hit GitHub API directly more often (compounding rate limits alongside Finding 4 and Finding 15).

---

## Deferred Features *(Future Milestones)*
- `src/components/BrandStudioTab.tsx` and `src/components/RoadmapTab.tsx` remain `DEV` placeholders.

---

## Production Deployment Reminders
- **`AUTH_SECRET`** — set in Vercel so signed cookies persist across cold starts.
- **`GITHUB_TOKEN`** — fine-grained, public-only, read-only (zero private repo access).
- **`TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY`** — use your **real** Cloudflare Turnstile keys in Vercel (not the `1x0000...` local test keys).
- **`UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`** — set in Vercel (`us-east-1` matching `iad1`).
- **`NEXT_PUBLIC_GA_ID`** — add in Vercel once GA4 is wired in Phase 1.3.
