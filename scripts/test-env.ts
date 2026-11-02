// Verifies: env validation flags missing keys / bad history config, never leaks values.
import { getEnvReport } from "../src/lib/env";

const t = (env: Record<string, string>) => getEnvReport(env as NodeJS.ProcessEnv);

assert(t({ LLM_PROVIDER: "mock" }).ok, "mock needs no key");
assert(!t({ LLM_PROVIDER: "groq" }).ok, "groq without a key is a problem");
assert(t({ LLM_PROVIDER: "groq", GROQ_API_KEY: "gsk_x" }).ok, "groq with key ok");
assert(t({ GEMINI_API_KEY: "k", LLM_PROVIDER: "gemini" }).ok, "gemini with key ok");
assert(!t({ LLM_PROVIDER: "openai", GROQ_API_KEY: "k" }).ok, "unknown provider rejected");
assert(!t({ LLM_PROVIDER: "mock", ENABLE_HISTORY: "true" }).ok, "history needs supabase vars");
const r = t({ LLM_PROVIDER: "groq", GROQ_API_KEY: "gsk_SECRET_VALUE_123" });
assert(!JSON.stringify(r).includes("SECRET_VALUE"), "report must not contain secret values");
assert(r.groqKeySet === true, "reports key presence only");

console.log("test-env: OK");
function assert(c: unknown, m: string): asserts c {
  if (!c) { console.error("FAIL:", m); process.exit(1); }
}

// Abuse-protection env pairs must be set together.
{
  const mk = (e: Record<string, string>) => getEnvReport({ LLM_PROVIDER: "mock", ...e } as unknown as NodeJS.ProcessEnv);
  assert(mk({}).ok, "none set is fine");
  assert(!mk({ TURNSTILE_SECRET_KEY: "s" }).ok, "secret without site key rejected");
  assert(!mk({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "k" }).ok, "site key without secret rejected");
  assert(mk({ TURNSTILE_SECRET_KEY: "s", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "k" }).ok, "pair ok");
  assert(!mk({ UPSTASH_REDIS_REST_URL: "https://x.upstash.io" }).ok, "upstash url without token rejected");
  assert(mk({ UPSTASH_REDIS_REST_URL: "https://x.upstash.io", UPSTASH_REDIS_REST_TOKEN: "t" }).ok, "upstash pair ok");
  console.log("test-env (abuse pairs): OK");
}
