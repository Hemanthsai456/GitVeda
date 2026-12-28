import { NextResponse } from "next/server";
import { getAuthSession, isGitHubAuthConfigured } from "@/lib/auth";
import { readGuestQuota } from "@/lib/guest-quota";

export async function GET(request: Request) {
  const user = getAuthSession(request);
  const guest = readGuestQuota(request.headers.get("cookie"));

  return NextResponse.json({
    user,
    authConfigured: isGitHubAuthConfigured(),
    turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null,
    guest: {
      used: guest.used,
      limit: guest.limit,
      remaining: guest.remaining,
    },
  });
}
