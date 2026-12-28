import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  checkRateLimit,
  isAllowedOrigin,
  resetRateLimitBuckets,
} from "../src/lib/security.ts";
import { PublicResponseCache } from "../src/lib/server-cache.ts";

describe("security: rate limiting & origin checks", () => {
  beforeEach(() => {
    resetRateLimitBuckets();
  });

  it("allows requests up to limit and blocks excess with retryAfterSeconds", () => {
    const t0 = 1_000_000;
    const r1 = checkRateLimit("analyze:1.2.3.4", 2, 60_000, t0);
    const r2 = checkRateLimit("analyze:1.2.3.4", 2, 60_000, t0 + 1000);
    const r3 = checkRateLimit("analyze:1.2.3.4", 2, 60_000, t0 + 2000);

    assert.equal(r1.allowed, true);
    assert.equal(r1.remaining, 1);
    assert.equal(r2.allowed, true);
    assert.equal(r2.remaining, 0);
    assert.equal(r3.allowed, false);
    assert.ok(r3.retryAfterSeconds >= 57 && r3.retryAfterSeconds <= 60);

    // After window slides past t0, request is allowed again
    const r4 = checkRateLimit("analyze:1.2.3.4", 2, 60_000, t0 + 61_000);
    assert.equal(r4.allowed, true);
  });

  it("allows same-origin and blocks spoofed cross-origin POST requests", () => {
    const sameOrigin = new Request("https://example.com/api/analyze", {
      method: "POST",
      headers: {
        host: "example.com",
        origin: "https://example.com",
      },
    });
    const crossOrigin = new Request("https://example.com/api/analyze", {
      method: "POST",
      headers: {
        host: "example.com",
        origin: "https://evil-scraper.net",
      },
    });
    const noOrigin = new Request("https://example.com/api/analyze", {
      method: "POST",
      headers: { host: "example.com" },
    });

    assert.equal(isAllowedOrigin(sameOrigin), true);
    assert.equal(isAllowedOrigin(crossOrigin), false);
    assert.equal(isAllowedOrigin(noOrigin), true);
  });
});

describe("PublicResponseCache (bounded LRU TTL cache)", () => {
  it("returns cached values within TTL and expires afterwards", () => {
    const cache = new PublicResponseCache(3);
    const t0 = 10_000;
    cache.set("a", { ok: 1 }, 5000, t0);
    assert.deepEqual(cache.get("a", t0 + 1000), { ok: 1 });
    assert.equal(cache.get("a", t0 + 6000), null);
  });

  it("evicts the least-recently-used entry when maxEntries is exceeded", () => {
    const cache = new PublicResponseCache(2);
    cache.set("k1", "v1", 60_000, 0);
    cache.set("k2", "v2", 60_000, 1);
    // Touch k1 so k2 becomes oldest
    assert.equal(cache.get("k1", 2), "v1");
    cache.set("k3", "v3", 60_000, 3);
    assert.equal(cache.get("k2", 4), null);
    assert.equal(cache.get("k1", 4), "v1");
    assert.equal(cache.get("k3", 4), "v3");
  });
});
