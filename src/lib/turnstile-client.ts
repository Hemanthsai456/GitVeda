export interface TurnstileRequirementInput {
  siteKey: string | null | undefined;
  isSignedIn: boolean;
  hasByoToken: boolean;
}

/**
 * Single source of truth for whether the client should acquire a
 * Cloudflare Turnstile token before calling POST /api/analyze.
 * Matches server rules in src/app/api/analyze/route.ts.
 */
export function shouldRequireTurnstile({
  siteKey,
  isSignedIn,
  hasByoToken,
}: TurnstileRequirementInput): boolean {
  if (!siteKey || !siteKey.trim()) return false;
  if (isSignedIn || hasByoToken) return false;
  return true;
}

// One-shot in-memory handoff so a token resolved on `/` can be reused
// immediately by `/overview` on client navigation without re-challenging.
let pendingToken: string | null = null;

export function setPendingTurnstileToken(token: string | null): void {
  const clean = token?.trim() || "";
  pendingToken = clean.length > 0 ? clean : null;
}

export function consumePendingTurnstileToken(): string | null {
  const token = pendingToken;
  pendingToken = null;
  return token;
}
