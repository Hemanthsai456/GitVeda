# GitVeda - GitHub Profile Intelligence & Recruiter Audit

**Live Website:** [https://gitveda.vercel.app](https://gitveda.vercel.app/)

GitVeda is a Next.js 15 web application that analyzes any public GitHub profile to produce a **1000-point deterministic Recruiter-Signal Index**, domain-fair **Flagship & Near-Flagship repository ranking**, an **evidence-linked craft & collaboration audit**, and an **optional AI-modeled recruiter summary** (via Google Gemini 3.5 Flash Lite).

---

## Features

- **1000-Point Deterministic Recruiter-Signal Index**: Evaluates 4 independent, evidence-linked pillars (`Engineering Craft & Hygiene`, `Third-Party Validation & Collaboration`, `Flagship System Depth & Ownership`, `Recruiter Navigation & Cadence`) with zero LLM dependency, clickable proof links, a **Confidence** badge (`High`/`Medium`/`Low`), a click-triggered **Score Band Guide** with research disclaimer, and an `INSUFFICIENT_PUBLIC_DATA` state for sparse/private-work profiles.
- **Domain-Fair Flagship Ranking (`src/lib/flagship-ranker.ts`)**: Filters out non-project repos (profile READMEs, portfolios, `*.github.io`, dotfiles, awesome lists, DSA/notes, sandboxes), shortlists the top 12 real projects (recency + care + soft pinned boost), and evaluates across **11 domains** (`Data Analytics / BI`, `ML / AI`, `Data Engineering / ETL`, `Full-Stack App`, `API / Backend`, `Frontend / UI`, `CLI / DevTool`, `Library / SDK`, `Systems / Infra`, `Mobile App`, `Automation / Other`) - using Gemini when available and a full deterministic fallback when unavailable. Surfaces close runners-up as **Near Flagship** repos.
- **Page-Only Canonical Routing**: Clean URLs (`/overview`, `/repos`, `/repo-audit`, `/brand`, `/roadmap`) that keep GitHub usernames and repo names out of the URL bar, with instant `history.replaceState` tab switching and seamless legacy `/m/...` handoff.
- **Independent Repo Health Score & Full-Screen Audit**: Dedicated `/repo-audit` page scoring any repository `0-100` across documentation, tests/CI, reproducibility, standards, and maintenance (with domain-fair Data/ML vs Software weights) plus an optional Gemini-enhanced critique with bounded `±5` qualitative context and deterministic fallback.
- **Optional Upstash Redis & Cloudflare Turnstile**: Distributed rate limiting, L1+L2 public caching (15-min Redis TTL), IP-backed guest quota (`@upstash/redis` with automatic in-memory fallback), and an `interaction-only` Turnstile widget for anonymous guests (`TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`).
- **User-Token Deep Scan All Repos**: Adding your own read-only GitHub PAT in **Settings** unlocks an explicit **Deep Scan All Repos** button (inspects up to 30 non-flagship repos in batches of 5) without consuming server API quota.
- **Two-Tier In-Session Caching**: Primary in-memory `Map` + `sessionStorage` backup keeps navigation between Overview, Repositories, and Repo Audit pages instant (15-minute TTL).
- **Two-Mode GitHub Token Handling & Privacy Guards**: Public scans work with optional server `GITHUB_TOKEN` or unauthenticated REST. Users can also add their own read-only GitHub PAT (`sessionStorage`, `cache: "no-store"`) and optional Gemini API key (`localStorage`) in **Settings** for higher rate limits, full GraphQL contribution history, and extra privacy (cross-user private repos are strictly stripped).
- **Light / Dark / System Default Theme**: Smooth theme switcher persisted in `localStorage` with an anti-flash init script.
- **Optional AI Recruiter Brief (`gemini-3.5-flash-lite`)**: Generates evidence-first qualitative summaries with retry-with-backoff on transient `503`/`429` spikes. Never invents numeric scores, and hides raw API errors behind a clean fallback message.

---

## Tech Stack

- **Framework**: Next.js 15 (`App Router`, React 19, TypeScript 5.8)
- **Styling**: Tailwind CSS v4, `lucide-react`
- **AI (optional)**: Google Gemini API (`gemini-3.5-flash-lite`, supports `AQ...` and `AIza...` keys)
- **Data**: GitHub REST API v3, GitHub GraphQL API v4, & `raw.githubusercontent.com`
- **Linting & Tests**: ESLint 9 flat config (`eslint.config.mjs`), Node.js built-in test runner (`node --test`)

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and add your keys:

```bash
cp .env.example .env
```

- `GITHUB_TOKEN` *(recommended)* - Public-only, read-only GitHub Personal Access Token to increase rate limits from **60 req/hr** to **5,000 req/hr** and unlock GraphQL `contributionsCollection` & `pinnedItems`.
- `GEMINI_API_KEY` *(optional)* - Google AI Studio / Gemini API key (`AQ...` or `AIza...`) for optional AI-modeled summaries.

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and enter any GitHub username or profile URL (e.g., `octocat` -> `/m/octocat`).

### 4. Verify (Typecheck, Tests, Lint, Build)

```bash
npx tsc --noEmit
npm test
npm run lint
npm run build
```

---

## Documentation

- [Scoring Rationale & Known Trade-Offs](docs/SCORING_RATIONALE.md) - Why 4 pillars (`350/300/250/100`), research mapping, public-only limits, and controversial/debated choices.
- [Scoring System (Recruiter-Signal Index)](docs/SCORING.md) - Exact 1000-point 4-pillar deterministic rubric & flagship ranking rules.
- [Architecture Overview](docs/ARCHITECTURE.md) - App Router structure, page-only routing, security, data flow, and components.
- [API Reference](docs/API.md) - Request/response contracts for `/api/analyze`, `/api/repo-audit`, and `/api/auth/session`.
- [Research & References](docs/REFERENCES.md) - Empirical papers, standards, and compliance sources behind the design.
- [Security Policy](SECURITY.md) - Vulnerability reporting channels, scope, and security architecture highlights.
- [Changelog](CHANGELOG.md) - Semantic version history (`v1.2.0`).
- [Production Notes & Backlog](docs/PRODUCTION_NOTES.md) - Remaining roadmap, SEO/GEO/AEO, animations, and verified deep-audit backlog.

---

## Project Structure

```text
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analyze/route.ts       # POST: GitHub fetch + RSI + optional Gemini brief
│   │   │   └── repo-audit/route.ts    # POST: Single-repo inspection + optional Gemini audit
│   │   ├── dashboard/page.tsx         # Safe redirect from legacy /dashboard?user=...
│   │   ├── m/[username]/
│   │   │   ├── page.tsx               # Legacy /m/{username} handoff -> /overview
│   │   │   ├── [tab]/page.tsx         # Legacy /m/{username}/{tab} handoff -> /{tab}
│   │   │   └── repos/[repo]/page.tsx  # Full-screen single-repo audit route
│   │   ├── globals.css                # Tailwind v4 + Light/Dark theme rules
│   │   ├── layout.tsx                 # Root layout, theme init script, Footer
│   │   ├── not-found.tsx              # Custom 404 page
│   │   └── page.tsx                   # Landing page & profile search
│   ├── components/
│   │   ├── BrandStudioTab.tsx         # Brand Studio tab (in development)
│   │   ├── Footer.tsx                 # Project, weights, creator & feedback footer
│   │   ├── Navbar.tsx                 # Fixed top navbar with tabs, theme & settings
│   │   ├── OverviewTab.tsx            # AI-modeled brief & deterministic fallback cards
│   │   ├── ProfileDashboard.tsx       # Shared dashboard client shell
│   │   ├── RepoAuditView.tsx          # Full-screen single-repo audit & AI critique
│   │   ├── RepositoriesTab.tsx        # Flagship/near-flagship audit, hygiene summary, export, filters
│   │   ├── RoadmapTab.tsx             # Roadmap tab (in development)
│   │   ├── ScoreRing.tsx              # 1000-pt ring, 4 pillars & Info score guide
│   │   ├── SettingsModal.tsx          # BYO GitHub PAT & Gemini key modal
│   │   └── ThemeToggle.tsx            # Light / System / Dark switcher
│   └── lib/
│       ├── client-settings.ts         # Browser sessionStorage/localStorage helpers
│       ├── flagship-ranker.ts         # Domain-fair Gemini + deterministic flagship ranker
│       ├── gemini.ts                  # Gemini 3.5 Flash Lite client with retry backoff
│       ├── git-score.ts               # Deterministic 1000-pt RSI & flagship fallback
│       ├── github.ts                  # GitHub REST/GraphQL ingestion & privacy guards
│       ├── repo-audit-ai.ts           # Gemini-enhanced single-repo audit (nullable fallback)
│       ├── repo-export.ts             # Human & AI-agent-friendly Markdown/CSV exporters
│       ├── repo-score.ts              # Independent 0-100 Repo Health Score engine
│       ├── routes.ts                  # Username/tab/repo validators & path helpers
│       ├── session-cache.ts           # Two-tier memory + sessionStorage cache (15m TTL)
│       ├── types.ts                   # Shared TypeScript interfaces
│       └── utils.ts                   # Utility helpers
├── tests/
│   ├── flagship-and-routes.test.mts   # Flagship domain & route validation tests
│   ├── recruiter-score.test.mts       # Deterministic scoring engine tests
│   ├── repo-audit-ai.test.mts         # Gemini repo audit safe fallback tests
│   ├── repo-export.test.mts           # Markdown/CSV export tests
│   └── repo-score.test.mts            # Independent Repo Health Score tests
├── docs/                              # Project documentation
├── eslint.config.mjs                  # ESLint 9 flat config
├── next.config.ts                     # Image config & HTTP security headers
├── .env.example                       # Environment variable template
└── .gitignore                         # Git ignore rules
```

---

## Security & Privacy Notes

- Never commit `.env` or real API keys.
- Server `GITHUB_TOKEN` is read only on the server (`src/lib/github.ts`) and should be scoped to **public-only, read-only** access.
- User-supplied GitHub tokens stay in `sessionStorage`, run with `cache: "no-store"`, verify identity via `GET /user`, and strictly filter out `private === true` repositories on cross-user analysis.

---

## License

All Rights Reserved - Copyright (c) 2026 Hemanth Sai Charagundla. See [LICENSE](LICENSE) for details. No part of this repository may be copied, modified, redistributed, or used without prior written permission.
