import { isIP } from "node:net";

type Policy = { key: string; limit: number; windowMs: number };

// Per-process fixed window. The ingress proxy must overwrite forwarded IPs.
export function createRateLimiter(now = Date.now, capacity = 5000) {
  const buckets = new Map<string, { count: number; until: number }>();
  return (request: Request, policy: Policy) => {
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
    const address = forwarded || request.headers.get("x-real-ip") || "";
    const key = policy.key + ":" + (isIP(address) ? address : "unknown");
    const time = now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= time) {
      if (buckets.size >= capacity) {
        for (const [id, entry] of buckets) if (entry.until <= time) buckets.delete(id);
        if (buckets.size >= capacity) return { ok: false, remaining: 0, retryAfter: 1 };
      }
      bucket = { count: 0, until: time + policy.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count++;
    return {
      ok: bucket.count <= policy.limit,
      remaining: Math.max(0, policy.limit - bucket.count),
      retryAfter: Math.max(1, Math.ceil((bucket.until - time) / 1000)),
    };
  };
}

export const checkRateLimit = createRateLimiter();
