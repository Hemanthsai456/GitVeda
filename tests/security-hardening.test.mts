import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  analyzeProfileReadmeSafe,
  analyzeReadmeDepthSafe,
} from "../src/lib/readme-safe.ts";
import { stripBadgesAndComments } from "../src/lib/flagship-ranker.ts";
import {
  isBlockedHostname,
  isBlockedIpAddress,
  normalizeAlternateIpv4,
  safeCheckLiveUrl,
  validatePublicHttpUrl,
} from "../src/lib/url-safety.ts";
import { parseCookieHeader, readGuestQuota } from "../src/lib/guest-quota.ts";
import {
  parseAnalyzeRequestBody,
  parseRepoAuditRequestBody,
} from "../src/lib/request-validation.ts";
import {
  shouldBypassServerCache,
  shouldCacheAnalyzeReport,
  shouldCacheRepoAudit,
} from "../src/lib/cache-policy.ts";

describe("1.1 ReDoS-safe README parsing", () => {
  it("handles 100k+ repeated pathological patterns in linear time (<150ms)", () => {
    const payloads = [
      "![".repeat(100_000),
      "https://".repeat(50_000),
      "```".repeat(50_000),
      "<!--".repeat(50_000),
      "<img ".repeat(50_000),
      "[![a](b".repeat(40_000),
    ];

    for (const payload of payloads) {
      const t0 = performance.now();
      const depth = analyzeReadmeDepthSafe(payload);
      const profile = analyzeProfileReadmeSafe("octocat", payload);
      const stripped = stripBadgesAndComments(payload);
      const elapsed = performance.now() - t0;

      assert.ok(elapsed < 150, `Expected <150ms, got ${elapsed.toFixed(1)}ms`);
      assert.equal(depth.hasReadme, true);
      assert.equal(profile.exists, true);
      assert.equal(typeof stripped, "string");
    }
  });

  it("accurately scores a real comprehensive README and handles regex-special usernames", () => {
    const goodReadme = `
# Project Overview
This project provides a complete multi-layer API and dashboard for inventory forecasting. It includes full data pipelines, clean architecture, and reproducible deployment scripts for teams.

## Setup
Run \`npm install\` and configure your \`.env\` file with the required environment variables.

## Usage
\`\`\`bash
npm run dev
curl http://localhost:3000/api/health
\`\`\`

## Live Demo
![Architecture Screenshot](https://example.com/demo.png)
Live demo: https://example.vercel.app
`;
    const depth = analyzeReadmeDepthSafe(goodReadme);
    assert.equal(depth.hasOverview, true);
    assert.equal(depth.hasSetup, true);
    assert.equal(depth.hasEnvOrConfig, true);
    assert.equal(depth.hasUsageOrApi, true);
    assert.equal(depth.hasDemoOrVisuals, true);
    assert.equal(depth.scoreRatio, 1);

    // Should never throw even if a caller passes regex metacharacters
    const safe = analyzeProfileReadmeSafe("user[.*+?]", "https://github.com/user[.*+?]/a");
    assert.equal(safe.exists, true);
  });
});

describe("1.2 SSRF protection in url-safety", () => {
  it("normalizes alternate IPv4 encodings (decimal, hex, octal, shorthand)", () => {
    assert.equal(normalizeAlternateIpv4("2130706433"), "127.0.0.1");
    assert.equal(normalizeAlternateIpv4("0x7f000001"), "127.0.0.1");
    assert.equal(normalizeAlternateIpv4("0177.0.0.1"), "127.0.0.1");
    assert.equal(normalizeAlternateIpv4("127.1"), "127.0.0.1");
    assert.equal(normalizeAlternateIpv4("example.com"), null);
  });

  it("blocks private, loopback, link-local, metadata, and IPv4-mapped IPv6 addresses", () => {
    const blockedIps = [
      "0.0.0.0",
      "10.0.0.1",
      "100.64.0.1",
      "127.0.0.1",
      "127.255.255.254",
      "169.254.169.254",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.1",
      "224.0.0.1",
      "240.0.0.1",
      "::",
      "::1",
      "::ffff:127.0.0.1",
      "::ffff:7f00:1",
      "::ffff:169.254.169.254",
      "fc00::1",
      "fe80::1",
    ];
    for (const ip of blockedIps) {
      assert.equal(isBlockedIpAddress(ip), true, `Expected IP blocked: ${ip}`);
    }

    assert.equal(isBlockedIpAddress("93.184.216.34"), false);
    assert.equal(isBlockedIpAddress("2606:2800:220:1:248:1893:25c8:1946"), false);
  });

  it("blocks dangerous hostnames and URLs", () => {
    const blockedUrls = [
      "http://localhost/admin",
      "http://localhost./admin",
      "http://sub.localhost/test",
      "http://127.0.0.1:3000/api",
      "http://169.254.169.254/latest/meta-data",
      "http://2130706433/",
      "http://0x7f000001/",
      "http://0177.0.0.1/",
      "http://127.1/",
      "http://[::1]/",
      "http://[::ffff:127.0.0.1]/",
      "http://redis:6379/",
      "http://metadata.google.internal/",
      "http://service.local/",
      "http://user:pass@example.com/",
      "file:///etc/passwd",
      "ftp://example.com/file",
    ];
    for (const u of blockedUrls) {
      assert.equal(validatePublicHttpUrl(u), null, `Expected URL rejected: ${u}`);
    }
    assert.equal(isBlockedHostname("internal"), true);
    assert.ok(validatePublicHttpUrl("https://gitveda.vercel.app"));
  });

  it("blocks DNS rebinding to private IP and blocks redirects to internal addresses", async () => {
    let fetchCalled = false;
    const mockFetch = async () => {
      fetchCalled = true;
      return new Response(null, { status: 200 });
    };

    // Domain resolving to loopback must be blocked BEFORE fetch
    const dnsBlocked = await safeCheckLiveUrl("https://rebind.example.com", {
      fetchImpl: mockFetch as typeof fetch,
      resolveHost: async () => [{ address: "127.0.0.1" }],
    });
    assert.equal(dnsBlocked, null);
    assert.equal(fetchCalled, false);

    // Public URL redirecting to 127.0.0.1 must be blocked on redirect hop
    const redirectFetch = async (input: string | URL | Request) => {
      const target = String(input);
      if (target.startsWith("https://public.example.com")) {
        return new Response(null, {
          status: 302,
          headers: { location: "http://127.0.0.1/secret" },
        });
      }
      throw new Error(`Should never follow redirect to ${target}`);
    };
    const redirectBlocked = await safeCheckLiveUrl("https://public.example.com", {
      fetchImpl: redirectFetch as typeof fetch,
      resolveHost: async () => [{ address: "93.184.216.34" }],
    });
    assert.equal(redirectBlocked, null);

    // Legitimate public URL returning 200 passes
    const okResult = await safeCheckLiveUrl("https://public.example.com", {
      fetchImpl: async () => new Response(null, { status: 200 }),
      resolveHost: async () => [{ address: "93.184.216.34" }],
    });
    assert.equal(okResult, true);

    // Safe redirect chain to another public URL passes
    const safeRedirect = await safeCheckLiveUrl("https://public.example.com", {
      fetchImpl: async (input) => {
        if (String(input).startsWith("https://public.example.com")) {
          return new Response(null, {
            status: 301,
            headers: { location: "https://dest.example.com/app" },
          });
        }
        return new Response(null, { status: 200 });
      },
      resolveHost: async () => [{ address: "93.184.216.34" }],
    });
    assert.equal(safeRedirect, true);
  });
});

describe("1.3 Malformed cookie decoding safety", () => {
  it("never throws URIError on invalid % sequences and preserves valid sibling cookies", () => {
    const parsed = parseCookieHeader("ga_guest=%E0%A4%A; bad=%; ok=hello%20world");
    assert.equal(parsed.ga_guest, undefined);
    assert.equal(parsed.bad, undefined);
    assert.equal(parsed.ok, "hello world");

    const quota = readGuestQuota("ga_guest=%E0%A4%A", "test-secret");
    assert.equal(quota.used, 0);
    assert.equal(quota.remaining, 3);
  });
});

describe("1.4 API request body validation", () => {
  it("rejects null, arrays, missing fields, wrong types, and oversized strings", () => {
    assert.equal(parseAnalyzeRequestBody(null).ok, false);
    assert.equal(parseAnalyzeRequestBody([]).ok, false);
    assert.equal(parseAnalyzeRequestBody({}).ok, false);
    assert.equal(parseAnalyzeRequestBody({ input: "" }).ok, false);
    assert.equal(parseAnalyzeRequestBody({ input: "octocat", apiKey: 123 }).ok, false);
    assert.equal(parseAnalyzeRequestBody({ input: "octocat", refresh: "yes" }).ok, false);
    assert.equal(parseAnalyzeRequestBody({ input: "a".repeat(201) }).ok, false);

    const okAnalyze = parseAnalyzeRequestBody({
      input: "octocat",
      apiKey: "AQ.test",
      refresh: true,
    });
    assert.equal(okAnalyze.ok, true);

    assert.equal(parseRepoAuditRequestBody(null).ok, false);
    assert.equal(parseRepoAuditRequestBody({ username: "octocat" }).ok, false);
    assert.equal(
      parseRepoAuditRequestBody({ username: "octocat", repo: "app", githubToken: 42 }).ok,
      false,
    );
    const okAudit = parseRepoAuditRequestBody({
      username: "octocat",
      repo: "Hello-World",
      refresh: false,
    });
    assert.equal(okAudit.ok, true);
  });
});

describe("2.1 & 2.2 cache & refresh policy", () => {
  it("ignores refresh=true for anonymous guests and allows signed-in or BYO-token users", () => {
    assert.equal(
      shouldBypassServerCache({ refreshRequested: true, isSignedIn: false, hasByoGitHubToken: false }),
      false,
    );
    assert.equal(
      shouldBypassServerCache({ refreshRequested: false, isSignedIn: true, hasByoGitHubToken: false }),
      false,
    );
    assert.equal(
      shouldBypassServerCache({ refreshRequested: true, isSignedIn: true, hasByoGitHubToken: false }),
      true,
    );
    assert.equal(
      shouldBypassServerCache({ refreshRequested: true, isSignedIn: false, hasByoGitHubToken: true }),
      true,
    );
  });

  it("refuses to cache partial or rate-limited public reports", () => {
    assert.equal(
      shouldCacheAnalyzeReport({ isPublicCacheable: true, rateLimitedPartial: false, searchSucceeded: true }),
      true,
    );
    assert.equal(
      shouldCacheAnalyzeReport({ isPublicCacheable: true, rateLimitedPartial: true, searchSucceeded: true }),
      false,
    );
    assert.equal(
      shouldCacheAnalyzeReport({ isPublicCacheable: true, rateLimitedPartial: false, searchSucceeded: false }),
      false,
    );
    assert.equal(
      shouldCacheAnalyzeReport({ isPublicCacheable: false, rateLimitedPartial: false, searchSucceeded: true }),
      false,
    );

    assert.equal(shouldCacheRepoAudit({ isPublicCacheable: true, rateLimited: false }), true);
    assert.equal(shouldCacheRepoAudit({ isPublicCacheable: true, rateLimited: true }), false);
    assert.equal(shouldCacheRepoAudit({ isPublicCacheable: false, rateLimited: false }), false);
  });
});
