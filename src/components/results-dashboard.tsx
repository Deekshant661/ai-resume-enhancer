"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CoverLetterView } from "@/components/cover-letter";
import { DiffView } from "@/components/diff-view";
import { ExportButtons } from "@/components/export-buttons";
import {
  FitAdjustmentsPanel,
  FitBadge,
  OnePageToggle,
} from "@/components/fit-panel";
import { PlaceholderPanel } from "@/components/placeholder-panel";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// The editor (with dnd-kit) is heavy — load it only when its tab is opened.
const ResumeEditor = dynamic(
  () => import("@/components/editor/resume-editor").then((m) => m.ResumeEditor),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full" /> },
);
import { GapsPanel } from "@/components/gaps-panel";
import { ReorderPanel } from "@/components/reorder-panel";
import { ScoreRing } from "@/components/score-ring";
import { SubScoreBars } from "@/components/sub-scores";
import { useAppStore } from "@/store/app-store";
import { RotateCcw, Sparkles } from "lucide-react";

export function ResultsDashboard() {
  const { resume, result, reset } = useAppStore();
  if (!resume || !result) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">
              Optimization results
            </h2>
            {result.fitReport && <FitBadge report={result.fitReport} />}
          </div>
          <p className="text-sm text-muted-foreground">
            {result.changes.length} suggested rewrite
            {result.changes.length === 1 ? "" : "s"} · {result.gaps.length} gap
            {result.gaps.length === 1 ? "" : "s"} found
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <OnePageToggle />
          <ExportButtons />
          <Button variant="ghost" onClick={reset}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Start over
          </Button>
        </div>
      </div>

      <PlaceholderPanel />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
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

        <Card>
          <CardHeader>
            <CardTitle>Sub-scores</CardTitle>
            <CardDescription>Where the score comes from</CardDescription>
          </CardHeader>
          <CardContent>
            <SubScoreBars subScores={result.subScores} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skill gaps</CardTitle>
            <CardDescription>
              What this job asks for that your resume doesn&apos;t show — hover
              for advice
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GapsPanel gaps={result.gaps} />
          </CardContent>
        </Card>
      </div>

      {result.tailoredSummary && (
        <Card className="border-primary/30 bg-primary/5">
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

      <Tabs defaultValue="changes">
        <TabsList>
          <TabsTrigger value="changes">
            Suggested changes ({result.changes.length})
          </TabsTrigger>
          <TabsTrigger value="editor">Edit resume</TabsTrigger>
          <TabsTrigger value="reorder">Reordering</TabsTrigger>
          <TabsTrigger value="cover-letter">Cover letter</TabsTrigger>
        </TabsList>

        <TabsContent value="editor" className="mt-4">
          <ResumeEditor />
        </TabsContent>

        <TabsContent value="changes" className="mt-4 space-y-4">
          {result.fitReport && <FitAdjustmentsPanel report={result.fitReport} />}
          <DiffView changes={result.changes} />
        </TabsContent>

        <TabsContent value="reorder" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Reorder suggestions</CardTitle>
              <CardDescription>
                Put your most relevant experience where recruiters look first
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ReorderPanel suggestions={result.reorderSuggestions} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cover-letter" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Tailored cover letter</CardTitle>
              <CardDescription>
                Generated from your real experience — review before sending
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CoverLetterView letter={result.coverLetter} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
