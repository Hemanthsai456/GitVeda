interface ServerCacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_MAX_ENTRIES = 100;

/**
 * Small bounded LRU-style in-memory cache strictly for PUBLIC, unauthenticated
 * API responses (never store responses built with a user-supplied token or key).
 */
export class PublicResponseCache {
  private readonly store = new Map<string, ServerCacheEntry<unknown>>();
  private readonly maxEntries: number;

  constructor(maxEntries = DEFAULT_MAX_ENTRIES) {
    this.maxEntries = maxEntries;
  }

  get<T>(key: string, now = Date.now()): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (now > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    // Refresh insertion order (LRU touch)
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS, now = Date.now()): void {
    if (this.store.has(key)) this.store.delete(key);
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
    this.store.set(key, { value, expiresAt: now + ttlMs });
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

export const analyzePublicCache = new PublicResponseCache(100);
export const repoAuditPublicCache = new PublicResponseCache(150);
