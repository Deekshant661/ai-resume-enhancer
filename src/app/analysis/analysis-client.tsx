"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DiffView } from "@/components/diff-view";
import { EstimatesPanel } from "@/components/estimates-panel";
import { FitAdjustmentsPanel, FitBadge } from "@/components/fit-panel";
import { GapsPanel } from "@/components/gaps-panel";
import { JobRequirements } from "@/components/job-requirements";
import { CompareJobs } from "@/components/compare-jobs";
import { SaveProjectButton } from "@/components/project-file";
import { InterviewPrep } from "@/components/interview-prep";
import { Outreach } from "@/components/outreach";
import { PlatformScores } from "@/components/platform-scores";
import { ReorderPanel } from "@/components/reorder-panel";
import { ScoreRing } from "@/components/score-ring";
import { SubScoreBars } from "@/components/sub-scores";
import { RecruiterScores } from "@/components/recruiter/recruiter-scores";
import { ReviewSectionCard } from "@/components/recruiter/review-section-card";
import { VerdictBadge } from "@/components/recruiter/verdict-badge";
import { RequireResult } from "@/components/site/require-result";
import { useAppStore } from "@/store/app-store";
import { RecruiterReviewSchema } from "@/lib/schema";
import { RefreshCw, RotateCcw } from "lucide-react";

function ReviewLoading() {
  return (
    <section className="border-y border-foreground/80 py-10" role="status">
      <p className="text-lg font-semibold">Your recruiter is reviewing&hellip;</p>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Reading your resume against the job the way a hiring manager would:
        strengths, concerns and a verdict. This takes a few seconds.
      </p>
    </section>
  );
}

function AnalysisContent() {
  const router = useRouter();
  const { result, resume, jdText, runToken, recruiterReview, setRecruiterReview, reset } =
    useAppStore();
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);

  const generate = useCallback(async () => {
    if (inFlight.current || !resume || !jdText || !result) return;
    inFlight.current = true;
    try {
      const res = await fetch("/api/recruiter-review", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(runToken ? { "x-run-token": runToken } : {}),
        },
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
      inFlight.current = false;
    }
  }, [resume, jdText, result, runToken, setRecruiterReview]);

  // Derived, not stored: loading until a review arrives or a failure is shown.
  const loading = !!(resume && jdText && result) && !recruiterReview && !failed;

  useEffect(() => {
    // Syncs with the network on mount/retry; state is only set after the await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!recruiterReview && !failed) void generate();
  }, [recruiterReview, failed, generate]);

  if (!result) return null;

  const startOver = () => {
    reset();
    router.push("/upload");
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold sm:text-4xl">
              A recruiter&apos;s read of your resume
            </h1>
            {recruiterReview && (
              <VerdictBadge verdict={recruiterReview.verdict} size="lg" />
            )}
          </div>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            An experienced hiring manager&apos;s honest take on whether you&apos;d
            get shortlisted for this job, and exactly what to fix.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SaveProjectButton variant="ghost" />
          <Button variant="ghost" onClick={startOver}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Start over
          </Button>
          <Button asChild>
            <Link href="/editor">Edit &amp; export</Link>
          </Button>
        </div>
      </header>

      <div className="space-y-12">
        {loading && <ReviewLoading />}

        {failed && !recruiterReview && (
          <section className="border-y border-foreground/80 py-6">
            <p className="font-semibold">
              The recruiter review didn&apos;t come through.
            </p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Your ATS analysis below is still available. You can retry the
              recruiter review; free-tier limits reset within a minute.
            </p>
            <Button className="mt-3" onClick={() => setFailed(false)}>
              <RefreshCw className="mr-2 h-4 w-4" /> Retry review
            </Button>
          </section>
        )}

        {recruiterReview && (
          <>
            <section className="grid gap-4 lg:grid-cols-12 lg:gap-10">
              <h2 className="text-2xl font-semibold lg:col-span-4">
                First impression
              </h2>
              <div className="max-w-2xl space-y-4 lg:col-span-8">
                <p className="leading-relaxed">{recruiterReview.firstImpression}</p>
                {recruiterReview.recruiterNote && (
                  <blockquote className="border-y border-border py-3 italic leading-relaxed">
                    &ldquo;{recruiterReview.recruiterNote}&rdquo;
                  </blockquote>
                )}
                {recruiterReview.verdictRationale && (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {recruiterReview.verdictRationale}
                  </p>
                )}
              </div>
            </section>

            <section>
              <h2 className="mb-4 text-2xl font-semibold">Scores</h2>
              <RecruiterScores scores={recruiterReview.scores} />
            </section>

            <section>
              <h2 className="mb-2 text-2xl font-semibold">
                Section-by-section review
              </h2>
              <div className="border-b border-border">
                {recruiterReview.sections.map((s) => (
                  <ReviewSectionCard key={s.key} section={s} />
                ))}
              </div>
            </section>
          </>
        )}

        {resume && (
          <section aria-labelledby="job-requirements">
            <h2 id="job-requirements" className="text-2xl font-semibold">
              Job requirements
            </h2>
            <p className="mb-4 mt-1 max-w-2xl text-sm text-muted-foreground">
              The hard requirements in the posting next to what your resume
              shows. Read straight from the job text; anything it doesn&apos;t
              state is left blank, never guessed.
            </p>
            <JobRequirements resume={resume} jd={jdText} />
          </section>
        )}

        <section>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-semibold">ATS and keyword details</h2>
            {result.fitReport && <FitBadge report={result.fitReport} />}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            The raw match numbers behind the review: {result.gaps.length} gap
            {result.gaps.length === 1 ? "" : "s"} found.
          </p>
          <div className="mt-6 grid gap-8 border-t border-foreground/80 pt-6 lg:grid-cols-3">
            <div>
              <h3 className="mb-3 font-semibold">ATS match score</h3>
              <ScoreRing score={result.overallScore} />
              <p className="mt-2 text-xs text-muted-foreground">
                Keyword model blended with the AI&apos;s semantic read.
              </p>
            </div>
            <div>
              <h3 className="mb-3 font-semibold">Where the score comes from</h3>
              <SubScoreBars subScores={result.subScores} />
            </div>
            <div>
              <h3 className="mb-3 font-semibold">Skill gaps</h3>
              <GapsPanel gaps={result.gaps} />
            </div>
          </div>
        </section>

        {resume && (
          <section>
            <h2 className="text-2xl font-semibold">How each ATS would score you</h2>
            <p className="mb-4 mt-1 max-w-2xl text-sm text-muted-foreground">
              Platforms differ: Taleo matches keywords literally, iCIMS is
              synonym-aware, Greenhouse and Lever are lenient. One number hides
              that. Select a platform for its breakdown.
            </p>
            <PlatformScores resume={resume} jd={jdText} />
          </section>
        )}

        {resume && (
          <section aria-labelledby="interview-prep">
            <h2 id="interview-prep" className="text-2xl font-semibold">
              Interview prep
            </h2>
            <p className="mb-4 mt-1 max-w-2xl text-sm text-muted-foreground">
              The questions this job is likely to bring up, with talking points
              taken only from your resume. Where the job asks for something you
              don&apos;t have, it helps you answer honestly.
            </p>
            <InterviewPrep resume={resume} jd={jdText} />
          </section>
        )}

        {resume && (
          <section aria-labelledby="outreach">
            <h2 id="outreach" className="text-2xl font-semibold">
              Reach out
            </h2>
            <p className="mb-4 mt-1 max-w-2xl text-sm text-muted-foreground">
              A LinkedIn note and a short email to the recruiter or hiring
              manager, using only what your resume shows. Read them before you
              send.
            </p>
            <Outreach resume={resume} jd={jdText} />
          </section>
        )}

        {resume && (
          <section aria-labelledby="compare-jobs">
            <h2 id="compare-jobs" className="text-2xl font-semibold">
              Compare jobs
            </h2>
            <p className="mb-4 mt-1 max-w-2xl text-sm text-muted-foreground">
              Paste up to four more postings to see which one your resume fits
              best. Ranked by the keyword score alone, in your browser, with no
              AI call.
            </p>
            <CompareJobs resume={resume} jd={jdText} />
          </section>
        )}

        <section className="space-y-5">
          <div>
            <h2 className="text-2xl font-semibold">
              Optimization suggestions ({result.changes.length})
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Rewrites you can accept or exclude. Apply and fine-tune them in
              the editor.
            </p>
          </div>
          <EstimatesPanel />
          {result.tailoredSummary && (
            <div className="grid gap-2 lg:grid-cols-12 lg:gap-10">
              <h3 className="font-semibold lg:col-span-4">
                Tailored professional summary
              </h3>
              <div className="max-w-2xl lg:col-span-8">
                <p className="leading-relaxed">{result.tailoredSummary}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Written for this application and included in exports.
                </p>
              </div>
            </div>
          )}
          {result.fitReport && <FitAdjustmentsPanel report={result.fitReport} />}
          <DiffView changes={result.changes} />
          {result.reorderSuggestions.length > 0 && (
            <div>
              <h3 className="font-semibold">Reorder suggestions</h3>
              <p className="mb-2 text-sm text-muted-foreground">
                Put your most relevant experience where recruiters look first.
                Apply them in the editor.
              </p>
              <ReorderPanel suggestions={result.reorderSuggestions} />
            </div>
          )}
        </section>

        <section className="flex flex-col items-start gap-3 border-t border-foreground/80 pt-8">
          <h2 className="text-2xl font-semibold">Ready to polish and export?</h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            The editor shows your optimized resume exactly as it will export.
            Edit anything in place, check the one-page fit, and download.
          </p>
          <Button asChild size="lg">
            <Link href="/editor">Continue to editor</Link>
          </Button>
        </section>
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
