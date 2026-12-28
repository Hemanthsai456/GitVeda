import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildGuestQuotaSetCookie,
  evaluateGuestSearch,
  GUEST_FREE_SEARCHES,
  readGuestQuota,
  signPayload,
  verifySignedPayload,
} from "../src/lib/guest-quota.ts";
import { verifyTurnstileToken } from "../src/lib/turnstile.ts";

describe("guest-quota (signed HttpOnly cookie allowance)", () => {
  const secret = "test-secret-key-1234567890";

  it("signs and verifies payloads and rejects tampered cookies", () => {
    const token = signPayload({ seen: ["octocat"], resetAt: 9999999999999 }, secret);
    assert.deepEqual(verifySignedPayload(token, secret), {
      seen: ["octocat"],
      resetAt: 9999999999999,
    });
    assert.equal(verifySignedPayload(`${token}x`, secret), null);
    assert.equal(verifySignedPayload(token, "wrong-secret"), null);
  });

  it("allows 3 unique guest searches, does not penalize repeats, and blocks the 4th", () => {
    const status = readGuestQuota(null, secret, 1000);
    assert.equal(status.limit, GUEST_FREE_SEARCHES);
    assert.equal(status.remaining, 3);

    const e1 = evaluateGuestSearch(status, "Octocat");
    assert.equal(e1.allowed, true);
    assert.equal(e1.nextStatus.remaining, 2);

    // Repeating an already-seen profile does not consume another slot
    const e1Repeat = evaluateGuestSearch(e1.nextStatus, "octocat");
    assert.equal(e1Repeat.allowed, true);
    assert.equal(e1Repeat.nextStatus.remaining, 2);

    const e2 = evaluateGuestSearch(e1Repeat.nextStatus, "shadcn");
    assert.equal(e2.allowed, true);
    assert.equal(e2.nextStatus.remaining, 1);

    const e3 = evaluateGuestSearch(e2.nextStatus, "leerob");
    assert.equal(e3.allowed, true);
    assert.equal(e3.nextStatus.remaining, 0);

    // 4th unique profile is blocked
    const e4 = evaluateGuestSearch(e3.nextStatus, "torvalds");
    assert.equal(e4.allowed, false);
    assert.equal(e4.nextStatus.remaining, 0);

    // Cookie round-trip preserves state
    const setCookie = buildGuestQuotaSetCookie(e3.nextStatus, secret, false);
    assert.ok(setCookie.includes("HttpOnly"));
    assert.ok(setCookie.includes("SameSite=Lax"));
    const cookiePair = setCookie.split(";")[0];
    const reloaded = readGuestQuota(cookiePair, secret, 2000);
    assert.equal(reloaded.used, 3);
    assert.equal(reloaded.remaining, 0);
  });

  it("resets quota after window expires", () => {
    const expired = signPayload({ seen: ["a", "b", "c"], resetAt: 500 }, secret);
    const status = readGuestQuota(`ga_guest=${encodeURIComponent(expired)}`, secret, 1000);
    assert.equal(status.used, 0);
    assert.equal(status.remaining, 3);
  });
});

describe("turnstile (optional verifier)", () => {
  it("skips cleanly when TURNSTILE_SECRET_KEY is not configured", async () => {
    const prev = process.env.TURNSTILE_SECRET_KEY;
    delete process.env.TURNSTILE_SECRET_KEY;
    try {
      const res = await verifyTurnstileToken(undefined);
      assert.deepEqual(res, { ok: true, skipped: true });
    } finally {
      if (prev !== undefined) process.env.TURNSTILE_SECRET_KEY = prev;
    }
  });
});
