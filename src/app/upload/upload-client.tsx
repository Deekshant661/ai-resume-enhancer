"use client";

import { useRouter } from "next/navigation";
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
import { ResumeInput } from "@/components/resume-input";
import { useAppStore } from "@/store/app-store";
import type { OptimizationResult, Resume } from "@/lib/schema";
import { ArrowRight, Sparkles } from "lucide-react";
import { toast } from "sonner";

const MIN_RESUME_CHARS = 80;
const MIN_JD_CHARS = 50;

export function UploadClient() {
  const router = useRouter();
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
      router.push("/analysis");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Optimization failed. Try again.";
      failOptimizing(message);
      toast.error(message);
    }
  };

  if (phase === "optimizing") {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <LoadingDashboard />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <header className="mb-8">
        <p className="font-mono text-xs uppercase tracking-wider text-primary">
          Step 01 — Upload
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Your resume and the job
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Add both and we&apos;ll score the match, find the gaps, and draft the
          rewrites — analysis takes about a minute.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Your resume</CardTitle>
            <CardDescription>Upload a PDF/DOCX or paste the text</CardDescription>
          </CardHeader>
          <CardContent>
            <ResumeInput />
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>The job description</CardTitle>
            <CardDescription>Paste the posting you&apos;re applying to</CardDescription>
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

      <div className="mt-8 flex flex-col items-center gap-2">
        <Button
          size="lg"
          className="h-12 px-8 text-base"
          disabled={!canOptimize}
          onClick={() => void optimize()}
        >
          <Sparkles className="mr-2 h-4 w-4" />
          Optimize my resume
          <ArrowRight className="ml-2 h-4 w-4" />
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
    </main>
  );
}
