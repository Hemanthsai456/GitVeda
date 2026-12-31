export interface RedisRateLimitClient {
  incr: (key: string) => Promise<number>;
  pexpire: (key: string, milliseconds: number) => Promise<number>;
  pttl: (key: string) => Promise<number>;
}

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;
let warnedRedisRateLimit = false;

export interface RateLimitConfig {
  /** Unique route identifier (e.g. "analyze", "repo-audit", "ideas") */
  name: string;
  /** Maximum requests allowed within windowMs */
  limit: number;
  /** Rolling window duration in milliseconds */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  return "local";
}

/**
 * In-memory sliding-window rate limiter.
 * Protects single-instance and per-lambda API routes with zero external dependencies.
 * For multi-region persistence at high traffic, back this with Upstash Redis / KV.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  // Periodic memory guard to prevent unbounded bucket growth.
  if (buckets.size > MAX_BUCKETS) {
    const cutoff = now - windowMs;
    for (const [k, b] of buckets.entries()) {
      const fresh = b.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) buckets.delete(k);
      else b.timestamps = fresh;
    }
  }

  const bucket = buckets.get(key) ?? { timestamps: [] };
  const cutoff = now - windowMs;
  const fresh = bucket.timestamps.filter((t) => t > cutoff);

  if (fresh.length >= limit) {
    const oldest = fresh[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    bucket.timestamps = fresh;
    buckets.set(key, bucket);
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  fresh.push(now);
  bucket.timestamps = fresh;
  buckets.set(key, bucket);

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - fresh.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitBuckets(): void {
  buckets.clear();
}

/**
 * Distributed rate limiter backed by Upstash Redis when configured,
 * with automatic fallback to the in-memory sliding window limiter.
 */
export async function checkRateLimitAsync(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
  redis: RedisRateLimitClient | null = null,
): Promise<RateLimitResult> {
  if (!redis) {
    return checkRateLimit(key, limit, windowMs, now);
  }

  const windowBucket = Math.floor(now / windowMs);
  const redisKey = `gv:rl:${key}:${windowBucket}`;
  try {
    const count = await redis.incr(redisKey);
    if (count === 1) {
      await redis.pexpire(redisKey, windowMs);
    }
    if (count > limit) {
      const pttl = await redis.pttl(redisKey);
      const retryAfterSeconds =
        pttl > 0 ? Math.max(1, Math.ceil(pttl / 1000)) : Math.max(1, Math.ceil(windowMs / 1000));
      return {
        allowed: false,
        limit,
        remaining: 0,
        retryAfterSeconds,
      };
    }
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: 0,
    };
  } catch (err) {
    if (!warnedRedisRateLimit) {
      warnedRedisRateLimit = true;
      console.warn("[security] Redis rate limit error; falling back to in-memory:", err);
    }
    return checkRateLimit(key, limit, windowMs, now);
  }
}

/**
 * Rejects cross-origin POST requests from unexpected third-party domains.
 * Allows requests with matching Host header or explicit ALLOWED_ORIGINS entries.
 */
export function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // Same-origin navigations or non-browser CLI checks

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }

  const host = request.headers.get("host")?.toLowerCase();
  if (host && originHost === host) return true;

  const extra = process.env.ALLOWED_ORIGINS;
  if (extra) {
    const allowed = extra
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (allowed.includes(origin.toLowerCase()) || allowed.includes(originHost)) {
      return true;
    }
  }

  return false;
}

export function guardApiRequest(
  request: Request,
  config: RateLimitConfig,
): { blockedResponse: Response | null; headers: Record<string, string> } {
  if (!isAllowedOrigin(request)) {
    return {
      blockedResponse: Response.json(
        { error: "Cross-origin requests are not permitted." },
        { status: 403 },
      ),
      headers: {},
    };
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`${config.name}:${ip}`, config.limit, config.windowMs);
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(rl.limit),
    "X-RateLimit-Remaining": String(rl.remaining),
  };

  if (!rl.allowed) {
    headers["Retry-After"] = String(rl.retryAfterSeconds);
    return {
      blockedResponse: Response.json(
        {
          error: `Too many requests. Please wait ${rl.retryAfterSeconds}s and try again.`,
        },
        { status: 429, headers },
      ),
      headers,
    };
  }

  return { blockedResponse: null, headers };
}

export async function guardApiRequestAsync(
  request: Request,
  config: RateLimitConfig,
  redis: RedisRateLimitClient | null = null,
): Promise<{ blockedResponse: Response | null; headers: Record<string, string> }> {
  if (!isAllowedOrigin(request)) {
    return {
      blockedResponse: Response.json(
        { error: "Cross-origin requests are not permitted." },
        { status: 403 },
      ),
      headers: {},
    };
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimitAsync(`${config.name}:${ip}`, config.limit, config.windowMs, Date.now(), redis);
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(rl.limit),
    "X-RateLimit-Remaining": String(rl.remaining),
  };

  if (!rl.allowed) {
    headers["Retry-After"] = String(rl.retryAfterSeconds);
    return {
      blockedResponse: Response.json(
        {
          error: `Too many requests. Please wait ${rl.retryAfterSeconds}s and try again.`,
        },
        { status: 429, headers },
      ),
      headers,
    };
  }

  return { blockedResponse: null, headers };
}
