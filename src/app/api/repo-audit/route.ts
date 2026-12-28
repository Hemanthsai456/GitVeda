import { NextResponse } from "next/server";
import { GitHubApiError, inspectSingleRepo } from "@/lib/github";
import { validateRouteRepoName, validateRouteUsername } from "@/lib/routes";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      repo?: string;
      githubToken?: string;
      apiKey?: string;
    };

    const username = validateRouteUsername(body.username);
    if (!username) {
      return NextResponse.json({ error: "Invalid GitHub username." }, { status: 400 });
    }

    const repo = validateRouteRepoName(body.repo);
    if (!repo) {
      return NextResponse.json({ error: "Invalid repository name." }, { status: 400 });
    }

    const geminiApiKey = body.apiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || "";
    const result = await inspectSingleRepo(username, repo, {
      userToken: body.githubToken,
      geminiApiKey,
    });

    return NextResponse.json({
      ...result,
      auditedAt: new Date().toISOString(),
    });
  } catch (err) {
    const status = err instanceof GitHubApiError ? err.status : 500;
    const message =
      err instanceof Error ? err.message : "Could not audit repository.";
    console.error("[repo-audit] Failed:", message);
    return NextResponse.json({ error: message }, { status });
  }
}
