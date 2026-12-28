import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { buildOAuthStateSetCookie, isGitHubAuthConfigured } from "@/lib/auth";

function safeReturnTo(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return "/";
  }
  return raw;
}

export async function GET(request: Request) {
  if (!isGitHubAuthConfigured()) {
    return NextResponse.json(
      { error: "GitHub Sign-In is not configured yet on this server." },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  const returnTo = safeReturnTo(url.searchParams.get("returnTo"));
  const state = randomBytes(24).toString("hex");
  const redirectUri = `${url.origin}/api/auth/callback/github`;

  const ghAuthUrl = new URL("https://github.com/login/oauth/authorize");
  ghAuthUrl.searchParams.set("client_id", process.env.AUTH_GITHUB_ID!.trim());
  ghAuthUrl.searchParams.set("redirect_uri", redirectUri);
  // Minimal read-only identity scope: zero private repo access, zero write access.
  ghAuthUrl.searchParams.set("scope", "read:user");
  ghAuthUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(ghAuthUrl.toString());
  response.headers.append("Set-Cookie", buildOAuthStateSetCookie(state, returnTo));
  return response;
}
