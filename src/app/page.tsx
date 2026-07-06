"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { LoadingDashboard } from "@/components/loading-dashboard";
import { ResultsDashboard } from "@/components/results-dashboard";
import { ResumeInput } from "@/components/resume-input";
import { useAppStore } from "@/store/app-store";
import type { OptimizationResult, Resume } from "@/lib/schema";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";

const MIN_RESUME_CHARS = 80;
const MIN_JD_CHARS = 50;

export default function Home() {
  const {
    resumeText,
    jdText,
    phase,
    setJdText,
    startOptimizing,
    setResults,
    failOptimizing,
  } = useAppStore();

  const canOptimize =
    resumeText.trim().length >= MIN_RESUME_CHARS &&
    jdText.trim().length >= MIN_JD_CHARS;

  const optimize = async () => {
    startOptimizing();
    try {
      const res = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: resumeText.trim(),
          jobDescription: jdText.trim(),
        }),
      });
      const data = (await res.json()) as
        | { resume: Resume; result: OptimizationResult }
        | { error: string };
      if (!res.ok || "error" in data) {
        throw new Error(
          "error" in data ? data.error : "Optimization failed. Try again.",
        );
      }
      setResults(data.resume, data.result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Optimization failed. Try again.";
      failOptimizing(message);
      toast.error(message);
    }
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-10 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5" />
          AI Resume Copilot
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Tailor your resume to any job in seconds
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
          Get an ATS match score, find skill gaps, rewrite weak sections with
          full transparency, and export a polished resume — without ever
          fabricating your experience.
        </p>
      </header>

      {phase === "results" ? (
        <ResultsDashboard />
      ) : phase === "optimizing" ? (
        <LoadingDashboard />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>1. Your resume</CardTitle>
                <CardDescription>
                  Upload a PDF/DOCX or paste the text
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResumeInput />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>2. The job description</CardTitle>
                <CardDescription>
                  Paste the posting you&apos;re applying to
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                  placeholder="Paste the full job description here…"
                  className="min-h-56 resize-y"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {jdText.length.toLocaleString()} characters
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-col items-center gap-2">
            <Button
              size="lg"
              className="px-10"
              disabled={!canOptimize}
              onClick={() => void optimize()}
            >
              <Sparkles className="mr-2 h-4 w-4" />
              Optimize my resume
            </Button>
            {!canOptimize && (
              <p className="text-xs text-muted-foreground">
                Add your resume ({MIN_RESUME_CHARS}+ characters) and the job
                description ({MIN_JD_CHARS}+ characters) to continue.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Your resume is processed in memory and never stored or logged.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
