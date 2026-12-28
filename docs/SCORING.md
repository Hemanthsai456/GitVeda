# Scoring System (v2.0 — 1000-Point Recruiter-Signal Index)

GitHub Analyzer's deterministic scoring engine lives in `src/lib/git-score.ts` (`computeRecruiterScore`). It runs **with zero LLM dependency** and produces **4 independent Signal Pillars** (each normalized `0–100%`) summing to a **0–1000 Recruiter-Signal Index (RSI)**, paired with a **Confidence badge** (`High` / `Medium` / `Low`), **clickable verifiable proof links**, and an **`INSUFFICIENT_PUBLIC_DATA`** neutral state for sparse/private-work profiles.

See [REFERENCES.md](REFERENCES.md) for the empirical research and standards backing this design.

---

## 4 Independent Pillars (`1000 pts` total)

### 1. Engineering Craft & Hygiene — `350 pts (35%)`
Evaluated as **ratios across successfully tree-inspected flagship repositories** (so rate-limited repos do not unfairly depress scores):
- **Automated Tests (`110 pts`)**: Real test directories/files + test script in `package.json` (`1.0` both, `0.75` files only, `0.3` script only).
- **Working CI/CD Pipelines (`100 pts`)**: `.github/workflows/*.yml` presence (`70`) + passing recent default-branch runs (`30`).
- **Code Quality & Security (`70 pts`)**: Linters/formatters (`35`), Dependabot/Renovate/`SECURITY.md` (`20`), **SHA-pinned GitHub Actions** (`10`), `CODEOWNERS`/`CONTRIBUTING.md` (`5`).
- **Reproducibility & Releases (`60 pts`)**: Committed lockfiles or `Dockerfile`/`docker-compose` (`40`) + GitHub Releases/tags (`20`).
- **Licensing (`10 pts`)**: Valid OSI `LICENSE` (intentionally capped at `10 pts`).

### 2. Third-Party Validation & Collaboration — `300 pts (30%)`
Uses smooth diminishing-returns curves $\text{max} \times \frac{x}{x + k}$ (no cliff saturation):
- **Merged External PRs & Contributing Forks (`140 pts`)**: `curve(mergedExternalPRs + forkBonus, 5, 140)`, where active contributing forks are weighted dynamically by `Math.min(1, userCommitsCount / 5)` (capped at `3`).
- **Substantive Code Reviews Given (`80 pts`)**: `curve(codeReviewsGiven, 5, 80)`.
- **Issue Problem-Solving (`80 pts`)**: `curve(issuesResolved, 6, 80)`.

### 3. Flagship System Depth & Ownership — `250 pts (25%)`
- **End-to-End Multi-Layer Architecture (`90 pts`)**: Ratio across flagship repos (`backend`, `data`, `frontend`, `deploy`) + verified live homepage URL (`HTTP 200–399`).
- **Documentation Depth (`70 pts`)**: Full `README.md` depth (`Overview`, `Setup`, `Env/Config`, `Usage/API`, `Demo/Visuals`).
- **Substance-Gated Longevity (`50 pts`)**: `spanScore * activeDayFactor * commitDepthFactor * sizeFactor` so sparse commits spread over 3 months receive low credit.
- **Primary Stack Depth (`40 pts`)**: `curve(substantialRepos, 3, 40)` for non-fork repos `> 200 KB`.

### 4. Recruiter Navigation & Cadence — `100 pts (10%)`
- **Profile Navigation & Clarity (`50 pts`)**: `username/username` Profile README (decorative SVG badge walls stripped, `20`), curated pinned/flagship repos (`15`), meaningful `bio` (`5`), display `name` (`5`), portfolio URL (`5`).
- **Sustained Shipping Rhythm (`35 pts`)**: `curve(activeWeeks12m, 12, 35)` — distinct active weeks naturally neutralize sprint bursts with **no burst penalty**.
- **Community Context (`15 pts`)**: Discounted `log2` external forks reuse (`10`) + `log2` followers context (`5`). Location, company, avatar, social handle, email, and stars receive **`0 pts`**.

---

## Safeguards & Integrity Context
- **`INSUFFICIENT_PUBLIC_DATA` Gate**: Returns a neutral `N/A` card instead of a low score when public evidence is too sparse.
- **Confidence Badge (`High` / `Medium` / `Low`)**: Reflects how many flagship repos were tree-inspected and whether collaboration/GraphQL data succeeded without rate limiting.
- **Informational Context Flags (No Penalties)**: `AI_AGENT_TRACES`, `DATE_SKEW` (common with `git rebase`/`cherry-pick`), `PROFILE_README_BADGE_WALL`, and `PRIVATE_WORK_INVISIBLE`.
- **No Verdict Labels**: Avoids `"Newbie"`, `"Intern"`, `"Senior"`, or `"Staff"` labels.

---

## Flagship Selection (Domain-Fair, Two-Iteration)

Before Pillar 1 & Pillar 3 inspection, `src/lib/github.ts` and `src/lib/flagship-ranker.ts` select the **Top 6 Flagship Repositories** (plus up to 3–4 **`Near Flagship`** secondary repos when scores are close):

1. **Non-Project Filtering (`isNonProjectRepo`)**: Excludes profile READMEs (`username/username`), `.github`, `*.github.io`, portfolios (including `profile.blog === repo.homepage`), dotfiles, awesome lists, notes, DSA/practice repos, and tiny/language-less stubs.
2. **Top-12 Shortlist (`buildFlagshipShortlist`)**: Balances care/packaging (README depth, description, topics, live URL, OSI license, language), **recency** (so strong new builds are never buried), a low-capped lifespan (`8 pts`), and a **soft `+12` pinned-repo boost**.
3. **Iteration 1 (Gemini Semantic Ranking)** / **Iteration 2 (Deterministic Fallback)**: Evaluates each project according to **its own domain** across 11 types (`Data Analytics / BI`, `ML / AI`, `Data Engineering / ETL`, `Full-Stack App`, `API / Backend`, `Frontend / UI`, `CLI / DevTool`, `Library / SDK`, `Systems / Infra`, `Mobile App`, `Automation / Other`), with a soft penalty for obvious tutorials/clones (`todo-app`, `calculator`, `netflix-clone`, default starter READMEs).
   - When Gemini is available, it inspects the **full shortlist** (up to 12 repos) and surfaces up to 2 sleeper repos outside the deterministic Top 6 as **`Gemini Pick`** badges while keeping the Top 6 feeding the 1000-pt RSI deterministic and stable.

---

## Independent Single-Repository Health Score (`0–100`)

Computed in `src/lib/repo-score.ts` (`computeRepoScore`) and displayed on both Repositories cards and the full-screen `/u/{username}/repos/{repo}` audit page. It is intentionally independent of stars, forks, followers, and external PRs.

- **Software Weighting:** Documentation & Clarity (`25`), Testing & Automation (`30`), Reproducibility & Standards (`25`), Architecture & Maintenance (`20`).
- **Data / ML Weighting:** Documentation & Clarity (`35`), Testing & Automation (`15`), Reproducibility & Standards (`30`), Architecture & Maintenance (`20`).
- **Optional Gemini Enhancement (`src/lib/repo-audit-ai.ts`):** When a Gemini API key is available, adds a structured AI critique (verdict, strengths, gaps, tailored action plan) plus a bounded qualitative `scoreAdjustment` (`-5` to `+5` pts max), displayed transparently as `Base X ±Y AI = Z/100`. Falls back cleanly to the deterministic score if Gemini fails or is absent.
