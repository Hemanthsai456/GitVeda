# Architecture Overview

GitHub Analyzer is built on **Next.js 15 (App Router)** with a clear separation between public GitHub data collection, domain-fair flagship ranking, deterministic scoring, and optional LLM-powered narrative summaries.

---

## High-Level Data Flow

```text
User Input (username / github.com URL)
        │
        ▼
  parseGithubUrl() / validateRouteUsername()   [src/lib/github.ts, src/lib/routes.ts]
        │
        ▼
  Clean Route: /u/{username} or /u/{username}/{tab}
  (Legacy /dashboard?user=... redirects safely via src/app/dashboard/page.tsx)
        │
        ▼
  POST /api/analyze                            [src/app/api/analyze/route.ts]
        ├──► fetchGitHubData()                 -> REST API + optional GraphQL (365d window)
        │                                      -> raw.githubusercontent.com (READMEs, workflows)
        │                                      -> buildFlagshipShortlist() (top 12 projects)
        │                                      -> rankFlagshipsWithGemini() / deterministic fallback
        │                                      -> Git Trees + Actions + Releases + Commits (top 6)
        ├──► computeRecruiterScore()           -> 1000-pt 4-pillar RSI [src/lib/git-score.ts]
        └──► runGeminiAnalysis() (optional)    -> Bounded Gemini 3.5 Flash Lite brief [src/lib/gemini.ts]
        │
        ▼
  FullReport JSON -> ProfileDashboard [src/components/ProfileDashboard.tsx]
```

---

## Routing & Security

- **Canonical routes**:
  - `/` - Landing page & profile search (`src/app/page.tsx`).
  - `/u/[username]` - Profile overview (`src/app/u/[username]/page.tsx`).
  - `/u/[username]/[tab]` - Validated section tabs: `repos`, `brand`, `roadmap` (`overview` redirects to `/u/[username]`).
  - `/dashboard` - Server redirect for legacy query-string links (`?user=...&tab=...`).
  - Invalid usernames (traversal `..`, `/`, `?`, `#`, `\`, reserved GitHub paths) or unknown tabs return `notFound()` (`src/app/not-found.tsx`).
- **HTTP Security Headers (`next.config.ts`)**: `poweredByHeader: false`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security`.

---

## Key Modules

### 1. Data Ingestion & Privacy Guards (`src/lib/github.ts`)
- **Two-mode token handling**: Uses server `GITHUB_TOKEN` (or unauthenticated REST) for public scans, or a user-supplied PAT with `cache: "no-store"` and `GET /user` identity verification (strictly filtering `private === true` on cross-user analysis).
- **Non-project filtering (`isNonProjectRepo`)**: Excludes profile READMEs, `*.github.io`, `.github`, portfolios (`profile.blog === repo.homepage`), dotfiles, awesome lists, notes, DSA/practice repos, and tiny/language-less stubs.
- **Shortlist & inspection**: Builds a top-12 shortlist (`buildFlagshipShortlist`) using care/packaging, recency, and a soft `+12` pinned-repo boost, then inspects the selected top 6 via Git Trees, Actions Runs, Releases, commit timing, SHA-pinned Actions, and full `README.md` depth.

### 2. Domain-Fair Flagship Ranker (`src/lib/flagship-ranker.ts`)
- Evaluates projects across **11 domains** (`Data Analytics / BI`, `ML / AI`, `Data Engineering / ETL`, `Full-Stack App`, `API / Backend`, `Frontend / UI`, `CLI / DevTool`, `Library / SDK`, `Systems / Infra`, `Mobile App`, `Automation / Other`).
- **Iteration 1**: Calls `gemini-3.5-flash-lite` with badge-stripped evidence packets and validates returned names strictly against the shortlist.
- **Iteration 2**: Automatic deterministic fallback producing the exact same `FlagshipMeta` shape + `secondaryFlagships` (`Near Flagship`).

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
- **`RepoAuditView.tsx`**: Full-screen `/u/[username]/repos/[repo]` audit page with independent `0-100` Repo Health Score (`src/lib/repo-score.ts`), optional Gemini critique & bounded `±5` context (`src/lib/repo-audit-ai.ts`), hygiene checklist, README depth, and architecture layers.
- **`Footer.tsx`**: Project summary, signal weights snapshot, creator links, and feedback CTA.
