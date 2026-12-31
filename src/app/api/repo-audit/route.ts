import { NextResponse } from "next/server";
import { GitHubApiError, inspectSingleRepo } from "@/lib/github";
import { validateRouteRepoName, validateRouteUsername } from "@/lib/routes";
import { getAuthSession, isGitHubAuthConfigured } from "@/lib/auth";
import {
  buildGuestQuotaSetCookie,
  evaluateGuestSearch,
  readGuestQuota,
} from "@/lib/guest-quota";
import { checkRateLimit, getClientIp, guardApiRequest } from "@/lib/security";
import { repoAuditPublicCache } from "@/lib/server-cache";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { parseRepoAuditRequestBody } from "@/lib/request-validation";
import {
  shouldBypassServerCache,
  shouldCacheRepoAudit,
} from "@/lib/cache-policy";

export async function POST(request: Request) {
  const { blockedResponse, headers } = guardApiRequest(request, {
    name: "repo-audit",
    limit: 30,
    windowMs: 10 * 60 * 1000,
  });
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

    const validated = parseRepoAuditRequestBody(rawBody);
    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.error },
        { status: 400, headers },
      );
    }
    const body = validated.data;

    const username = validateRouteUsername(body.username);
    if (!username) {
      return NextResponse.json({ error: "Invalid GitHub username." }, { status: 400, headers });
    }

    const repo = validateRouteRepoName(body.repo);
    if (!repo) {
      return NextResponse.json({ error: "Invalid repository name." }, { status: 400, headers });
    }

    const userApiKey = body.apiKey?.trim() || "";
    const userToken = body.githubToken?.trim() || "";
    const hasByoGitHubToken = userToken.length > 0;
    const session = getAuthSession(request);
    let nextGuestCookie: string | null = null;
    let guestInfo: { used: number; limit: number; remaining: number } | null = null;

    if (session) {
      const userRl = checkRateLimit(`repo-audit:user:${session.id}`, 40, 10 * 60 * 1000);
      if (!userRl.allowed) {
        return NextResponse.json(
          { error: `Rate limit reached. Please wait ${userRl.retryAfterSeconds}s and try again.` },
          {
            status: 429,
            headers: {
              ...headers,
              "Retry-After": String(userRl.retryAfterSeconds),
            },
          },
        );
      }
    } else if (!hasByoGitHubToken) {
      const turnstile = await verifyTurnstileToken(undefined, getClientIp(request));
      if (!turnstile.ok) {
        return NextResponse.json(
          { error: "Bot verification failed. Please refresh and try again." },
          { status: 403, headers },
        );
      }

      const guestStatus = readGuestQuota(request.headers.get("cookie"));
      const evaluation = evaluateGuestSearch(guestStatus, username);
      if (!evaluation.allowed) {
        return NextResponse.json(
          {
            error: "You've used your 3 free guest profile allowances. Sign in with GitHub (read:user only) to continue, or add your own GitHub token in Settings.",
            code: "GUEST_LIMIT_REACHED",
            authConfigured: isGitHubAuthConfigured(),
            guest: {
              used: guestStatus.used,
              limit: guestStatus.limit,
              remaining: 0,
            },
          },
          { status: 403, headers },
        );
      }
      if (evaluation.nextStatus.used !== guestStatus.used) {
        nextGuestCookie = buildGuestQuotaSetCookie(evaluation.nextStatus);
      }
      guestInfo = {
        used: evaluation.nextStatus.used,
        limit: evaluation.nextStatus.limit,
        remaining: evaluation.nextStatus.remaining,
      };
    }

    const isPublicCacheable = !userApiKey && !userToken;
    const allowBypass = shouldBypassServerCache({
      refreshRequested: body.refresh === true,
      isSignedIn: Boolean(session),
      hasByoGitHubToken,
    });
    const cacheKey = `repo-audit:${username.toLowerCase()}/${repo.toLowerCase()}`;

    if (isPublicCacheable && !allowBypass) {
      const cached = repoAuditPublicCache.get<Record<string, unknown>>(cacheKey);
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

    const geminiApiKey = userApiKey || process.env.GEMINI_API_KEY?.trim() || "";
    const result = await inspectSingleRepo(username, repo, {
      userToken,
      geminiApiKey,
    });

    const payload = {
      ...result,
      auditedAt: new Date().toISOString(),
    };

    const canStoreCache = shouldCacheRepoAudit({
      isPublicCacheable,
      rateLimited: result.rateLimited,
    });
    if (canStoreCache) {
      repoAuditPublicCache.set(cacheKey, payload);
    }

    const res = NextResponse.json(payload, {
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
    console.error("[repo-audit] Unexpected error:", err);
    return NextResponse.json(
      { error: "Could not audit repository." },
      { status: 500, headers },
    );
  }
}
