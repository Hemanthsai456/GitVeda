export interface RedisCacheClient {
  get: <T>(key: string) => Promise<T | null>;
  set: (key: string, value: unknown, opts: { px: number }) => Promise<unknown>;
}

interface ServerCacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_REDIS_TTL_MS = 15 * 60 * 1000; // 15 minutes
const DEFAULT_MAX_ENTRIES = 100;
let warnedRedisCache = false;

/**
 * Small bounded LRU-style in-memory L1 cache backed by Upstash Redis L2 when
 * configured. Strictly for PUBLIC, unauthenticated API responses (never store
 * responses built with a user-supplied token or key).
 */
export class PublicResponseCache {
  private readonly store = new Map<string, ServerCacheEntry<unknown>>();
  private readonly maxEntries: number;
  private readonly redisPrefix: string;

  constructor(maxEntries = DEFAULT_MAX_ENTRIES, redisPrefix = "gv:cache:") {
    this.maxEntries = maxEntries;
    this.redisPrefix = redisPrefix;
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

  async getAsync<T>(
    key: string,
    redis: RedisCacheClient | null = null,
    now = Date.now(),
  ): Promise<T | null> {
    const localHit = this.get<T>(key, now);
    if (localHit !== null) return localHit;

    if (!redis) return null;
    try {
      const remoteHit = await redis.get<T>(`${this.redisPrefix}${key}`);
      if (remoteHit === null || remoteHit === undefined) return null;
      this.set(key, remoteHit, DEFAULT_TTL_MS, now);
      return remoteHit;
    } catch (err) {
      if (!warnedRedisCache) {
        warnedRedisCache = true;
        console.warn("[cache] Redis get error; continuing with L1 memory cache:", err);
      }
      return null;
    }
  }

  async setAsync<T>(
    key: string,
    value: T,
    redis: RedisCacheClient | null = null,
    ttlMs = DEFAULT_REDIS_TTL_MS,
    now = Date.now(),
  ): Promise<void> {
    this.set(key, value, Math.min(ttlMs, DEFAULT_TTL_MS), now);
    if (!redis) return;
    try {
      await redis.set(`${this.redisPrefix}${key}`, value, { px: ttlMs });
    } catch (err) {
      if (!warnedRedisCache) {
        warnedRedisCache = true;
        console.warn("[cache] Redis set error; continuing with L1 memory cache:", err);
      }
    }
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

export const analyzePublicCache = new PublicResponseCache(100, "gv:cache:analyze:");
export const repoAuditPublicCache = new PublicResponseCache(150, "gv:cache:audit:");
