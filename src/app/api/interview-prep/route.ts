import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRunToken } from "@/lib/abuse";
import { llmInterviewPrep } from "@/lib/llm";
import { llmErrorResponse } from "@/lib/llm/http";
import { llmRateLimit } from "@/lib/rate-limit";
import { ResumeSchema } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

// Same contract as recruiter-review: the client sends the already-parsed resume
// and JD from its store; one LLM call, no re-parse.
const BodySchema = z.object({
  resume: ResumeSchema,
  jobDescription: z.string().min(50).max(50_000),
});

export async function POST(req: Request) {
  if (!verifyRunToken(req.headers.get("x-run-token"))) {
    return NextResponse.json({ error: "This session expired. Run the analysis again." }, { status: 403 });
  }
  const limit = await llmRateLimit(req, 1);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid input for interview prep." }, { status: 400 });
  }

  try {
    const prep = await llmInterviewPrep(body.data.resume, body.data.jobDescription.slice(0, 12_000));
    return NextResponse.json({ prep });
  } catch (err) {
    return llmErrorResponse("interview-prep", err, "Interview prep failed. Please try again in a moment.");
  }
}
