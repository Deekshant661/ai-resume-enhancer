import { NextResponse } from "next/server";
import { getEnvReport } from "@/lib/env";
import { groqModel } from "@/lib/llm/provider";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Liveness check. Public callers only learn ok/degraded. Config details
 * (provider, problems, model check) need the server-only HEALTH_TOKEN in an
 * `x-health-token` header, so nobody can probe our setup or spend Groq quota
 * through `?deep=1`. Never returns secrets or resume/JD content.
 */
export async function GET(req: Request) {
  const env = getEnvReport();
  const expected = process.env.HEALTH_TOKEN;
  const privileged =
    !!expected && req.headers.get("x-health-token") === expected;
  const body: Record<string, unknown> = {
    status: env.ok ? "ok" : "degraded",
  };
  if (privileged) {
    body.provider = env.provider;
    body.llmKeyConfigured =
      env.provider === "mock" || env.groqKeySet || env.geminiKeySet;
    body.problems = env.problems;
  }

  const deep = new URL(req.url).searchParams.get("deep") === "1";
  if (privileged && deep && env.provider === "groq" && process.env.GROQ_API_KEY) {
    // Global bucket: x-forwarded-for can be spoofed off Vercel.
    const limit = rateLimit("health-deep", "global", { capacity: 3, refillPerMinute: 3 });
    if (!limit.ok) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429 });
    }
    const model = groqModel();
    try {
      const res = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        signal: AbortSignal.timeout(5000),
      });
      const data = (await res.json()) as { data?: { id: string }[] };
      const exists = !!data.data?.some((m) => m.id === model);
      body.groqModel = { id: model, exists };
      if (!res.ok || !exists) body.status = "degraded";
    } catch {
      body.groqModel = { id: model, exists: null };
      body.status = "degraded";
    }
  }

  return NextResponse.json(body, {
    status: body.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
