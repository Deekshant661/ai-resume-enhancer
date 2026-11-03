// Cost-abuse controls for the LLM routes: Cloudflare Turnstile on /api/optimize
// and a short-lived signed run token that authorizes the follow-up
// /api/recruiter-review for that same run. Both are inert (and the app works
// as before) until TURNSTILE_SECRET_KEY is set.
import { createHmac, timingSafeEqual } from "crypto";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const RUN_TOKEN_TTL_MS = 30 * 60 * 1000;

export const turnstileEnabled = () => !!process.env.TURNSTILE_SECRET_KEY;

export async function verifyTurnstile(token: unknown, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || token.length < 10 || token.length > 4096) return false;
  try {
    const res = await fetch(process.env.TURNSTILE_VERIFY_URL ?? SITEVERIFY, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token, ...(ip !== "unknown" ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(4000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    // Verifier unreachable: fail CLOSED (cost control is the point of this check).
    return false;
  }
}

const sign = (payload: string) =>
  createHmac("sha256", process.env.TURNSTILE_SECRET_KEY ?? "").update(payload).digest("base64url");

/** `<expiryMs>.<hmac>`; null when abuse controls are off. */
export function issueRunToken(now = Date.now()): string | null {
  if (!turnstileEnabled()) return null;
  const exp = String(now + RUN_TOKEN_TTL_MS);
  return `${exp}.${sign(exp)}`;
}

export function verifyRunToken(token: string | null, now = Date.now()): boolean {
  if (!turnstileEnabled()) return true;
  if (!token) return false;
  const [exp, mac] = token.split(".");
  if (!exp || !mac || !/^\d+$/.test(exp) || Number(exp) < now) return false;
  const expected = Buffer.from(sign(exp));
  const given = Buffer.from(mac);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
