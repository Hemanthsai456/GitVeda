import { NextResponse } from "next/server";
import { fetchGitHubData, GitHubApiError, parseGithubUrl } from "@/lib/github";
import { computeGitScore, computeRecruiterScore } from "@/lib/git-score";
import { runGeminiAnalysis } from "@/lib/gemini";
import { getAuthSession, isGitHubAuthConfigured } from "@/lib/auth";
import {
  buildGuestQuotaSetCookie,
  evaluateGuestIpQuota,
  evaluateGuestSearch,
  readGuestQuota,
} from "@/lib/guest-quota";
import { checkRateLimitAsync, getClientIp, guardApiRequestAsync } from "@/lib/security";
import { analyzePublicCache } from "@/lib/server-cache";
import { getRedis } from "@/lib/redis";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { parseAnalyzeRequestBody } from "@/lib/request-validation";
import {
  shouldBypassServerCache,
  shouldCacheAnalyzeReport,
} from "@/lib/cache-policy";
import type { FullReport } from "@/lib/types";

export async function POST(request: Request) {
  const redis = getRedis();
  const { blockedResponse, headers } = await guardApiRequestAsync(request, {
    name: "analyze",
    limit: 15,
    windowMs: 10 * 60 * 1000,
  }, redis);
  if (blockedResponse) return blockedResponse;

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers },
      );
    }

    const validated = parseAnalyzeRequestBody(rawBody);
    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.error },
        { status: 400, headers },
      );
    }
    const body = validated.data;

    const parsed = parseGithubUrl(body.input);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400, headers });
    }

    const userApiKey = body.apiKey?.trim() || "";
    const userToken = body.githubToken?.trim() || "";
    const hasByoGitHubToken = userToken.length > 0;
    const session = getAuthSession(request);
    let nextGuestCookie: string | null = null;
    let guestInfo: { used: number; limit: number; remaining: number } | null = null;

    if (session) {
      // Signed-in GitHub user: higher per-user rate limit, no guest search cap.
      const userRl = await checkRateLimitAsync(`analyze:user:${session.id}`, 20, 10 * 60 * 1000, Date.now(), redis);
      if (!userRl.allowed) {
        return NextResponse.json(
          { error: `Rate limit reached. Please wait ${userRl.retryAfterSeconds}s and try again.` },
          {
            status: 429,
            headers: {
              ...headers,
              "Retry-After": String(userRl.retryAfterSeconds),
              "X-RateLimit-Limit": String(userRl.limit),
              "X-RateLimit-Remaining": "0",
            },
          },
        );
      }
    } else if (!hasByoGitHubToken) {
      // Optional Cloudflare Turnstile verification (skipped when TURNSTILE_SECRET_KEY is unset).
      const turnstile = await verifyTurnstileToken(body.turnstileToken, getClientIp(request));
      if (!turnstile.ok) {
        return NextResponse.json(
          { error: "Bot verification failed. Please refresh and try again." },
          { status: 403, headers },
        );
      }

      // Guest browser allowance: 3 free unique profile searches per 24h
      // (signed HttpOnly cookie + shared Upstash Redis IP counter when configured).
      const clientIp = getClientIp(request);
      const guestStatus = readGuestQuota(request.headers.get("cookie"));
      const evaluation = evaluateGuestSearch(guestStatus, parsed.username);
      const ipQuota = evaluation.allowed
        ? await evaluateGuestIpQuota(clientIp, parsed.username, guestStatus.limit, undefined, redis)
        : { allowed: false, used: guestStatus.limit, limit: guestStatus.limit, remaining: 0 };

      if (!evaluation.allowed || !ipQuota.allowed) {
        return NextResponse.json(
          {
            error: "You've used your 3 free guest searches. Sign in with GitHub (read:user only) to continue, or add your own GitHub token in Settings.",
            code: "GUEST_LIMIT_REACHED",
            authConfigured: isGitHubAuthConfigured(),
            guest: {
              used: Math.max(guestStatus.used, ipQuota.used),
              limit: guestStatus.limit,
              remaining: 0,
            },
          },
          { status: 403, headers },
        );
      }
      nextGuestCookie = buildGuestQuotaSetCookie(evaluation.nextStatus);
      const effectiveRemaining = Math.min(evaluation.nextStatus.remaining, ipQuota.remaining);
      guestInfo = {
        used: guestStatus.limit - effectiveRemaining,
        limit: evaluation.nextStatus.limit,
        remaining: effectiveRemaining,
      };
    }

    const isPublicCacheable = !userApiKey && !userToken && body.deepScanAllRepos !== true;
    const allowBypass = shouldBypassServerCache({
      refreshRequested: body.refresh === true,
      isSignedIn: Boolean(session),
      hasByoGitHubToken,
    });
    if (allowBypass && session && !hasByoGitHubToken) {
      const refreshRl = await checkRateLimitAsync(`analyze-refresh:${session.id}`, 3, 5 * 60 * 1000, Date.now(), redis);
      if (!refreshRl.allowed) {
        return NextResponse.json(
          {
            error: `Please wait ${refreshRl.retryAfterSeconds}s before refreshing again.`,
          },
          {
            status: 429,
            headers: {
              ...headers,
              "Retry-After": String(refreshRl.retryAfterSeconds),
            },
          },
        );
      }
    }
    const cacheKey = `analyze:${parsed.username.toLowerCase()}`;

    if (isPublicCacheable && !allowBypass) {
      const cached = await analyzePublicCache.getAsync<FullReport>(cacheKey, redis);
      if (cached) {
        const res = NextResponse.json(cached, {
          headers: {
            ...headers,
            "X-Cache": "HIT",
            ...(guestInfo ? { "X-Guest-Remaining": String(guestInfo.remaining) } : {}),
          },
        });
        if (nextGuestCookie) res.headers.append("Set-Cookie", nextGuestCookie);
        return res;
      }
    }

    const key = userApiKey || process.env.GEMINI_API_KEY?.trim() || "";

    const github = await fetchGitHubData(parsed.username, {
      userToken: body.githubToken,
      includePrivateAggregate: body.includePrivateAggregate === true,
      geminiApiKey: key,
      // Strict guard: all-repo deep scan requires a user-supplied personal GitHub token.
      deepScanAllRepos: Boolean(body.githubToken?.trim()) && body.deepScanAllRepos === true,
    });
    const gitScore = computeGitScore(github);
    const recruiterScore = computeRecruiterScore(github);

    let ai = null;
    let aiError: string | undefined;

    if (!key) {
      aiError =
        "Showing deterministic evidence only. Add a Gemini API key in Settings to unlock the optional AI summary.";
    } else {
      try {
        ai = await runGeminiAnalysis(github, key, recruiterScore);
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        console.error("[analyze] Gemini analysis failed:", raw);
        if (/\(503\)|\(429\)|UNAVAILABLE|RESOURCE_EXHAUSTED/i.test(raw)) {
          aiError =
            "The AI summary service is temporarily busy. Showing full deterministic evidence instead - please try again shortly.";
        } else if (/\(401\)|\(403\)|UNAUTHENTICATED|PERMISSION_DENIED/i.test(raw)) {
          aiError =
            "The AI summary is currently unavailable due to an API configuration issue. Showing full deterministic evidence instead.";
        } else {
          aiError =
            "The AI summary could not be generated right now. Showing full deterministic evidence instead.";
        }
      }
    }

    const report: FullReport = {
      github,
      gitScore,
      recruiterScore,
      ai,
      aiError,
      analyzedAt: new Date().toISOString(),
    };

    const canStoreCache = shouldCacheAnalyzeReport({
      isPublicCacheable,
      rateLimitedPartial: github.analysisMeta?.rateLimitedPartial,
      searchSucceeded: github.collaboration?.searchSucceeded,
    });
    if (canStoreCache) {
      await analyzePublicCache.setAsync(cacheKey, report, redis);
    }

    const res = NextResponse.json(report, {
      headers: {
        ...headers,
        "X-Cache": canStoreCache ? "MISS" : isPublicCacheable ? "SKIP-PARTIAL" : "BYPASS",
        ...(guestInfo ? { "X-Guest-Remaining": String(guestInfo.remaining) } : {}),
      },
    });
    if (nextGuestCookie) res.headers.append("Set-Cookie", nextGuestCookie);
    return res;
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers });
    }
    console.error("[analyze] Unexpected error:", err);
    return NextResponse.json(
      { error: "Unexpected error analyzing profile." },
      { status: 500, headers },
    );
  }
}
