# Scoring Rationale, Research Mapping & Known Trade-Offs

> **Companion to:** [SCORING.md](SCORING.md) (exact formulas) and [REFERENCES.md](REFERENCES.md) (source bibliography).  
> **Scope Notice:** GitVeda evaluates **only publicly observable GitHub signals**. It cannot measure private/employer repositories, GitLab/Bitbucket work, mailing-list patch reviews, self-hosted CI, pair programming, system design interviews, or real-world job performance.

This document explains **why** GitVeda uses a **4-pillar, 1000-point** model, **why** each pillar and sub-signal carries its weight based on empirical research and industry standards, and **which design choices are debated, imperfect, or currently misaligned with code** (so users, reviewers, and contributors can trust what the score does and does not claim).

---

## 1. Fundamental Scope: Public GitHub Only

A GitHub profile is **not** a complete picture of an engineer:
- Most professional engineering happens inside **private employer repositories**.
- Entire ecosystems (e.g., Linux kernel, Git, PostgreSQL, many C/systems projects) run collaboration, code review, and CI **outside GitHub** on mailing lists, patch queues, or self-hosted build farms.
- Therefore, **absence of public evidence is never proof of lack of skill**.

To reflect this honestly:
1. GitVeda uses an **`INSUFFICIENT_PUBLIC_DATA`** neutral state instead of assigning a low score to sparse/private-work profiles.
2. GitVeda emits an informational **`EXTERNAL_WORKFLOW_LIKELY`** banner (zero penalty) for high-adoption accounts (`>= 500` forks or `>= 5,000` stars) with minimal GitHub-native CI (`>= 75%` or all inspected flagships lacking GitHub Actions) or minimal GitHub PR/review counts (`<= 5`).
3. GitVeda displays a **Confidence** badge (`High` / `Medium` / `Low`) and **clickable proof links** so humans always inspect the underlying artifacts.

---

## 2. Why 4 Pillars & Why `350 / 300 / 250 / 100`?

After synthesizing empirical software engineering papers, security/quality standards, and recruiter-impression studies, observable public signals naturally cluster into **4 distinct dimensions**. Weighting reflects **signal reliability**, **resistance to gaming/inflation**, and **direct engineering relevance**:

| Pillar | Weight | Why This Weight? | Key Research & Standards |
|---|---:|---|---|
| **1. Engineering Craft & Hygiene** | **350 pts (35%)** | Highest weight because automated tests, CI/CD, linters, security checks, lockfiles, and reproducibility are the **hardest signals to fake cosmetically** and map directly to production engineering discipline. | OpenSSF Scorecard, OpenSSF Best Practices, ISO/IEC 25010:2023 (Reliability/Maintainability/Security), Trockman et al. (ICSE 2018) |
| **2. Third-Party Validation & Collaboration** | **300 pts (30%)** | Second highest because external peer interaction (merged PRs into other repos, code reviews, active forks) is **socially verified** and hard to manufacture alone — unlike self-authored commits or bought stars. Uses diminishing-returns curves (`max * x / (x + k)`) to resist cliff saturation and spam. | Saha et al. (SIGCSE TS 2026), Marlow et al. (CSCW 2013), Montandon et al. (MSR 2019), Google Engineering Practices |
| **3. Flagship System Depth & Ownership** | **250 pts (25%)** | Rewards sustained, multi-layer software building and deep documentation over one-off tutorial scripts — while staying below Craft & Collaboration because static tree heuristics and repo sizes are noisier proxies for true complexity. | Marlow et al. (CSCW 2013), Dropbox IC2 Framework, ISO/IEC 25010:2023 |
| **4. Recruiter Navigation & Cadence** | **100 pts (10%)** | Intentionally capped at 10% so polish, bio/README presentation, and profile browsing cues help humans navigate **without letting cosmetic formatting overshadow engineering substance**. Burst penalties are omitted because real coding is naturally bursty. | Marlow et al. (CSCW 2013), Trockman et al. (ICSE 2018), He et al. (`StarScout`, ICSE 2026), Ben Frederickson |

**Why raw GitHub stars, location, company, avatar, social links, and email receive `0 pts`:**
- `StarScout` (He et al., ICSE 2026) documented millions of suspected fake stars and popularity-contest inflation on GitHub.
- Demographic/profile fields (location, company, email, social handles) are irrelevant to engineering quality and introduce hiring bias (aligning with EU AI Act Annex III, CJEU *SCHUFA* C-634/21, and US state AI hiring laws).

---

## 3. Why Points Are Divided Inside Each Pillar

### Pillar 1 — Engineering Craft & Hygiene (`350 pts`)
| Sub-Group | Points | Rationale |
|---|---:|---|
| Automated Tests | `110` | Strongest single indicator of maintainability and engineering discipline (`1.0` files + script, `0.75` files only, `0.3` script only). |
| Working CI/CD Pipelines | `100` | Config presence (`70`) proves automation setup; passing runs (`30`) adds execution verification. |
| Code Quality & Security | `70` | Linters/formatters (`35`), Dependabot/Renovate/`SECURITY.md` (`20`), SHA-pinned GitHub Actions (`10`, OpenSSF supply-chain check), `CODEOWNERS`/`CONTRIBUTING.md` (`5`). |
| Reproducibility & Releases | `60` | Lockfiles/Docker (`40`) make projects runnable by others; releases/tags (`20`) show versioned delivery. |
| OSI License | `10` | Important for open-source usability, but trivially added in 1 click — intentionally capped at `10 pts`. |

### Pillar 2 — Third-Party Validation & Collaboration (`300 pts`)
| Sub-Group | Points | Rationale |
|---|---:|---|
| Merged External PRs & Contributing Forks | `140` | Direct evidence that external maintainers accepted the developer's work (`curve(mergedPRs + forkBonus, 5, 140)`). Untouched forks receive `0`; active contributing forks scale by `min(1, userCommitsCount / 5)`. |
| Code Reviews Given | `80` | Reviewing others' code demonstrates technical judgment and collaboration (`curve(reviews, 5, 80)`). |
| Closed Issues Signal | `80` | Intended to reward issue problem-solving (`curve(issues, 6, 80)`). **See Known Limitation #3 below** — the current GitHub search query needs fixing. |

### Pillar 3 — Flagship System Depth & Ownership (`250 pts`)
| Sub-Group | Points | Rationale |
|---|---:|---|
| Multi-Layer Architecture & Live URL | `90` | Rewards end-to-end systems (`backend`, `data`, `frontend`, `deploy`) and verified live homepage availability. |
| Documentation Depth | `70` | Full `README.md` depth (`Overview`, `Setup`, `Env/Config`, `Usage/API`, `Demo/Visuals`) helps reviewers understand and run the system. |
| Substance-Gated Longevity | `50` | `span * activeDays * commitDepth * sizeFactor` prevents rewarding sparse commits stretched across months. |
| Primary Stack Depth | `40` | `curve(substantialRepos, 3, 40)` for non-fork repos `> 200 KB` (intended to reward breadth of substantial builds). |

### Pillar 4 — Recruiter Navigation & Cadence (`100 pts`)
| Sub-Group | Points | Rationale |
|---|---:|---|
| Profile Navigation & Clarity | `50` | Actionable `username/username` README with decorative SVG badge walls stripped (`20`), curated pinned/flagship repos (`15`), bio (`5`), name (`5`), portfolio URL (`5`). |
| Sustained Shipping Rhythm | `35` | `curve(activeWeeks12m, 12, 35)` uses distinct active weeks over 12 months so sprint bursts are naturally smoothed without penalizing real work patterns. |
| Community Context | `15` | Heavily compressed `log2` external fork reuse (`10`) and `log2` followers (`5`). |

---

## 4. Controversial Choices, Trade-Offs & Known Limitations

GitVeda documents these openly rather than hiding them behind a single opaque number. Items marked **[Tracked Fix]** are logged in [PRODUCTION_NOTES.md](PRODUCTION_NOTES.md) Phase 3.

1. **Direct vs. Indirect Popularity (Stars/Forks/Size):**  
   Stars receive `0 pts` directly in the 1000-point rubric, *but* stars, forks, and repo size help select the Top 6 flagship shortlist fed into Pillars 1 and 3. A less popular but technically superior project can occasionally lose a shortlist slot to a better-packaged/more-starred one.
2. **Craft Scope: Top 6 Flagships vs. All Personal Repos:**  
   `computeCraftPillar()` evaluates only the selected `flagshipInspections` (up to 6 repos), not every personal repo. A user with 10 unmaintained repos and 3 clean flagships scores on those 3 flagships. Inspecting every repo by default is cost-prohibitive on GitHub API rate limits (hence BYO-token deep scan).
3. **`issuesResolved` Query Mismatch [Tracked Fix]:**  
   `src/lib/github.ts` currently queries `author:${username} is:issue is:closed`, which counts **closed issues authored by the user** — not issues proven to be *resolved* by the user.
4. **Reviews *Given* vs. External Validation *Received*:**  
   Pillar 2 copy asks whether others reviewed/accepted the user's work, while `reviewed-by:${username}` measures reviews the user *gave* to others' PRs. Both are useful collaboration signals, but they mean different things.
5. **CI Passing Heuristic (`ciPassing`) [Tracked Fix]:**  
   `src/lib/github.ts` checks `ciRuns.some((r) => r.conclusion === "success")` across the 5 most recent runs. If the latest 2 runs failed and an older run passed, `ciPassing` still evaluates to `true`.
6. **`tsconfig.json` Counted as Linter/Formatter [Tracked Fix]:**  
   The linter/formatter regex in `src/lib/github.ts` currently includes `tsconfig\.json`, which is TypeScript compiler config rather than a linter/formatter.
7. **`deploy` Architecture Layer Conflates CI/Docker with Deployment [Tracked Fix]:**  
   `analyzeTreePaths()` adds `"deploy"` when a `Dockerfile` or CI workflow exists, which proves containerization/automation rather than actual production deployment infrastructure.
8. **Test Presence != Test Quality or Execution:**  
   Detecting `tests/` directories, `*.spec.*` files, or a `package.json` `"test"` script proves *test infrastructure exists* — not that tests are meaningful, complete, or passing.
9. **Community Signals Inside Pillar 4 (15 pts):**  
   Placing external forks (`10 pts`) and followers (`5 pts`) inside *Recruiter Navigation & Cadence* is debatable; neither measures navigation or shipping cadence directly.
10. **Portfolio-Wide `size > 200 KB` Inside Flagship Depth:**  
    `substantialRepos` counts all non-fork repos `> 200 KB` (not just flagships). GitHub repo size is easily inflated by datasets, binaries, or vendored assets.
11. **External / Non-GitHub Workflows (e.g., `@torvalds`):**  
    Maintainers who use mailing lists, patch queues, `Makefile`/`Kbuild`, or external CI naturally score lower on GitHub-native signals (Actions, Dependabot, lockfiles, GitHub PRs). GitVeda flags this via `EXTERNAL_WORKFLOW_LIKELY` (info-only) and explicitly warns against reading low scores as low ability.
12. **AI-Assisted Coding Traces Treated Neutrally:**  
    Files like `CLAUDE.md`, `AGENTS.md`, `.cursorrules`, `.github/copilot-instructions.md`, and `Co-Authored-By` trailers trigger an informational `AI_AGENT_TRACES` flag with **zero penalty** (aligned with Robbes et al., 2026 — AI tooling is widespread and should be judged via resulting tests, CI, and reviews).
13. **"Recruiter-Signal Index" Positioning:**  
    GitVeda measures *how clearly a public GitHub portfolio presents observable engineering evidence to a human reviewer* — **not** hiring probability, IQ, seniority, or job performance. Avoid verdict labels like `"Intern"`, `"Junior"`, `"Senior"`, or `"Staff"`.
14. **Network/5xx Failures & Missing-Data Denominators [Tracked Fix]:**  
    Craft divides by successfully tree-inspected repos, whereas Depth currently divides architecture/README scores by total flagship inspections even if a tree fetch failed. Network/5xx failures can also collapse into empty signals without always flagging `rateLimitedPartial`.
15. **Deep Scan Cap vs. Label [Tracked Fix]:**  
    `deepScanAllRepos` inspects up to **30 non-flagship repos** in batches of 5 and sets `deepScanComplete: true`, which overstates full coverage on accounts with > 36 original repos.
16. **Why Single-Repo Health Score Is Separate (`0–100`):**  
    The per-repo Health Score (`src/lib/repo-score.ts`) is strictly independent of stars, forks, followers, and external PRs, and uses **domain-specific weights** (Data/ML vs. Software) so a well-documented notebook/BI repository isn't unfairly judged against a web app's CI conventions.
17. **Bot Protection & Public API Reality:**  
    No internet-accessible app can guarantee 100% human-only usage; automated real browsers can still solve Turnstile. GitVeda relies on defense-in-depth (server-side quotas, Upstash Redis, Turnstile, bounded caches, and strict API validation).
