# Changelog

All notable changes to **GitVeda** follow [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`).

## [1.1.0] - 2026-12-30

### Security
- Replaced backtracking README regexes with `O(n)` single-pass scanners capped at `40,000` chars (`src/lib/readme-safe.ts`, `src/lib/flagship-ranker.ts`) to prevent ReDoS event-loop freezes.
- Added full SSRF protection in `checkLiveUrl` (`src/lib/url-safety.ts`): blocks non-`http(s)` schemes, credentials, private/loopback/link-local/metadata IPs, IPv4-mapped IPv6, alternate IPv4 encodings (decimal/hex/octal/shorthand), internal hostnames, DNS rebinding, and unsafe redirects (`redirect: "manual"`).
- Guarded `decodeURIComponent()` in cookie parsers (`src/lib/guest-quota.ts`, `src/lib/cookie-consent.ts`) so malformed `%` sequences never return `500`.
- Added strict runtime JSON body and field-type validation (`src/lib/request-validation.ts`) to `POST /api/analyze` and `POST /api/repo-audit`.
- Deleted the unused `POST /api/ideas` route.

### Changed
- Extracted pure browser-safe `parseGithubUrl` into `src/lib/github-url.ts` so client components never import server-only `github.ts` or `node:dns/promises`.
- Renamed profile route prefix from `/u/[username]` to `/m/[username]` across routes, helpers, navigation links, and docs.
- Added `tests/security-hardening.test.mts` (37 total tests passing).

## [1.0.0] - 2026-12-28

### Added
- Initial public release of **GitVeda** at `https://gitveda.vercel.app/`.
- Deterministic 1000-point Recruiter-Signal Index across 4 independent pillars with verifiable proof links and confidence gating.
- Domain-fair Flagship & Near-Flagship ranking (11 domains), optional Gemini enrichment, and user-token-only deep scans.
- Full-screen Repository Audit page with independent `0-100` Repo Health Score and optional Gemini-enhanced critique.
- Markdown/CSV repository exports, Overview PDF export with print footer, and two-tier in-session caching.
- Rate limiting, same-origin checks, public-only server cache, signed guest search allowance (`3` free searches / 24h), and GitHub OAuth sign-in (`read:user` only).
- Scroll-gated first-visit legal modal, inspectable Cookie Consent manager, and `/privacy`, `/terms`, `/cookies`, `/disclaimer`, `/sitemap`, `/sitemap.xml`, and `/robots.txt`.
