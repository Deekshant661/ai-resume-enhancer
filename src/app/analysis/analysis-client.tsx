"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { RequireResult } from "@/components/site/require-result";
import { useAppStore } from "@/store/app-store";
import { ArrowRight, RotateCcw, Sparkles } from "lucide-react";

function AnalysisContent() {
  const router = useRouter();
  const { result, reset } = useAppStore();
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
            Step 02 — Analysis
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">
              How your resume matches
            </h1>
            {result.fitReport && <FitBadge report={result.fitReport} />}
          </div>
          <p className="mt-2 text-muted-foreground">
            {result.changes.length} suggested rewrite
            {result.changes.length === 1 ? "" : "s"} · {result.gaps.length} gap
            {result.gaps.length === 1 ? "" : "s"} found
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={startOver}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Start over
          </Button>
          <Button asChild>
            <Link href="/editor">
              Continue to editor
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </header>

      <div className="space-y-6">
        {/* Score row */}
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>ATS Match Score</CardTitle>
              <CardDescription>
                Blend of keyword analysis and recruiter-style AI review
              </CardDescription>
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
                What this job asks for that your resume doesn&apos;t show —
                hover for advice
              </CardDescription>
            </CardHeader>
            <CardContent>
              <GapsPanel gaps={result.gaps} />
            </CardContent>
          </Card>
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
              <p className="text-sm leading-relaxed">{result.tailoredSummary}</p>
            </CardContent>
          </Card>
        )}

        {/* Rewrites */}
        <section>
          <h2 className="mb-1 text-xl font-semibold tracking-tight">
            Suggested changes ({result.changes.length})
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Each rewrite shows why it helps for this job. Exclude any you
            don&apos;t want before heading to the editor.
          </p>
          <div className="space-y-4">
            {result.fitReport && <FitAdjustmentsPanel report={result.fitReport} />}
            <DiffView changes={result.changes} />
          </div>
        </section>

        {/* Reordering */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Reorder suggestions</CardTitle>
            <CardDescription>
              Put your most relevant experience where recruiters look first —
              apply these by dragging in the editor
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ReorderPanel suggestions={result.reorderSuggestions} />
          </CardContent>
        </Card>

        {/* Bottom CTA */}
        <div className="flex flex-col items-center gap-2 rounded-xl border bg-slate-50 px-6 py-8 text-center">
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
