import { NextResponse } from "next/server";
import { z } from "zod";
import { deterministicScore } from "@/lib/ats/score";
import { llmRecruiterReview } from "@/lib/llm";
import { llmErrorResponse } from "@/lib/llm/http";
import { llmRateLimit } from "@/lib/rate-limit";
import { verifyRunToken } from "@/lib/abuse";
import {
  GapSchema,
  RecruiterReviewSchema,
  ResumeSchema,
  type RecruiterScore,
} from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

// The client already has the parsed resume, JD, and detected gaps in its store
// (from the optimize step), so we accept them directly — the recruiter review
// adds exactly one LLM call and re-parses nothing.
const BodySchema = z.object({
  resume: ResumeSchema,
  jobDescription: z.string().min(50).max(50_000),
  gaps: z.array(GapSchema).default([]),
});

/** Deterministic score dimensions — stable, explainable, no API call. */
function deterministicDimensions(
  resume: z.infer<typeof ResumeSchema>,
  jobDescription: string,
): RecruiterScore[] {
  const det = deterministicScore(resume, jobDescription);
  const s = det.subScores;
  return [
    {
      dimension: "ATS Compatibility",
      score: s.formatting,
      explanation:
        "Structural ATS-readability: contact basics, clear sections, bullets, and skills.",
      improve:
        "Keep standard headings and a single column; make sure contact info, a summary, and skills are all present.",
      basis: "deterministic",
    },
    {
      dimension: "Keyword Match",
      score: s.keywordMatch,
      explanation:
        "Share of the job description's important terms that appear in your resume.",
      improve:
        "Weave the JD's exact terms (that you genuinely have) into your summary, skills, and bullets.",
      basis: "deterministic",
    },
    {
      dimension: "Skill Coverage",
      score: s.skillsCoverage,
      explanation:
        "Fraction of the role's skill-like requirements your resume demonstrates.",
      improve: "Surface required skills you have but haven't listed explicitly.",
      basis: "deterministic",
    },
    {
      dimension: "Impact & Metrics",
      score: s.quantification,
      explanation:
        "Share of bullets that show measurable impact (numbers, %, scale).",
      improve:
        "Add scale or outcome to vague bullets — but never invent figures.",
      basis: "deterministic",
    },
  ];
}

export async function POST(req: Request) {
  // A review is only available for a run that passed verification on optimize.
  if (!verifyRunToken(req.headers.get("x-run-token"))) {
    return NextResponse.json(
      { error: "This session expired. Run the analysis again." },
      { status: 403 },
    );
  }
  const limit = await llmRateLimit(req, 1);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many review requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let body: z.infer<typeof BodySchema>;
  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input for recruiter review." },
        { status: 400 },
      );
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const jobDescription = body.jobDescription.slice(0, 12_000);

  try {
    const llm = await llmRecruiterReview(body.resume, jobDescription, body.gaps);

    // Deterministic dimensions first (stable numbers), then the LLM's judgment
    // dimensions — one combined multi-dimensional panel.
    const recruiterReview = RecruiterReviewSchema.parse({
      ...llm,
      scores: [
        ...deterministicDimensions(body.resume, body.jobDescription),
        ...llm.scores,
      ],
    });

    return NextResponse.json({ recruiterReview });
  } catch (err) {
    return llmErrorResponse("recruiter-review", err, "Recruiter review failed. Please try again in a moment.");
  }
}
