// Verifies: Turnstile verification, signed run tokens, and the durable (Upstash)
// rate limiter with its in-memory fail-open fallback, against local fakes.
import { createServer, type Server } from "http";
import type { AddressInfo } from "net";
import { issueRunToken, verifyRunToken, verifyTurnstile } from "../src/lib/abuse";
import { llmRateLimit } from "../src/lib/rate-limit";

const listen = (h: Parameters<typeof createServer>[1]) =>
  new Promise<{ srv: Server; url: string }>((res) => {
    const srv = createServer(h).listen(0, "127.0.0.1", () =>
      res({ srv, url: `http://127.0.0.1:${(srv.address() as AddressInfo).port}` }));
  });
const readBody = (req: import("http").IncomingMessage) =>
  new Promise<string>((r) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => r(b)); });
const req = (ip: string) => new Request("http://x/api", { headers: { "x-real-ip": ip } });
process.env.TRUST_PROXY = "1"; // limiter tests key on x-real-ip

async function main() {
  // ---- run tokens ----
  delete process.env.TURNSTILE_SECRET_KEY;
  assert(issueRunToken() === null, "no token when abuse controls are off");
  assert(verifyRunToken(null), "verification passes when controls are off");
  process.env.TURNSTILE_SECRET_KEY = "secret-A";
  const now = 1_000_000;
  const tok = issueRunToken(now)!;
  assert(verifyRunToken(tok, now + 1000), "fresh token verifies");
  assert(!verifyRunToken(tok, now + 31 * 60 * 1000), "expired token rejected");
  assert(!verifyRunToken(tok.slice(0, -2) + "xx", now + 1000), "tampered mac rejected");
  const [exp, mac] = tok.split(".");
  assert(!verifyRunToken(`${Number(exp) + 999999999}.${mac}`, now + 1000), "extended expiry rejected");
  assert(!verifyRunToken(null) && !verifyRunToken("garbage"), "missing/garbage rejected");
  process.env.TURNSTILE_SECRET_KEY = "secret-B";
  assert(!verifyRunToken(tok, now + 1000), "token from another secret rejected");

  // ---- Turnstile verify (fake siteverify) ----
  const ts = await listen(async (rq, rs) => {
    const p = new URLSearchParams(await readBody(rq));
    rs.setHeader("content-type", "application/json");
    rs.end(JSON.stringify({ success: p.get("response") === "good-token-123" && p.get("secret") === "secret-B" }));
  });
  process.env.TURNSTILE_VERIFY_URL = ts.url;
  assert(await verifyTurnstile("good-token-123", "1.2.3.4"), "good token passes");
  assert(!(await verifyTurnstile("bad-token-12345", "1.2.3.4")), "bad token fails");
  assert(!(await verifyTurnstile(undefined, "1.2.3.4")) && !(await verifyTurnstile("short", "1.2.3.4")), "missing/short fails");
  ts.srv.close();
  process.env.TURNSTILE_VERIFY_URL = "http://127.0.0.1:1"; // unreachable
  assert(!(await verifyTurnstile("good-token-123", "1.2.3.4")), "verifier outage fails CLOSED");
  delete process.env.TURNSTILE_SECRET_KEY;
  assert(await verifyTurnstile(undefined, "1.2.3.4"), "no secret configured -> allowed");

  // ---- Upstash fixed-window limiter (fake REST) ----
  const counts = new Map<string, number>();
  const up = await listen(async (rq, rs) => {
    assert(rq.headers.authorization === "Bearer tok", "bearer token sent");
    const cmds = JSON.parse(await readBody(rq)) as string[][];
    const out = cmds.map(([c, k, v]) => {
      if (c === "INCRBY") { counts.set(k, (counts.get(k) ?? 0) + Number(v)); return { result: counts.get(k) }; }
      return { result: 1 };
    });
    rs.setHeader("content-type", "application/json");
    rs.end(JSON.stringify(out));
  });
  process.env.UPSTASH_REDIS_REST_URL = up.url;
  process.env.UPSTASH_REDIS_REST_TOKEN = "tok";
  for (let i = 0; i < 4; i++) assert((await llmRateLimit(req("9.9.9.9"), 3)).ok, `optimize #${i + 1} allowed (12 units / window)`);
  const denied = await llmRateLimit(req("9.9.9.9"), 3);
  assert(!denied.ok && denied.retryAfterSeconds > 0, "5th optimize denied with Retry-After");
  assert((await llmRateLimit(req("8.8.8.8"), 3)).ok, "another IP has its own budget");
  up.srv.close();

  // ---- store outage fails open to the in-memory limiter ----
  process.env.UPSTASH_REDIS_REST_URL = "http://127.0.0.1:1";
  assert((await llmRateLimit(req("7.7.7.7"), 1)).ok, "limiter store down -> fail open, request allowed");

  // ---- IP choice ----
  const { clientIp } = await import("../src/lib/rate-limit");
  const hdr = (h: Record<string, string>) => new Request("http://x", { headers: h });
  delete process.env.VERCEL; delete process.env.TRUST_PROXY;
  assert(clientIp(hdr({ "x-real-ip": "1.1.1.1" })) === "unknown", "x-real-ip NOT trusted off a known proxy (client could rotate it)");
  // No declared proxy: the client writes the whole XFF header, so rotating it must not yield fresh buckets.
  assert(clientIp(hdr({ "x-forwarded-for": "1.2.3.4" })) === clientIp(hdr({ "x-forwarded-for": "5.6.7.8" })), "XFF NOT trusted off a known proxy (rotation can't dodge limits)");
  process.env.TRUST_PROXY = "1";
  assert(clientIp(hdr({ "x-forwarded-for": "evil, 7.7.7.7" })) === "7.7.7.7", "behind a declared proxy, XFF fallback uses the rightmost (proxy-appended) entry");
  assert(clientIp(hdr({ "x-forwarded-for": "not an ip!!" })) === "unknown", "malformed IP rejected (safe as a store key)");
  assert(clientIp(hdr({ "x-real-ip": "5.5.5.5", "x-forwarded-for": "6.6.6.6, 7.7.7.7" })) === "5.5.5.5", "x-real-ip trusted when the proxy is declared");
  delete process.env.TRUST_PROXY; process.env.VERCEL = "1";
  assert(clientIp(hdr({ "x-real-ip": "5.5.5.5" })) === "5.5.5.5", "x-real-ip trusted on Vercel");
  assert(clientIp(hdr({ "x-real-ip": "x".repeat(60) })) === "unknown", "oversized IP rejected");
  delete process.env.VERCEL;
  console.log("test-abuse: OK");
}
main().catch((e) => { console.error("FAIL:", e instanceof Error ? e.message : e); process.exit(1); });
function assert(c: unknown, m: string): asserts c { if (!c) throw new Error(m); }
