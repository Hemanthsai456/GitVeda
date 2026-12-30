import { NextResponse } from "next/server";
import { GitHubApiError, inspectSingleRepo } from "@/lib/github";
import { validateRouteRepoName, validateRouteUsername } from "@/lib/routes";
import { guardApiRequest } from "@/lib/security";
import { repoAuditPublicCache } from "@/lib/server-cache";
import { parseRepoAuditRequestBody } from "@/lib/request-validation";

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
    const isPublicCacheable = !userApiKey && !userToken;
    const cacheKey = `repo-audit:${username.toLowerCase()}/${repo.toLowerCase()}`;

    if (isPublicCacheable && body.refresh !== true) {
      const cached = repoAuditPublicCache.get<Record<string, unknown>>(cacheKey);
      if (cached) {
        return NextResponse.json(cached, {
          headers: { ...headers, "X-Cache": "HIT" },
        });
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

    if (isPublicCacheable) {
      repoAuditPublicCache.set(cacheKey, payload);
    }

    return NextResponse.json(payload, {
      headers: { ...headers, "X-Cache": isPublicCacheable ? "MISS" : "BYPASS" },
    });
  } catch (err) {
    const status = err instanceof GitHubApiError ? err.status : 500;
    const message =
      err instanceof Error ? err.message : "Could not audit repository.";
    console.error("[repo-audit] Failed:", message);
    return NextResponse.json({ error: message }, { status, headers });
  }
}
