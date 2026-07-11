"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DiffView } from "@/components/diff-view";
import { EstimatesPanel } from "@/components/estimates-panel";
import { FitAdjustmentsPanel, FitBadge } from "@/components/fit-panel";
import { GapsPanel } from "@/components/gaps-panel";
import { ReorderPanel } from "@/components/reorder-panel";
import { ScoreRing } from "@/components/score-ring";
import { SubScoreBars } from "@/components/sub-scores";
import { RecruiterScores } from "@/components/recruiter/recruiter-scores";
import { ReviewSectionCard } from "@/components/recruiter/review-section-card";
import { VerdictBadge } from "@/components/recruiter/verdict-badge";
import { RequireResult } from "@/components/site/require-result";
import { useAppStore } from "@/store/app-store";
import { RecruiterReviewSchema } from "@/lib/schema";
import {
  ArrowRight,
  Loader2,
  Quote,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";

function ReviewLoading() {
  return (
    <Card className="border-primary/20 bg-accent/30 shadow-sm">
      <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-lg font-medium">Your recruiter is reviewing…</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Reading your resume against the job the way a hiring manager would —
          strengths, concerns, and a verdict. This takes a few seconds.
        </p>
      </CardContent>
    </Card>
  );
}

function AnalysisContent() {
  const router = useRouter();
  const { result, resume, jdText, recruiterReview, setRecruiterReview, reset } =
    useAppStore();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);

  const generate = useCallback(async () => {
    if (inFlight.current || !resume || !jdText || !result) return;
    inFlight.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/recruiter-review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          resume,
          jobDescription: jdText,
          gaps: result.gaps,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Review failed");
      setRecruiterReview(RecruiterReviewSchema.parse(data.recruiterReview));
    } catch (err) {
      setFailed(true);
      toast.error(
        err instanceof Error ? err.message : "Couldn't generate the review.",
      );
    } finally {
      setLoading(false);
      inFlight.current = false;
    }
  }, [resume, jdText, result, setRecruiterReview]);

  useEffect(() => {
    if (!recruiterReview && !failed) void generate();
  }, [recruiterReview, failed, generate]);

  if (!result) return null;

  const startOver = () => {
    reset();
    router.push("/upload");
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            Step 02 — Recruiter Review
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">
              A recruiter&apos;s read of your resume
            </h1>
            {recruiterReview && (
              <VerdictBadge verdict={recruiterReview.verdict} size="lg" />
            )}
          </div>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Not just a keyword score — an experienced hiring manager&apos;s honest
            take on whether you&apos;d get shortlisted for this job, and exactly
            what to fix.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={startOver}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Start over
          </Button>
          <Button asChild>
            <Link href="/editor">
              Edit &amp; export
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </header>

      <div className="space-y-6">
        {/* --- The recruiter review (flagship) --- */}
        {loading && <ReviewLoading />}

        {failed && !recruiterReview && (
          <Card className="border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/30">
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <p className="font-medium">
                The recruiter review didn&apos;t come through.
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Your ATS analysis below is still available. You can retry the
                recruiter review — free-tier limits reset within a minute.
              </p>
              <Button onClick={generate}>
                <RefreshCw className="mr-2 h-4 w-4" /> Retry review
              </Button>
            </CardContent>
          </Card>
        )}

        {recruiterReview && (
          <>
            {/* Verdict + first impression + note */}
            <Card className="border-primary/20 bg-accent/30 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  First impression
                </CardTitle>
                <CardDescription>
                  What a recruiter notices in the first 10–15 seconds
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed">
                  {recruiterReview.firstImpression}
                </p>
                {recruiterReview.recruiterNote && (
                  <div className="rounded-lg border-l-2 border-primary bg-background/60 p-4">
                    <Quote className="mb-1 h-4 w-4 text-primary" />
                    <p className="text-sm italic leading-relaxed">
                      {recruiterReview.recruiterNote}
                    </p>
                  </div>
                )}
                {recruiterReview.verdictRationale && (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {recruiterReview.verdictRationale}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Multi-dimensional scores */}
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>How you score across the board</CardTitle>
                <CardDescription>
                  Objective ATS/keyword math alongside recruiter judgment — hover
                  the 💡 for how to raise each one
                </CardDescription>
              </CardHeader>
              <CardContent>
                <RecruiterScores scores={recruiterReview.scores} />
              </CardContent>
            </Card>

            {/* Per-area review */}
            <section className="space-y-4">
              <h2 className="text-xl font-semibold tracking-tight">
                Section-by-section review
              </h2>
              <div className="grid gap-4">
                {recruiterReview.sections.map((s) => (
                  <ReviewSectionCard key={s.key} section={s} />
                ))}
              </div>
            </section>
          </>
        )}

        {/* --- ATS details (folded in as a supporting section) --- */}
        <section className="space-y-4 border-t pt-8">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-semibold tracking-tight">
                ATS &amp; keyword details
              </h2>
              {result.fitReport && <FitBadge report={result.fitReport} />}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              The raw match numbers behind the review — {result.gaps.length} gap
              {result.gaps.length === 1 ? "" : "s"} found.
            </p>
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>ATS Match Score</CardTitle>
                <CardDescription>Keyword + semantic blend</CardDescription>
              </CardHeader>
              <CardContent className="flex justify-center pb-8">
                <ScoreRing score={result.overallScore} />
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>Sub-scores</CardTitle>
                <CardDescription>Where the score comes from</CardDescription>
              </CardHeader>
              <CardContent>
                <SubScoreBars subScores={result.subScores} />
              </CardContent>
            </Card>
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>Skill gaps</CardTitle>
                <CardDescription>
                  What the job asks for that your resume doesn&apos;t show
                </CardDescription>
              </CardHeader>
              <CardContent>
                <GapsPanel gaps={result.gaps} />
              </CardContent>
            </Card>
          </div>
        </section>

        {/* --- Optimization suggestions (rewrites/estimates/reorder) --- */}
        <section className="space-y-4 border-t pt-8">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              Optimization suggestions ({result.changes.length})
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Transparent rewrites you can accept or exclude — apply and fine-tune
              them in the editor.
            </p>
          </div>
          <EstimatesPanel />
          {result.tailoredSummary && (
            <Card className="border-primary/25 bg-accent/40 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4" /> Tailored professional summary
                </CardTitle>
                <CardDescription>
                  Written for this specific application — included in exports
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed">
                  {result.tailoredSummary}
                </p>
              </CardContent>
            </Card>
          )}
          {result.fitReport && <FitAdjustmentsPanel report={result.fitReport} />}
          <DiffView changes={result.changes} />
          {result.reorderSuggestions.length > 0 && (
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>Reorder suggestions</CardTitle>
                <CardDescription>
                  Put your most relevant experience where recruiters look first
                  — apply by dragging in the editor
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ReorderPanel suggestions={result.reorderSuggestions} />
              </CardContent>
            </Card>
          )}
        </section>

        {/* Bottom CTA */}
        <div className="flex flex-col items-center gap-2 rounded-xl border bg-slate-50 px-6 py-8 text-center dark:bg-slate-900/40">
          <h2 className="text-xl font-semibold tracking-tight">
            Ready to polish and export?
          </h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            The editor shows your optimized resume exactly as it will export —
            edit anything in place, check the one-page fit, and download.
          </p>
          <Button asChild size="lg" className="mt-3">
            <Link href="/editor">
              Continue to editor
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}

export function AnalysisClient() {
  return (
    <RequireResult>
      <AnalysisContent />
    </RequireResult>
  );
}
