export interface ClientSessionResponse {
  user: {
    id: number;
    login: string;
    name: string | null;
    avatarUrl: string;
  } | null;
  authConfigured: boolean;
  turnstileSiteKey: string | null;
  guest?: {
    used: number;
    limit: number;
    remaining: number;
  };
}

const SESSION_CACHE_TTL_MS = 30_000;
let cachedSession: { data: ClientSessionResponse; expiresAt: number } | null = null;
let inFlightPromise: Promise<ClientSessionResponse | null> | null = null;

/**
 * Shared client helper deduplicating concurrent GET /api/auth/session requests
 * (e.g. when Navbar and HomePage/ProfileDashboard mount at the same time).
 */
export async function fetchAuthSession(force = false): Promise<ClientSessionResponse | null> {
  if (!force && cachedSession && Date.now() <= cachedSession.expiresAt) {
    return cachedSession.data;
  }
  if (!force && inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = fetch("/api/auth/session")
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as ClientSessionResponse;
      cachedSession = { data, expiresAt: Date.now() + SESSION_CACHE_TTL_MS };
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inFlightPromise = null;
    });

  return inFlightPromise;
}

export function invalidateAuthSessionCache(): void {
  cachedSession = null;
  inFlightPromise = null;
}
