# Changelog

All notable changes to **GitVeda** follow [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`).

## [1.2.0] - 2026-12-31

### Added
- **Upstash Redis integration** (`src/lib/redis.ts`, `@upstash/redis`): optional distributed rate limiting (`checkRateLimitAsync`, `guardApiRequestAsync`), L1+L2 public response caching (15-min Redis TTL), and IP-backed guest quota (`evaluateGuestIpQuota`), with clean in-memory fallback when unconfigured.
- **Cloudflare Turnstile client widget** (`src/components/TurnstileWidget.tsx`, `src/lib/turnstile-client.ts`): dark-mode `interaction-only` explicit widget for anonymous guests with one-shot token handoff from `/` to `/overview` and automatic reset after each request.
- **Page-only canonical routing** (`/overview`, `/repos`, `/repo-audit`, `/brand`, `/roadmap`) via `src/lib/active-profile.ts`, with seamless legacy `/m/...` handoff and instant `history.replaceState` tab switching.
- **`EXTERNAL_WORKFLOW_LIKELY` info flag** (`src/lib/git-score.ts`) highlighting high-adoption profiles where CI/collaboration primarily happens outside GitHub (zero score penalty).
- Branded `src/app/error.tsx` recovery boundary and deduplicated `fetchAuthSession()` client cache (`src/lib/auth-client.ts`).
- Test suite expanded to **47 tests across 18 suites** (`npm test`).

### Fixed
- Fixed `/api/repo-audit` guest Turnstile check rejecting valid audits when the profile was already verified in the signed `ga_guest` cookie.
- Fixed Settings modal triggering unnecessary session-cache clears and `/api/analyze` re-fetches on close with no changes.
- Preserved repository filters, sort state, and scroll position across `/repo-audit` round-trips.
- Kept loaded Overview reports visible with a dismissible error banner when Refresh or Deep Scan fails.
- Tightened `LegalConsentModal` scroll gating on desktop viewports and aligned Home guest-limit copy with server rules.

### Changed
- Renamed `NEXT_PUBLIC_TURNSTILE_SITE_KEY` to runtime server env var `TURNSTILE_SITE_KEY` (served via `/api/auth/session`).
- Enforced guest limits on `/api/repo-audit`, ignored anonymous `refresh: true`, skipped caching partial/rate-limited responses (`X-Cache: SKIP-PARTIAL`), and masked unexpected `500` errors.
- Updated Home sample chips to `@Hemanthsai456`, `@tiangolo`, and `@torvalds` (footer link updated to `Try @tiangolo`).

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
