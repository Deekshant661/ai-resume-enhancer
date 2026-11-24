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
  cost = 1,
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

  if (bucket.tokens >= cost) {
    bucket.tokens -= cost;
    return { ok: true, retryAfterSeconds: 0 };
  }
  const deficit = cost - bucket.tokens;
  return {
    ok: false,
    retryAfterSeconds: Math.ceil((deficit / refillPerMinute) * 60),
  };
}

/**
 * Best-effort client IP. `x-real-ip` / `x-vercel-forwarded-for` are only
 * trustworthy when our platform sets them (Vercel, or a proxy you declare with
 * TRUST_PROXY=1); anywhere else a client can send them and get a fresh bucket
 * per request. Behind a declared proxy the RIGHTMOST X-Forwarded-For entry
 * (the one that proxy appended) is the fallback. With no declared proxy every
 * forwarding header is client-written, so all such requests share one
 * "unknown" bucket: limits can't be dodged by rotating headers.
 * The result is format-checked so it is safe as a store key.
 */
export function clientIp(req: Request): string {
  const trusted = !!process.env.VERCEL || process.env.TRUST_PROXY === "1";
  if (!trusted) return "unknown";
  const candidates = [
    req.headers.get("x-real-ip")?.split(",")[0],
    req.headers.get("x-vercel-forwarded-for")?.split(",")[0],
    req.headers.get("x-forwarded-for")?.split(",").pop(),
  ];
  for (const c of candidates) {
    const ip = c?.trim();
    if (ip && ip.length <= 45 && /^[0-9a-fA-F:.]+$/.test(ip)) return ip;
  }
  return "unknown";
}

// One shared budget for every route that spends LLM tokens (optimize costs 3,
// recruiter review 1), so splitting work across routes can't multiply the cost
// per IP. Fixed window in Upstash Redis when configured (durable across
// serverless instances); in-memory otherwise (per instance, best effort).
const LLM_WINDOW_SECONDS = 600;
const LLM_WINDOW_UNITS = 12;

export async function llmRateLimit(
  req: Request,
  cost: number,
): Promise<{ ok: boolean; retryAfterSeconds: number }> {
  const ip = clientIp(req);
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    try {
      const window = Math.floor(Date.now() / 1000 / LLM_WINDOW_SECONDS);
      const key = `rl:llm:${ip}:${window}`;
      const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify([
          ["INCRBY", key, String(cost)],
          ["EXPIRE", key, String(LLM_WINDOW_SECONDS * 2)],
        ]),
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const out = (await res.json()) as { result?: number }[];
        const used = Number(out[0]?.result);
        if (Number.isFinite(used)) {
          if (used <= LLM_WINDOW_UNITS) return { ok: true, retryAfterSeconds: 0 };
          const windowEnd = (window + 1) * LLM_WINDOW_SECONDS;
          return {
            ok: false,
            retryAfterSeconds: Math.max(1, windowEnd - Math.floor(Date.now() / 1000)),
          };
        }
      }
      console.error("rate limit store error", res.status);
    } catch {
      console.error("rate limit store unreachable; using in-memory fallback");
    }
    // Fail open to the per-instance limiter: an outage of the limiter store
    // must not take the product down.
  }
  return rateLimit("llm", ip, { capacity: LLM_WINDOW_UNITS, refillPerMinute: LLM_WINDOW_UNITS / (LLM_WINDOW_SECONDS / 60) }, cost);
}
