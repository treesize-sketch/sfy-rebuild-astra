// Per-IP, per-key rate limiter for public, unauthenticated routes.
//
// Stopgap implementation: a fixed-window counter held in a module-level Map.
// This is per-instance, so under Vercel's serverless fan-out the effective
// limit is N_instances × `limit` rather than a hard global cap — good enough
// to stop a single laptop from emptying the Gemini budget or flooding the
// leads collection, not good enough for serious abuse. Swap for Upstash /
// Vercel KV when you want a true global limit.
//
// Used by /api/demo-today and /api/lead.

import type { NextRequest } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

function clientIp(req: NextRequest): string {
  // Vercel and most proxies set x-forwarded-for; fall back to a constant so a
  // missing header still rate-limits the deployment as a whole rather than
  // failing open.
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "unknown";
}

export interface RateLimitOpts {
  key: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfter: number;
}

export function checkRateLimit(req: NextRequest, opts: RateLimitOpts): RateLimitResult {
  const now = Date.now();
  const ip = clientIp(req);
  const bucketKey = `${opts.key}:${ip}`;

  let bucket = buckets.get(bucketKey);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + opts.windowMs };
    buckets.set(bucketKey, bucket);
    // Drop the oldest expired entries opportunistically so the Map doesn't
    // grow unbounded across cold starts.
    if (buckets.size > MAX_BUCKETS) {
      for (const [k, v] of buckets) {
        if (v.resetAt <= now) buckets.delete(k);
        if (buckets.size <= MAX_BUCKETS / 2) break;
      }
    }
  }

  bucket.count += 1;
  const remaining = Math.max(0, opts.limit - bucket.count);
  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return { ok: bucket.count <= opts.limit, remaining, retryAfter };
}
