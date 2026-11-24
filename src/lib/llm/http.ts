import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRunToken } from "@/lib/abuse";
import { clientIp, llmRateLimit, rateLimit } from "@/lib/rate-limit";
import { ResumeSchema, type Resume } from "@/lib/schema";
import { LLMError } from "./provider";

const OnDemandBody = z.object({
  resume: ResumeSchema,
  jobDescription: z.string().min(50).max(50_000),
});

/**
 * POST handler for an on-demand, one-call LLM feature on /analysis (interview
 * prep, outreach). The client sends its already-parsed resume + JD; the run
 * token, shared LLM budget and zod validation match the recruiter review.
 */
export function onDemandLlmRoute<T>(
  name: string,
  generate: (resume: Resume, jd: string) => Promise<T>,
  failure: string,
) {
  return async function POST(req: Request): Promise<NextResponse> {
    if (!verifyRunToken(req.headers.get("x-run-token"))) {
      return NextResponse.json({ error: "This session expired. Run the analysis again." }, { status: 403 });
    }
    // Same order as /api/optimize: cheap pre-limit, validate, then charge the
    // shared LLM budget only for requests that will actually call the LLM.
    const tooMany = (retryAfterSeconds: number) =>
      NextResponse.json(
        { error: "Too many requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
      );
    const pre = rateLimit(name, clientIp(req), { capacity: 20, refillPerMinute: 20 });
    if (!pre.ok) return tooMany(pre.retryAfterSeconds);
    const body = OnDemandBody.safeParse(await req.json().catch(() => null));
    if (!body.success) return NextResponse.json({ error: "Invalid input." }, { status: 400 });
    const limit = await llmRateLimit(req, 1);
    if (!limit.ok) return tooMany(limit.retryAfterSeconds);
    try {
      return NextResponse.json({ result: await generate(body.data.resume, body.data.jobDescription.slice(0, 12_000)) });
    } catch (err) {
      return llmErrorResponse(name, err, failure);
    }
  };
}

/**
 * Map a failed on-demand LLM call to a user-facing response. Logs the error
 * name and message only: never the request body (resume/JD content).
 */
export function llmErrorResponse(route: string, err: unknown, fallback: string): NextResponse {
  console.error(`${route} failed:`, err instanceof Error ? `${err.name}: ${err.message}` : "unknown error");
  if (err instanceof LLMError && err.message.includes("No LLM provider")) {
    return NextResponse.json(
      {
        error:
          "No AI provider configured. Set GROQ_API_KEY or GEMINI_API_KEY on the server (or LLM_PROVIDER=mock for a keyless demo).",
      },
      { status: 503 },
    );
  }
  if (err instanceof LLMError && err.status === 429) {
    return NextResponse.json(
      { error: "The AI provider's free-tier rate limit is temporarily exhausted. Wait about a minute and try again." },
      { status: 429 },
    );
  }
  return NextResponse.json({ error: fallback }, { status: 502 });
}
