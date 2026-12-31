import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { parseGithubUrl } from "../src/lib/github-url.ts";
import {
  fetchAuthSession,
  invalidateAuthSessionCache,
} from "../src/lib/auth-client.ts";
import {
  clearActiveProfile,
  getActiveProfile,
  setActiveRepo,
  setActiveUsername,
} from "../src/lib/active-profile.ts";
import {
  consumePendingTurnstileToken,
  setPendingTurnstileToken,
  shouldRequireTurnstile,
} from "../src/lib/turnstile-client.ts";

describe("Phase 1 & 4: parseGithubUrl", () => {
  it("accepts clean usernames, @mentions, and github.com profile URLs", () => {
    assert.deepEqual(parseGithubUrl("octocat"), { ok: true, username: "octocat" });
    assert.deepEqual(parseGithubUrl("  @Hemanthsai456  "), {
      ok: true,
      username: "Hemanthsai456",
    });
    assert.deepEqual(parseGithubUrl("https://github.com/shadcn/"), {
      ok: true,
      username: "shadcn",
    });
    assert.deepEqual(parseGithubUrl("www.github.com/leerob?tab=repositories"), {
      ok: true,
      username: "leerob",
    });
  });

  it("rejects empty, reserved, non-GitHub, oversized, and invalid inputs", () => {
    assert.equal(parseGithubUrl("").ok, false);
    assert.equal(parseGithubUrl("   ").ok, false);
    assert.equal(parseGithubUrl("https://gitlab.com/octocat").ok, false);
    assert.equal(parseGithubUrl("https://github.com/").ok, false);
    assert.equal(parseGithubUrl("settings").ok, false);
    assert.equal(parseGithubUrl("pricing").ok, false);
    assert.equal(parseGithubUrl("a".repeat(40)).ok, false);
    assert.equal(parseGithubUrl("bad--name").ok, false);
    assert.equal(parseGithubUrl("-leading").ok, false);
  });
});

describe("Phase 3.5: fetchAuthSession deduplication & caching", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    invalidateAuthSessionCache();
    globalThis.fetch = originalFetch;
  });

  it("deduplicates concurrent calls into a single network request and respects invalidation", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 15));
      return new Response(
        JSON.stringify({
          user: { id: 1, login: "octocat", name: "Octo", avatarUrl: "https://example.com/a.png" },
          authConfigured: true,
          turnstileSiteKey: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;

    const [a, b, c] = await Promise.all([
      fetchAuthSession(),
      fetchAuthSession(),
      fetchAuthSession(),
    ]);

    assert.equal(calls, 1, "Concurrent calls should coalesce into 1 fetch");
    assert.equal(a?.user?.login, "octocat");
    assert.deepEqual(a, b);
    assert.deepEqual(b, c);

    // Subsequent call within TTL uses cache
    const d = await fetchAuthSession();
    assert.equal(calls, 1);
    assert.equal(d?.user?.login, "octocat");

    // Invalidation forces fresh fetch
    invalidateAuthSessionCache();
    await fetchAuthSession();
    assert.equal(calls, 2);

    globalThis.fetch = originalFetch;
  });

  it("returns null gracefully when fetch throws or returns non-OK", async () => {
    globalThis.fetch = (async () => new Response(null, { status: 500 })) as typeof fetch;
    const res = await fetchAuthSession();
    assert.equal(res, null);
    globalThis.fetch = originalFetch;
  });
});

describe("Phase 4: active-profile memory store", () => {
  beforeEach(() => {
    clearActiveProfile();
  });

  it("stores, updates, and clears active username and repo cleanly", () => {
    assert.equal(getActiveProfile(), null);

    setActiveUsername("  octocat  ");
    assert.deepEqual(getActiveProfile(), { username: "octocat" });

    setActiveRepo("octocat", "Hello-World");
    assert.deepEqual(getActiveProfile(), {
      username: "octocat",
      repoName: "Hello-World",
    });

    // Setting a new username clears stale repoName
    setActiveUsername("shadcn");
    assert.deepEqual(getActiveProfile(), { username: "shadcn" });

    clearActiveProfile();
    assert.equal(getActiveProfile(), null);
  });
});

describe("Phase 6.1: turnstile-client helpers", () => {
  it("requires Turnstile only for guests when a site key is configured", () => {
    assert.equal(
      shouldRequireTurnstile({ siteKey: null, isSignedIn: false, hasByoToken: false }),
      false,
    );
    assert.equal(
      shouldRequireTurnstile({ siteKey: "   ", isSignedIn: false, hasByoToken: false }),
      false,
    );
    assert.equal(
      shouldRequireTurnstile({ siteKey: "pk_test_123", isSignedIn: true, hasByoToken: false }),
      false,
    );
    assert.equal(
      shouldRequireTurnstile({ siteKey: "pk_test_123", isSignedIn: false, hasByoToken: true }),
      false,
    );
    assert.equal(
      shouldRequireTurnstile({ siteKey: "pk_test_123", isSignedIn: false, hasByoToken: false }),
      true,
    );
  });

  it("hands off a single-use pending token and clears it on consume", () => {
    setPendingTurnstileToken("  tok_abc123  ");
    assert.equal(consumePendingTurnstileToken(), "tok_abc123");
    assert.equal(consumePendingTurnstileToken(), null);

    setPendingTurnstileToken("   ");
    assert.equal(consumePendingTurnstileToken(), null);
  });
});
