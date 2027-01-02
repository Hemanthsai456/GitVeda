# Architecture Overview

GitVeda is built on **Next.js 15 (App Router)** with a clear separation between public GitHub data collection, domain-fair flagship ranking, deterministic scoring, and optional LLM-powered narrative summaries.

---

## High-Level Data Flow

```text
User Input (username / github.com URL)
        │
        ▼
  parseGithubUrl() / validateRouteUsername()   [src/lib/github-url.ts, src/lib/routes.ts]
        │
        ▼
  Page-Only Canonical Routes: /overview, /repos, /repo-audit, /brand, /roadmap
  (Active profile stored in src/lib/active-profile.ts; legacy /m/... redirects cleanly)
        │
        ▼
  POST /api/analyze                            [src/app/api/analyze/route.ts]
        ├──► security / Turnstile / guest quota (Upstash Redis + in-memory fallback)
        ├──► fetchGitHubData()                 -> REST API + optional GraphQL (365d window)
        │                                      -> raw.githubusercontent.com (O(n) README scan)
        │                                      -> buildFlagshipShortlist() (top 12 projects)
        │                                      -> Deterministic Top 6 + optional Gemini enrichment
        │                                      -> Git Trees + Actions + Releases + Commits (top 6)
        ├──► computeRecruiterScore()           -> 1000-pt 4-pillar RSI [src/lib/git-score.ts]
        └──► runGeminiAnalysis() (optional)    -> Bounded Gemini 3.5 Flash Lite brief [src/lib/gemini.ts]
        │
        ▼
  FullReport JSON -> ProfileDashboard [src/components/ProfileDashboard.tsx]
```

---

## Routing & Security

- **Canonical page-only routes** (no GitHub usernames/repo names in the URL bar):
  - `/` - Landing page & profile search (`src/app/page.tsx`).
  - `/overview`, `/repos`, `/repo-audit`, `/brand`, `/roadmap` - Backed by `src/lib/active-profile.ts` (memory + `sessionStorage`).
  - `/privacy`, `/terms`, `/cookies`, `/disclaimer`, `/sitemap`, `/sitemap.xml`, `/robots.txt` - Legal, discovery, and crawl routes.
  - Legacy `/m/[username]...` and `/dashboard?user=...` hand off cleanly and strip usernames from the URL.
  - Tab switching uses `window.history.replaceState` for instant transitions without full-page remounts.
- **Security & abuse hardening**:
  - `src/lib/redis.ts` (`@upstash/redis`): optional distributed rate limiting, L1+L2 public caching (`15-min` Redis TTL), and IP-backed guest quota with clean in-memory fallback.
  - `src/lib/turnstile.ts` + `src/lib/turnstile-client.ts` + `src/components/TurnstileWidget.tsx`: explicit `interaction-only` Cloudflare Turnstile verification (`TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`).
  - `src/lib/readme-safe.ts`, `src/lib/url-safety.ts`, `src/lib/request-validation.ts`, `src/lib/cache-policy.ts`.
  - HTTP Security Headers in `next.config.ts`: `poweredByHeader: false`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security`.

---

## Key Modules

### 1. Data Ingestion & Privacy Guards (`src/lib/github.ts`)
- **Two-mode token handling**: Uses server `GITHUB_TOKEN` (or unauthenticated REST) for public scans, or a user-supplied PAT with `cache: "no-store"` and `GET /user` identity verification (strictly filtering `private === true` on cross-user analysis).
- **Non-project filtering (`isNonProjectRepo`)**: Excludes profile READMEs, `*.github.io`, `.github`, portfolios (`profile.blog === repo.homepage`), dotfiles, awesome lists, notes, DSA/practice repos, and tiny/language-less stubs.
- **Shortlist & inspection**: Builds a top-12 shortlist (`buildFlagshipShortlist`) using care/packaging, recency, and a soft `+12` pinned-repo boost, then inspects the selected top 6 via Git Trees, Actions Runs, Releases, commit timing, SHA-pinned Actions, and full `README.md` depth.

### 2. Domain-Fair Flagship Ranker (`src/lib/flagship-ranker.ts`)
- Evaluates projects across **11 domains** (`Data Analytics / BI`, `ML / AI`, `Data Engineering / ETL`, `Full-Stack App`, `API / Backend`, `Frontend / UI`, `CLI / DevTool`, `Library / SDK`, `Systems / Infra`, `Mobile App`, `Automation / Other`).
- **Deterministic Top 6** always drives the 1000-pt RSI to protect score stability.
- When Gemini is available, `gemini-3.5-flash-lite` enriches metadata across the shortlist and may surface up to 2 secondary **`Gemini Pick`** repos outside the Top 6 without altering the primary 6.

### 3. Deterministic Scoring (`src/lib/git-score.ts`)
- Computes `RecruiterScoreResult` (`0-1000` across 4 independent pillars), `INSUFFICIENT_PUBLIC_DATA` gate, Confidence badge, informational context flags, and `pickBestFlagshipRepo()` fallback. See [SCORING.md](SCORING.md).

### 4. Bounded AI Brief (`src/lib/gemini.ts`)
- Calls `gemini-3.5-flash-lite` with automatic retry backoff on `429`/`5xx`, zero LLM-invented numeric scores, and evidence-before-summary guardrails.
- Raw Gemini error payloads are logged server-side only; the UI displays a clean fallback paragraph.

### 5. UI Components (`src/components/*`)
- **`Navbar.tsx`**: Fixed top navbar with centered section tabs, `ThemeToggle.tsx`, and `SettingsModal.tsx`.
- **`ProfileDashboard.tsx`**: Full-width account search bar, Settings BYO-key banner, identity card, and tab host.
- **`ScoreRing.tsx`**: `0-1000` ring, click-triggered `Info` (`i`) Score Band Guide popover (with research disclaimer & click-outside/`Escape` close), and 4 interactive pillar cards with proof links.
- **`OverviewTab.tsx`**: AI-modeled recruiter brief (with explicit disclaimer) or deterministic fallback cards + top Flagship Repository card.
- **`RepositoriesTab.tsx`**: Hygiene summary strip, borderless Flagship Hygiene Summary list (clickable missing-repo links), active contributing forks, `Flagship` / `Near Flagship` / `Gemini Pick` badges, domain/scale/hygiene pills, `Hide Archived` filter, `Sort: Health Score`, Markdown/CSV exports (`src/lib/repo-export.ts`), user-token `Deep Scan All Repos`, and `Refresh` button.
- **`RepoAuditView.tsx`**: Full-screen `/m/[username]/repos/[repo]` audit page with independent `0-100` Repo Health Score (`src/lib/repo-score.ts`), optional Gemini critique & bounded `±5` context (`src/lib/repo-audit-ai.ts`), hygiene checklist, README depth, and architecture layers.
- **`Footer.tsx`**: Project summary, signal weights snapshot, creator links, and feedback CTA.
