import { NextResponse } from "next/server";
import {
  buildClearOAuthStateSetCookie,
  buildSessionSetCookie,
  isGitHubAuthConfigured,
  readOAuthStateCookie,
} from "@/lib/auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const saved = readOAuthStateCookie(request);

  const redirectError = (reason: string) => {
    const res = NextResponse.redirect(`${url.origin}/?authError=${encodeURIComponent(reason)}`);
    res.headers.append("Set-Cookie", buildClearOAuthStateSetCookie());
    return res;
  };

  if (!isGitHubAuthConfigured()) {
    return redirectError("not_configured");
  }
  if (!code || !state || !saved || state !== saved.state) {
    return redirectError("invalid_state");
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: process.env.AUTH_GITHUB_ID!.trim(),
        client_secret: process.env.AUTH_GITHUB_SECRET!.trim(),
        code,
        redirect_uri: `${url.origin}/api/auth/callback/github`,
      }),
    });
    if (!tokenRes.ok) return redirectError("token_exchange_failed");

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) return redirectError("missing_token");

    // Fetch only basic identity; discard the OAuth access token immediately.
    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${tokenJson.access_token}`,
        "User-Agent": "GitVeda",
      },
    });
    if (!userRes.ok) return redirectError("user_fetch_failed");

    const ghUser = (await userRes.json()) as {
      id?: number;
      login?: string;
      name?: string | null;
      avatar_url?: string;
    };
    if (!ghUser.id || !ghUser.login) return redirectError("invalid_user");

    const rawReturnTo = saved.returnTo;
    const destination =
      rawReturnTo &&
      rawReturnTo.startsWith("/") &&
      !rawReturnTo.startsWith("//") &&
      !rawReturnTo.includes("\\")
        ? rawReturnTo
        : "/";
    const response = NextResponse.redirect(`${url.origin}${destination}`);
    response.headers.append("Set-Cookie", buildClearOAuthStateSetCookie());
    response.headers.append(
      "Set-Cookie",
      buildSessionSetCookie({
        id: ghUser.id,
        login: ghUser.login,
        name: ghUser.name ?? null,
        avatarUrl: ghUser.avatar_url ?? "",
      }),
    );
    return response;
  } catch {
    return redirectError("oauth_error");
  }
}
