/**
 * Token Bucket Rate Limiter
 * In-memory with automatic cleanup - suitable for Vercel serverless
 * For production scale, replace with Redis (Upstash, Vercel KV)
 */

interface RateLimitEntry {
  tokens: number;
  lastRefill: number;
  requestCount: number;
  blockedUntil?: number;
}

const buckets = new Map<string, RateLimitEntry>();
const CLEANUP_INTERVAL = 60_000; // 1 minute
const MAX_ENTRIES = 10_000;

// Cleanup old entries periodically
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    let cleaned = 0;
    for (const [key, entry] of buckets.entries()) {
      // Remove entries older than 1 hour with no recent activity
      if (now - entry.lastRefill > 3_600_000 && !entry.blockedUntil) {
        buckets.delete(key);
        cleaned++;
      }
    }
    // Prevent memory exhaustion
    if (buckets.size > MAX_ENTRIES) {
      const entries = Array.from(buckets.entries());
      entries.sort((a, b) => a[1].lastRefill - b[1].lastRefill);
      const toDelete = entries.slice(0, entries.length - MAX_ENTRIES);
      for (const [key] of toDelete) buckets.delete(key);
    }
    if (cleaned > 0) {
      console.log(`[rateLimit] Cleaned ${cleaned} stale entries, ${buckets.size} remaining`);
    }
  }, CLEANUP_INTERVAL);
}

export interface RateLimitConfig {
  /** Maximum requests allowed in the window */
  maxRequests: number;
  /** Time window in milliseconds */
  windowMs: number;
  /** Tokens added per interval (for smooth rate limiting) */
  refillRate?: number; // tokens per ms
  /** Custom key generator */
  keyGenerator?: (req: Request) => string;
  /** Skip successful requests from counting */
  skipSuccessfulRequests?: boolean;
  /** Skip failed requests from counting */
  skipFailedRequests?: boolean;
  /** Handler for rate limited requests */
  handler?: (req: Request, retryAfter: number) => Response;
}

const DEFAULT_CONFIG: Required<RateLimitConfig> = {
  maxRequests: 10,
  windowMs: 60_000, // 1 minute
  refillRate: 10 / 60_000, // 10 tokens per minute
  keyGenerator: (req) => {
    // Only trust x-forwarded-for when running on Vercel (verified via env)
    const isVercel = !!process.env.VERCEL;
    if (isVercel) {
      const forwarded = req.headers.get("x-forwarded-for");
      const ip = forwarded?.split(",")[0]?.trim() || "unknown";
      return `ip:${ip}`;
    }
    // Fallback: use a hash of multiple headers for non-Vercel deployments
    const ua = req.headers.get("user-agent") || "";
    const ip = req.headers.get("x-real-ip") || "unknown";
    // Use a simple hash for client identification
    let hash = 0;
    const str = ip + ua;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return `ip:${Math.abs(hash).toString(16)}`;
  },
  skipSuccessfulRequests: false,
  skipFailedRequests: false,
  handler: (req, retryAfter) => {
    return new Response(JSON.stringify({
      error: "Trop de tentatives",
      message: "Vous avez dépassé la limite de soumissions. Merci de patienter quelques minutes.",
      retryAfter: Math.ceil(retryAfter / 1000),
    }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(Math.ceil(retryAfter / 1000)),
        "X-RateLimit-Limit": "10",
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil((Date.now() + retryAfter) / 1000)),
      },
    });
  },
};

function getBucket(key: string, config: Required<RateLimitConfig>): RateLimitEntry {
  const now = Date.now();
  let entry = buckets.get(key);

  if (!entry) {
    entry = {
      tokens: config.maxRequests,
      lastRefill: now,
      requestCount: 0,
    };
    buckets.set(key, entry);
    return entry;
  }

  // Refill tokens based on time elapsed
  const elapsed = now - entry.lastRefill;
  const tokensToAdd = elapsed * config.refillRate;
  entry.tokens = Math.min(config.maxRequests, entry.tokens + tokensToAdd);
  entry.lastRefill = now;

  // Check if blocked
  if (entry.blockedUntil && now < entry.blockedUntil) {
    return entry;
  }
  entry.blockedUntil = undefined;

  return entry;
}

export function createRateLimiter(config: Partial<RateLimitConfig> = {}) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };

  return async function rateLimit(req: Request): Promise<Response | null> {
    const key = finalConfig.keyGenerator(req);
    const bucket = getBucket(key, finalConfig);

    // Check if currently blocked
    if (bucket.blockedUntil && Date.now() < bucket.blockedUntil) {
      const retryAfter = bucket.blockedUntil - Date.now();
      return finalConfig.handler(req, retryAfter);
    }

    // Consume token
    if (bucket.tokens < 1) {
      // Block for the remainder of the window
      bucket.blockedUntil = bucket.lastRefill + finalConfig.windowMs;
      const retryAfter = bucket.blockedUntil - Date.now();
      return finalConfig.handler(req, retryAfter);
    }

    bucket.tokens -= 1;
    bucket.requestCount += 1;

    // Add rate limit headers to request for downstream use
    (req as any).rateLimit = {
      limit: finalConfig.maxRequests,
      remaining: Math.floor(bucket.tokens),
      reset: Math.ceil((bucket.lastRefill + finalConfig.windowMs) / 1000),
      key,
    };

    return null; // Continue
  };
}

// Pre-configured limiters for different endpoints
export const applicationRateLimiter = createRateLimiter({
  maxRequests: 5, // 5 applications per minute per IP
  windowMs: 60_000,
  keyGenerator: (req) => {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "unknown";
    return `apply:${ip}`;
  },
});

export const apiRateLimiter = createRateLimiter({
  maxRequests: 100, // 100 requests per minute per IP
  windowMs: 60_000,
  keyGenerator: (req) => {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "unknown";
    return `api:${ip}`;
  },
});

export const adminRateLimiter = createRateLimiter({
  maxRequests: 30, // 30 requests per minute per IP
  windowMs: 60_000,
  keyGenerator: (req) => {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "unknown";
    return `admin:${ip}`;
  },
});

// Helper to get rate limit info from request
export function getRateLimitInfo(req: Request) {
  return (req as any).rateLimit;
}

// Manual check without consuming (for monitoring)
export function checkRateLimit(key: string, config: Partial<RateLimitConfig> = {}) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  const bucket = getBucket(key, finalConfig);
  return {
    limit: finalConfig.maxRequests,
    remaining: Math.floor(bucket.tokens),
    reset: Math.ceil((bucket.lastRefill + finalConfig.windowMs) / 1000),
    blocked: !!(bucket.blockedUntil && Date.now() < bucket.blockedUntil),
    retryAfter: bucket.blockedUntil ? Math.max(0, bucket.blockedUntil - Date.now()) : 0,
  };
}