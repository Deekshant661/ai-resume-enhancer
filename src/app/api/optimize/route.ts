import { NextResponse } from "next/server";
import { z } from "zod";
import { blendScores, deterministicScore } from "@/lib/ats/score";
import {
  llmCoverLetter,
  llmParseResume,
  llmRewrite,
  llmScoreAndGaps,
} from "@/lib/llm";
import { LLMError } from "@/lib/llm/provider";
import { saveOptimization } from "@/lib/history";
import { applyOptimizations } from "@/lib/apply";
import { fitToOnePage } from "@/lib/layout/fit";
import { fillPlaceholdersInText, type Estimate } from "@/lib/placeholders";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { OptimizationResultSchema } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

const BodySchema = z.object({
  resumeText: z.string().min(80).max(50_000),
  jobDescription: z.string().min(50).max(50_000),
});

export async function POST(req: Request) {
  const limit = rateLimit("optimize", clientIp(req), {
    capacity: 4,
    refillPerMinute: 2,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many optimization requests. Please wait a moment." },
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
        {
          error:
            "Invalid input. Resume text must be at least 80 characters and the job description at least 50.",
        },
        { status: 400 },
      );
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Cap what we send to the LLM: free tiers have tokens-per-minute limits
  // (Groq: 12K TPM), and a full JD posting is mostly boilerplate anyway.
  const resumeText = body.resumeText.slice(0, 20_000);
  const jobDescription = body.jobDescription.slice(0, 12_000);

  try {
    // Sequential on purpose — parallel calls burst past free-tier TPM limits.
    const resume = await llmParseResume(resumeText);
    const scoreAndGaps = await llmScoreAndGaps(resume, jobDescription);
    const rewrite = await llmRewrite(resume, jobDescription, scoreAndGaps.gaps);
    const coverLetter = await llmCoverLetter(resume, jobDescription);

    const det = deterministicScore(resume, body.jobDescription, body.resumeText);
    const blended = blendScores(det, scoreAndGaps);

    // The rewrite prompt inserts placeholders ([X%], [NUMBER], …) instead of
    // fabricating metrics. Replace each with a realistic context-aware
    // estimate and record it, so no raw token ever reaches the user's resume.
    // The UI flags every estimate as an AI suggestion to review; export is
    // never blocked by them.
    const estimates: Estimate[] = [];
    const fill = (text: string, location: string): string => {
      const r = fillPlaceholdersInText(text, location);
      estimates.push(...r.estimates);
      return r.text;
    };
    rewrite.changes = rewrite.changes.map((c) => ({
      ...c,
      after: fill(c.after, c.section),
    }));
    rewrite.tailoredSummary = fill(rewrite.tailoredSummary, "Tailored summary");
    // bulletMeta must keep matching the final bullet text exactly (the fit
    // engine keys on it), so fill it with the same deterministic function.
    rewrite.bulletMeta = rewrite.bulletMeta.map((m) => ({
      ...m,
      text: fillPlaceholdersInText(m.text).text,
      condensedVersion: fillPlaceholdersInText(m.condensedVersion).text,
    }));
    coverLetter.coverLetter = fill(coverLetter.coverLetter, "Cover letter");

    // Predict one-page fit for the optimized resume (all changes applied) so
    // the UI can show the fit badge / warning up front. Deterministic — no
    // API call.
    const preliminary = OptimizationResultSchema.parse({
      overallScore: blended.overallScore,
      subScores: blended.subScores,
      gaps: scoreAndGaps.gaps,
      changes: rewrite.changes,
      reorderSuggestions: rewrite.reorderSuggestions,
      tailoredSummary: rewrite.tailoredSummary,
      coverLetter: coverLetter.coverLetter,
      bulletMeta: rewrite.bulletMeta,
      estimates,
    });
    const fit = await fitToOnePage(
      applyOptimizations(resume, preliminary),
      rewrite.bulletMeta,
    );
    const result: typeof preliminary = {
      ...preliminary,
      fitReport: {
        fitsOnePage: fit.fitsOnePage,
        adjustmentsApplied: fit.adjustmentsApplied,
        itemsTrimmed: fit.itemsTrimmed,
      },
    };

    // Optional, flag-gated history: stores scores/counts only, never content.
    void saveOptimization({
      jobTitle: body.jobDescription.split("\n")[0]?.trim().slice(0, 120) ?? "",
      company: "",
      result,
    });

    return NextResponse.json({ resume, result });
  } catch (err) {
    // Never log resume/JD content — only the error class/message.
    console.error(
      "optimize failed:",
      err instanceof Error ? `${err.name}: ${err.message}` : "unknown error",
    );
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
        {
          error:
            "The AI provider's free-tier rate limit is temporarily exhausted. Wait about a minute and try again (adding a GEMINI_API_KEY gives you an automatic fallback).",
        },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: "Optimization failed. Please try again in a moment." },
      { status: 502 },
    );
  }
}
