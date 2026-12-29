# Production Notes & Optional Backlog

> **Live Deployment:** [https://gitveda.vercel.app](https://gitveda.vercel.app/)  
> **Repository:** [https://github.com/Hemanthsai456/GitVeda](https://github.com/Hemanthsai456/GitVeda)

## Already Fixed
- **Cookie consent enforcement:** `ThemeToggle` (`ga_theme`) and `session-cache` (`ga_cache_v1:*`) now check `loadCookieConsent()` before writing non-essential browser storage.
- **GitHub OAuth error handling:** `/` now reads `?authError=` and displays a clean, dismissible notice.
- **`AUTH_SECRET` production warning:** `getSigningSecret()` logs a clear warning in production if `AUTH_SECRET` is missing.
- **OAuth callback `returnTo` hardening:** Rejects protocol-relative (`//`) and backslash (`\`) paths before redirecting.

---

## Remaining Optional Improvements

### 1. Cloudflare Turnstile Client Widget
- **Current state:** Server verification exists (`src/lib/turnstile.ts`) and `/api/auth/session` returns `turnstileSiteKey`, but the frontend does not render the widget yet.
- **Important:** Do **not** set `TURNSTILE_SECRET_KEY` in Vercel until the client widget is added to `src/app/page.tsx` and `src/components/ProfileDashboard.tsx` (otherwise guest searches will return `403`).

### 2. Deduplicate `GET /api/auth/session` Calls
- Currently both `Navbar.tsx` and `HomePage`/`ProfileDashboard` fetch `/api/auth/session` on mount.
- Lifting session state into a lightweight React context or shared module-level promise will cut those calls in half.

### 3. Cooldown on Anonymous `refresh: true`
- Any visitor can currently pass `refresh: true` to `POST /api/analyze` or `POST /api/repo-audit` to bypass the 5-minute public server cache (still bounded by the `15 req / 10 min` rate limit).
- Restricting cache bypass to signed-in users, BYO-token users, or a 60-second cooldown gives extra quota protection.

### 4. Branded `src/app/error.tsx` Error Boundary
- Add a clean GitVeda recovery card for unexpected runtime errors instead of Next.js's default error screen.

### 5. Distributed Rate Limiting & Cache (Upstash Redis)
- Current sliding-window rate limits (`src/lib/security.ts`) and public response caches (`src/lib/server-cache.ts`) are in-memory per serverless instance.
- Once traffic scales across regions, back both with **Upstash Redis** (or Cloudflare KV).

### 6. Production Check on Header Tab Navigation
- Verify clicking the `Repositories` tab from `/u/[username]` directly on `https://gitveda.vercel.app/` (the automated dev-mode check noticed a first-click delay).

### 7. Deterministic `isStale` Timestamp in `RepositoriesTab`
- `src/components/RepositoriesTab.tsx` currently compares `repo.pushed_at` against `Date.now()` during render; compare against `new Date(report.analyzedAt).getTime()` for pure render determinism.

### 8. Future Tabs (Out of Current Scope)
- `BrandStudioTab.tsx` and `RoadmapTab.tsx` remain `DEV` placeholders for future milestones.
