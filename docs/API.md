# API Reference

GitVeda exposes two core Next.js App Router API endpoints (`POST /api/analyze`, `POST /api/repo-audit`) plus `/api/auth/*` routes (`GET /api/auth/session`, `GET /api/auth/github`, `GET /api/auth/callback/github`, `POST /api/auth/logout`) under `src/app/api/`.

All `POST /api/*` routes enforce runtime JSON body validation (`src/lib/request-validation.ts`), same-origin checks (`isAllowedOrigin`), rate limiting (Upstash Redis when configured, in-memory fallback otherwise), and public-only response caching (skipping partial/rate-limited responses with `X-Cache: SKIP-PARTIAL`).

---

## `GET /api/auth/session`

Returns the current GitHub OAuth session (or `null`), whether GitHub OAuth is configured, the public Turnstile `turnstileSiteKey` (sourced from server env `TURNSTILE_SITE_KEY`), and the caller's remaining guest search allowance.

---

## `POST /api/analyze`

Fetches a user's public GitHub profile, contributing forks, flagship repo inspections, collaboration signals, and profile README; computes the deterministic **1000-point Recruiter-Signal Index** (`recruiterScore`) plus legacy `gitScore`; and optionally runs a bounded Gemini 3.5 Flash Lite recruiter brief.

### Request Body (`application/json`)

```json
{
  "input": "octocat",
  "apiKey": "optional-gemini-api-key",
  "githubToken": "optional-user-github-pat",
  "includePrivateAggregate": false,
  "deepScanAllRepos": false,
  "refresh": false,
  "turnstileToken": "optional-turnstile-token"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `input` | `string` | Yes | GitHub username, `@username`, or `https://github.com/username` URL (max 200 chars). |
| `apiKey` | `string` | No | Optional Gemini API key overriding `process.env.GEMINI_API_KEY`. |
| `githubToken` | `string` | No | Optional user-supplied GitHub PAT enabling **Mode 2 Deep Scan** (`cache: "no-store"`, identity-verified via `GET /user`, private repos strictly stripped on cross-user analysis). |
| `includePrivateAggregate` | `boolean` | No | Only applies when `githubToken` belongs to the analyzed username; computes aggregate private counts (`privateRepoCount`, `privateActiveLast90d`) without exposing repo names or code. |
| `deepScanAllRepos` | `boolean` | No | Strictly gated to requests that include a user-supplied `githubToken`. **Currently capped at 30 non-flagship repos** in batches of 5 (`github.deepScannedInspections`). |
| `refresh` | `boolean` | No | Bypasses server cache for signed-in users (`3 / 5 min` cooldown) or BYO-token users. Ignored for anonymous guests. |
| `turnstileToken` | `string` | Conditional | Required for anonymous guests when `TURNSTILE_SECRET_KEY` is configured. |

### Responses

- **`200 OK`**: Returns a `FullReport` object (`github`, `gitScore`, `recruiterScore`, `ai`, `aiError?`, `analyzedAt`) with headers `X-Cache` (`HIT` | `MISS` | `SKIP-PARTIAL` | `BYPASS`), `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-Guest-Remaining` (for guests).
  - If `GEMINI_API_KEY` is missing or Gemini fails, `200 OK` is still returned with `ai: null` and a descriptive `aiError`.
- **`400 Bad Request`**: Invalid JSON body, wrong field types, oversized input, or invalid/reserved GitHub username/URL.
- **`401 Unauthorized`**: Supplied `githubToken` is invalid or expired.
- **`403 Forbidden`**: Cross-origin request blocked, Turnstile verification failed, or `GUEST_LIMIT_REACHED` (3 unique guest profiles per 24h).
- **`404 Not Found`**: GitHub user does not exist.
- **`429 Too Many Requests`**: Rate limit reached (includes `Retry-After`).

---

## `POST /api/repo-audit`

Inspects a single repository on demand for the full-screen `/repo-audit` page. Always computes the deterministic inspection & `0-100` Repo Health Score; optionally enhances it with Gemini (`repo-audit-ai.ts`) when a Gemini key is available.

### Request Body (`application/json`)

```json
{
  "username": "octocat",
  "repo": "Hello-World",
  "githubToken": "optional-user-github-pat",
  "apiKey": "optional-gemini-api-key",
  "refresh": false
}
```

### Responses

- **`200 OK`**: Returns `{ repo, inspection, rateLimited, aiAudit, auditSource: "gemini" | "deterministic", auditedAt }`.
- **`400 Bad Request`**: Invalid JSON, wrong field types, username, or repository name.
- **`401 Unauthorized`**: Supplied `githubToken` is invalid or expired.
- **`403 Forbidden`**: Repository is private on cross-user analysis, Turnstile rejected (cold guest request whose profile is not already in signed `ga_guest` cookie), or `GUEST_LIMIT_REACHED`.
- **`404 Not Found`**: Repository does not exist.
- **`429 Too Many Requests`**: Rate limit reached (includes `Retry-After`).
