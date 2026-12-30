import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const GUEST_FREE_SEARCHES = 3;
export const GUEST_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
export const GUEST_COOKIE_NAME = "ga_guest";

export interface GuestQuotaState {
  /** Normalized lowercase usernames already counted within the current window */
  seen: string[];
  resetAt: number;
}

export interface GuestQuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  resetAt: number;
  seen: string[];
}

// Ephemeral fallback strictly for local dev when AUTH_SECRET is not set.
let devFallbackSecret: string | null = null;
let warnedMissingSecret = false;

export function getSigningSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production" && !warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[auth] AUTH_SECRET is not set in production. Signed cookies will reset across cold starts; set AUTH_SECRET in your environment variables.",
    );
  }
  if (!devFallbackSecret) {
    devFallbackSecret = randomBytes(32).toString("hex");
  }
  return devFallbackSecret;
}

export function parseCookieHeader(header: string | null): Record<string, string> {
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      // Skip malformed percent-encoded cookie values instead of throwing URIError (500).
    }
  }
  return cookies;
}

export function signPayload<T>(payload: T, secret: string): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifySignedPayload<T>(raw: string | undefined, secret: string): T | null {
  if (!raw) return null;
  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0) return null;
  const data = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!data || !sig) return null;

  const expected = createHmac("sha256", secret).update(data).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function readGuestQuota(
  cookieHeader: string | null,
  secret = getSigningSecret(),
  now = Date.now(),
): GuestQuotaStatus {
  const cookies = parseCookieHeader(cookieHeader);
  const parsed = verifySignedPayload<GuestQuotaState>(cookies[GUEST_COOKIE_NAME], secret);

  if (!parsed || typeof parsed.resetAt !== "number" || now >= parsed.resetAt || !Array.isArray(parsed.seen)) {
    return {
      used: 0,
      limit: GUEST_FREE_SEARCHES,
      remaining: GUEST_FREE_SEARCHES,
      resetAt: now + GUEST_WINDOW_MS,
      seen: [],
    };
  }

  const uniqueSeen = Array.from(
    new Set(parsed.seen.filter((s) => typeof s === "string" && s.length > 0).map((s) => s.toLowerCase())),
  ).slice(0, GUEST_FREE_SEARCHES + 5);

  return {
    used: Math.min(GUEST_FREE_SEARCHES, uniqueSeen.length),
    limit: GUEST_FREE_SEARCHES,
    remaining: Math.max(0, GUEST_FREE_SEARCHES - uniqueSeen.length),
    resetAt: parsed.resetAt,
    seen: uniqueSeen,
  };
}

export function evaluateGuestSearch(
  status: GuestQuotaStatus,
  username: string,
): { allowed: boolean; nextStatus: GuestQuotaStatus } {
  const normalized = username.trim().toLowerCase();
  if (status.seen.includes(normalized)) {
    return { allowed: true, nextStatus: status };
  }
  if (status.seen.length >= status.limit) {
    return { allowed: false, nextStatus: status };
  }
  const nextSeen = [...status.seen, normalized];
  return {
    allowed: true,
    nextStatus: {
      ...status,
      seen: nextSeen,
      used: nextSeen.length,
      remaining: Math.max(0, status.limit - nextSeen.length),
    },
  };
}

export function buildGuestQuotaSetCookie(
  status: GuestQuotaStatus,
  secret = getSigningSecret(),
  isProd = process.env.NODE_ENV === "production",
): string {
  const token = signPayload<GuestQuotaState>(
    { seen: status.seen, resetAt: status.resetAt },
    secret,
  );
  const maxAge = Math.max(60, Math.ceil((status.resetAt - Date.now()) / 1000));
  return `${GUEST_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${isProd ? "; Secure" : ""}`;
}
