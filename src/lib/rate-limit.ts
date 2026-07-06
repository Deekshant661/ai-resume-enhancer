// In-memory token-bucket rate limiter keyed by IP. Good enough for a single
// serverless instance / free-tier deployment; no external service needed.

interface Bucket {
  tokens: number;
  lastRefill: number;
}

interface LimiterOptions {
  capacity: number;
  refillPerMinute: number;
}

const buckets = new Map<string, Map<string, Bucket>>();
const MAX_TRACKED_IPS = 5000;

export function rateLimit(
  scope: string,
  ip: string,
  { capacity, refillPerMinute }: LimiterOptions,
): { ok: boolean; retryAfterSeconds: number } {
  let scoped = buckets.get(scope);
  if (!scoped) {
    scoped = new Map();
    buckets.set(scope, scoped);
  }
  if (scoped.size > MAX_TRACKED_IPS) scoped.clear(); // crude memory guard

  const now = Date.now();
  let bucket = scoped.get(ip);
  if (!bucket) {
    bucket = { tokens: capacity, lastRefill: now };
    scoped.set(ip, bucket);
  }

  const elapsedMinutes = (now - bucket.lastRefill) / 60_000;
  bucket.tokens = Math.min(
    capacity,
    bucket.tokens + elapsedMinutes * refillPerMinute,
  );
  bucket.lastRefill = now;

  if (bucket.tokens >= 1) {
    bucket.tokens -= 1;
    return { ok: true, retryAfterSeconds: 0 };
  }
  const deficit = 1 - bucket.tokens;
  return {
    ok: false,
    retryAfterSeconds: Math.ceil((deficit / refillPerMinute) * 60),
  };
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}
