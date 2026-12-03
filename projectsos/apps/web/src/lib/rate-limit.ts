import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "./auth";

interface Bucket {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  rateLimitMap?: Map<string, Bucket>;
};

const buckets = globalForRateLimit.rateLimitMap ?? new Map<string, Bucket>();
if (!globalForRateLimit.rateLimitMap) {
  globalForRateLimit.rateLimitMap = buckets;
}

export function checkRateLimit(
  req: NextRequest,
  keyPrefix: string,
  limit = 60,
  windowMs = 60_000
): NextResponse | null {
  const ip = getClientIp(req);
  const key = `${keyPrefix}:${ip}`;
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (current.count >= limit) {
    const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    return NextResponse.json(
      { error: "Too many requests. Please slow down.", retryAfterSeconds: retryAfter },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfter) },
      }
    );
  }

  current.count += 1;
  return null;
}
