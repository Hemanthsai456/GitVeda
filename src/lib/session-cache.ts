import { loadCookieConsent } from "./cookie-consent";

const CACHE_PREFIX = "ga_cache_v1:";
const DEFAULT_TTL_MS = 15 * 60 * 1000; // 15 minutes per browser tab session

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

// Primary in-memory cache (survives Next.js route changes even if sessionStorage
// hits quota limits on accounts with many repositories).
const memoryCache = new Map<string, CacheEntry<unknown>>();

export function getSessionCache<T>(key: string): T | null {
  const mem = memoryCache.get(key);
  if (mem) {
    if (Date.now() <= mem.expiresAt) return mem.value as T;
    memoryCache.delete(key);
  }

  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry<T>;
    if (!entry || typeof entry.expiresAt !== "number" || Date.now() > entry.expiresAt) {
      window.sessionStorage.removeItem(`${CACHE_PREFIX}${key}`);
      return null;
    }
    memoryCache.set(key, entry);
    return entry.value;
  } catch {
    return null;
  }
}

export function setSessionCache<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  const entry: CacheEntry<T> = { value, expiresAt: Date.now() + ttlMs };
  memoryCache.set(key, entry);

  if (typeof window === "undefined") return;
  const consent = loadCookieConsent();
  if (consent && !consent.performance) return;
  try {
    window.sessionStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore sessionStorage quota errors; memoryCache still serves the session.
  }
}

export function clearAllSessionCache(): void {
  memoryCache.clear();
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) keysToRemove.push(k);
    }
    for (const k of keysToRemove) window.sessionStorage.removeItem(k);
  } catch {
    // ignore
  }
}
