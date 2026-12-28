import {
  getSigningSecret,
  parseCookieHeader,
  signPayload,
  verifySignedPayload,
} from "./guest-quota";

export const AUTH_SESSION_COOKIE = "ga_session";
export const AUTH_STATE_COOKIE = "ga_oauth_state";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AuthUser {
  id: number;
  login: string;
  name: string | null;
  avatarUrl: string;
}

interface SessionPayload {
  user: AuthUser;
  exp: number;
}

export function isGitHubAuthConfigured(): boolean {
  return Boolean(
    process.env.AUTH_GITHUB_ID?.trim() && process.env.AUTH_GITHUB_SECRET?.trim(),
  );
}

export function getAuthSession(request: Request): AuthUser | null {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const parsed = verifySignedPayload<SessionPayload>(
    cookies[AUTH_SESSION_COOKIE],
    getSigningSecret(),
  );
  if (!parsed || !parsed.user || typeof parsed.exp !== "number") return null;
  if (Date.now() > parsed.exp) return null;
  return parsed.user;
}

export function buildSessionSetCookie(
  user: AuthUser,
  isProd = process.env.NODE_ENV === "production",
): string {
  const token = signPayload<SessionPayload>(
    { user, exp: Date.now() + SESSION_TTL_MS },
    getSigningSecret(),
  );
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${AUTH_SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${isProd ? "; Secure" : ""}`;
}

export function buildClearSessionSetCookie(
  isProd = process.env.NODE_ENV === "production",
): string {
  return `${AUTH_SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${isProd ? "; Secure" : ""}`;
}

export function buildOAuthStateSetCookie(
  state: string,
  returnTo: string,
  isProd = process.env.NODE_ENV === "production",
): string {
  const token = signPayload({ state, returnTo, exp: Date.now() + 10 * 60 * 1000 }, getSigningSecret());
  return `${AUTH_STATE_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600${isProd ? "; Secure" : ""}`;
}

export function readOAuthStateCookie(
  request: Request,
): { state: string; returnTo: string } | null {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const parsed = verifySignedPayload<{ state: string; returnTo: string; exp: number }>(
    cookies[AUTH_STATE_COOKIE],
    getSigningSecret(),
  );
  if (!parsed || Date.now() > parsed.exp) return null;
  return { state: parsed.state, returnTo: parsed.returnTo };
}

export function buildClearOAuthStateSetCookie(
  isProd = process.env.NODE_ENV === "production",
): string {
  return `${AUTH_STATE_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${isProd ? "; Secure" : ""}`;
}
