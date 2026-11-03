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
import { stripUnsupportedYears } from "@/lib/claims";
import { fillPlaceholdersInText, type Estimate } from "@/lib/placeholders";
import { clientIp, llmRateLimit, rateLimit } from "@/lib/rate-limit";
import { issueRunToken, verifyTurnstile } from "@/lib/abuse";
import { OptimizationResultSchema } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

const BodySchema = z.object({
  resumeText: z.string().min(80).max(50_000),
  jobDescription: z.string().min(50).max(50_000),
  /** Cloudflare Turnstile token; required only when TURNSTILE_SECRET_KEY is set. */
  turnstileToken: z.string().max(4096).optional(),
});

type Body = z.infer<typeof BodySchema>;
type ProgressEvent =
  | { t: "stage"; stage: "parse" | "score" | "rewrite" | "cover" | "finalize" }
  | { t: "wait"; seconds: number };

async function runPipeline(body: Body, emit: (e: ProgressEvent) => void) {
  // Cap what we send to the LLM: free tiers have tokens-per-minute limits
  // (Groq free tier: 8K TPM, counted on requested max_tokens too), and a full
  // JD posting is mostly boilerplate anyway.
  const resumeText = body.resumeText.slice(0, 20_000);
  const jobDescription = body.jobDescription.slice(0, 12_000);
  // Surfaces rate-limit waits to the progress UI instead of a frozen bar.
  const hooks = {
    onWait: (ms: number) =>
      emit({ t: "wait", seconds: Math.ceil(ms / 1000) }),
  };

  // Sequential on purpose — parallel calls burst past free-tier TPM limits.
  emit({ t: "stage", stage: "parse" });
  const resume = await llmParseResume(resumeText, undefined, hooks);
  emit({ t: "stage", stage: "score" });
  const scoreAndGaps = await llmScoreAndGaps(resume, jobDescription, undefined, hooks);
  emit({ t: "stage", stage: "rewrite" });
  const rewrite = await llmRewrite(resume, jobDescription, scoreAndGaps.gaps, undefined, hooks);
  emit({ t: "stage", stage: "cover" });
  const coverLetter = await llmCoverLetter(resume, jobDescription, undefined, hooks);

  emit({ t: "stage", stage: "finalize" });

  const det = deterministicScore(resume, body.jobDescription, body.resumeText);
  const blended = blendScores(det, scoreAndGaps);

  // The rewrite prompt inserts placeholders ([X%], [NUMBER], …) instead of
  // fabricating metrics. Replace each with a realistic context-aware
  // estimate and record it, so no raw token ever reaches the user's resume.
  // The UI flags every estimate as an AI suggestion to review; export is
  // never blocked by them.
  const estimates: Estimate[] = [];
  // Also drops years-of-experience claims the resume's dates don't support.
  const scrub = (t: string) => stripUnsupportedYears(t, resume);
  const fill = (text: string, location: string): string => {
    const r = fillPlaceholdersInText(scrub(text), location);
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
    text: fillPlaceholdersInText(scrub(m.text)).text,
    condensedVersion: fillPlaceholdersInText(scrub(m.condensedVersion)).text,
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

  return { resume, result };
}

function describeError(err: unknown): { status: number; error: string } {
  // Never log resume/JD content — only the error class/message.
  console.error(
    "optimize failed:",
    err instanceof Error ? `${err.name}: ${err.message}` : "unknown error",
  );
  if (err instanceof LLMError && err.message.includes("No LLM provider")) {
    return {
      status: 503,
      error:
        "No AI provider configured. Set GROQ_API_KEY or GEMINI_API_KEY on the server (or LLM_PROVIDER=mock for a keyless demo).",
    };
  }
  if (err instanceof LLMError && err.status === 429) {
    return {
      status: 429,
      error:
        "The AI provider's free-tier rate limit is temporarily exhausted. Wait about a minute and try again (adding a GEMINI_API_KEY gives you an automatic fallback).",
    };
  }
  return { status: 502, error: "Optimization failed. Please try again in a moment." };
}

export async function POST(req: Request) {
  // Cheap in-memory gate first: protects JSON parsing and the Turnstile
  // round-trip from floods. The real LLM budget is charged AFTER verification.
  const pre = rateLimit("optimize-pre", clientIp(req), { capacity: 20, refillPerMinute: 20 });
  if (!pre.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(pre.retryAfterSeconds) } },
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

  if (!(await verifyTurnstile(body.turnstileToken, clientIp(req)))) {
    return NextResponse.json(
      { error: "Verification failed. Refresh the page and try again." },
      { status: 403 },
    );
  }

  // Verify first (free, and the cheaper gate), THEN spend LLM budget:
  // optimize = 3 units of the shared per-IP budget, recruiter review = 1.
  const limit = await llmRateLimit(req, 3);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many optimization requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const wantsStream = (req.headers.get("accept") ?? "").includes("application/x-ndjson");

  if (wantsStream) {
    const enc = new TextEncoder();
    // Stop spending LLM tokens when the client goes away (closed tab, Retry).
    const ac = new AbortController();
    req.signal.addEventListener("abort", () => ac.abort());
    const stream = new ReadableStream({
      async start(controller) {
        const send = (o: unknown) => {
          if (ac.signal.aborted) throw new Error("client disconnected");
          controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
        };
        try {
          const { resume, result } = await runPipeline(body, send);
          send({ t: "result", resume, result, runToken: issueRunToken() });
        } catch (err) {
          if (!ac.signal.aborted) {
            try {
              send({ t: "error", ...describeError(err) });
            } catch {
              /* stream already gone */
            }
          }
        } finally {
          try {
            controller.close();
          } catch {
            /* already closed/cancelled */
          }
        }
      },
      cancel() {
        ac.abort();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  }

  try {
    const { resume, result } = await runPipeline(body, () => {});
    return NextResponse.json({ resume, result, runToken: issueRunToken() });
  } catch (err) {
    const { status, error } = describeError(err);
    return NextResponse.json({ error }, { status });
  }
}
