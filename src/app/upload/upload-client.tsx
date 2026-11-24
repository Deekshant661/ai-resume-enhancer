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
import { readOptimizeStream } from "@/lib/optimize-stream";
import { Turnstile } from "@/components/turnstile";
import { useState } from "react";
import { toast } from "sonner";
import { OpenProjectButton } from "@/components/project-file";
import { JobImport } from "@/components/job-import";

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
    setProgress,
    setResults,
    failOptimizing,
  } = useAppStore();

  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined;
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [turnstileError, setTurnstileError] = useState<string | null>(null);

  const canOptimize =
    resumeText.trim().length >= MIN_RESUME_CHARS &&
    jdText.trim().length >= MIN_JD_CHARS &&
    (!siteKey || !!turnstileToken);

  const optimize = async () => {
    startOptimizing();
    try {
      const res = await fetch("/api/optimize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Ask for the NDJSON progress stream (stage + rate-limit waits).
          Accept: "application/x-ndjson",
        },
        body: JSON.stringify({
          resumeText: resumeText.trim(),
          jobDescription: jdText.trim(),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      // Validation/rate-limit rejections arrive as plain JSON before streaming.
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Optimization failed. Try again.");
      }

      const done = await readOptimizeStream(res.body, setProgress);
      setResults(done.resume, done.result, done.runToken);
      router.push("/analysis");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Optimization failed. Try again.";
      failOptimizing(message);
      toast.error(message);
      // Turnstile tokens are single use; get a fresh one for the retry.
      setTurnstileReset((n) => n + 1);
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
        <h1 className="text-3xl font-semibold sm:text-4xl">
          Your resume and the job
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Add both and we&apos;ll score the match, find the gaps, and draft the
          rewrites. Analysis takes about a minute.
        </p>
        <div className="mt-4 flex items-center gap-3 text-sm text-muted-foreground">
          <OpenProjectButton />
          <span>Continue a project you saved earlier.</span>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your resume</CardTitle>
            <CardDescription>Upload a PDF/DOCX or paste the text</CardDescription>
          </CardHeader>
          <CardContent>
            <ResumeInput />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>The job description</CardTitle>
            <CardDescription>Import it from a job link, or paste the posting</CardDescription>
          </CardHeader>
          <CardContent>
            <JobImport onImport={setJdText} />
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
        <Turnstile
          siteKey={siteKey}
          onToken={(t) => {
            setTurnstileToken(t);
            if (t) setTurnstileError(null);
          }}
          onError={setTurnstileError}
          resetSignal={turnstileReset}
        />
        {turnstileError && (
          <p role="alert" className="max-w-md text-center text-sm text-destructive">
            {turnstileError}
          </p>
        )}
        <Button
          size="lg"
          disabled={!canOptimize}
          onClick={() => void optimize()}
        >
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
    </main>
  );
}
