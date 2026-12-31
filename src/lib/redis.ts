import { Redis } from "@upstash/redis";

let cachedClient: Redis | null = null;
let initialized = false;

export function isRedisConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
  );
}

/**
 * Lazy singleton Upstash Redis REST client.
 * Returns null cleanly when UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN
 * are unset so local dev, CI, and unit tests fall back to in-memory stores.
 */
export function getRedis(): Redis | null {
  if (initialized) return cachedClient;
  initialized = true;
  if (!isRedisConfigured()) {
    cachedClient = null;
    return null;
  }
  try {
    cachedClient = Redis.fromEnv();
  } catch (err) {
    console.warn("[redis] Failed to initialize Upstash Redis client; using in-memory fallback:", err);
    cachedClient = null;
  }
  return cachedClient;
}
