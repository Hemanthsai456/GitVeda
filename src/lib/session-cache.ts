const CACHE_PREFIX = "ga_cache_v1:";
const DEFAULT_TTL_MS = 15 * 60 * 1000; // 15 minutes per browser tab session

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export function getSessionCache<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry<T>;
    if (!entry || typeof entry.expiresAt !== "number" || Date.now() > entry.expiresAt) {
      window.sessionStorage.removeItem(`${CACHE_PREFIX}${key}`);
      return null;
    }
    return entry.value;
  } catch {
    return null;
  }
}

export function setSessionCache<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  if (typeof window === "undefined") return;
  try {
    const entry: CacheEntry<T> = { value, expiresAt: Date.now() + ttlMs };
    window.sessionStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function clearAllSessionCache(): void {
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
