# Security Policy

Thank you for helping keep **GitVeda** ([https://gitveda.vercel.app](https://gitveda.vercel.app/)) and its users safe.

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `1.2.x` | Yes       |
| `< 1.2` | No        |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, please report them privately using either of these channels:

1. **GitHub Security Advisories (preferred):**  
   [https://github.com/Hemanthsai456/GitVeda/security/advisories/new](https://github.com/Hemanthsai456/GitVeda/security/advisories/new)
2. **Direct Email:**  
   `hemanthsai.ch456@gmail.com` (include `[GitVeda Security]` in the subject line)

Please include as much of the following as you can:
- A clear description of the vulnerability and potential impact
- Steps to reproduce (URL/endpoint, request payload, screenshots, or minimal proof-of-concept)
- The affected version or commit, if known
- Any suggested fix or mitigation (optional)

## Response Timeline

- **Initial acknowledgment:** within **48 hours**
- **Triage & status update:** within **5 business days**
- **Fix & coordinated disclosure:** we will work with you to validate and deploy a fix before any public disclosure

## Scope

**In scope:**
- Production deployment at `https://gitveda.vercel.app`
- Application code in this repository (`src/app/**`, `src/lib/**`, `src/components/**`)
- Authentication, session signing, cookie handling, rate limiting, and quota bypasses
- SSRF, ReDoS, XSS, injection, or unintended exposure of secrets/environment variables

**Out of scope:**
- Vulnerabilities in third-party services (GitHub API, Google Gemini, Cloudflare Turnstile, Upstash Redis, Vercel)
- Denial-of-service / volumetric flooding attacks against the live site
- Expected guest rate limits or browser-side Turnstile challenges functioning as designed
- Issues requiring physical access to a user's device or compromised browser extensions

## Security Architecture Highlights

- **Minimal OAuth scope:** GitHub Sign-In requests `read:user` only; access tokens are discarded immediately after verifying identity.
- **No server storage of user secrets:** Bring-your-own GitHub tokens and Gemini API keys stay in browser storage and are never persisted or cached on the server.
- **Request & input safety:** Runtime JSON validation (`src/lib/request-validation.ts`), `O(n)` ReDoS-safe README parsing (`src/lib/readme-safe.ts`), SSRF filtering for live URL checks (`src/lib/url-safety.ts`), and guarded cookie decoding (`src/lib/guest-quota.ts`, `src/lib/cookie-consent.ts`).
- **Abuse controls:** Signed HttpOnly guest quota cookies, optional Upstash Redis distributed rate limiting and IP guest quotas, optional Cloudflare Turnstile verification, and same-origin checks on `POST /api/*`.

*For automated discovery, see `public/.well-known/security.txt` (planned in Phase 1.1).*
