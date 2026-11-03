"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppStore, type OptimizeStage } from "@/store/app-store";
import { Check, Loader2 } from "lucide-react";

const STAGES: { key: OptimizeStage; label: string }[] = [
  { key: "parse", label: "Reading your resume" },
  { key: "score", label: "Scoring against the job" },
  { key: "rewrite", label: "Rewriting weak sections" },
  { key: "cover", label: "Drafting your cover letter" },
  { key: "finalize", label: "Fitting to one page" },
];

export function LoadingDashboard() {
  const { stage, waitSeconds } = useAppStore((s) => s.progress);
  const activeIdx = stage ? STAGES.findIndex((s) => s.key === stage) : -1;

  // Count the provider's rate-limit wait down locally between server events.
  const [remaining, setRemaining] = useState<number | null>(null);
  const [prevWait, setPrevWait] = useState<number | null>(null);
  if (waitSeconds !== prevWait) {
    // Adjust state during render when the prop changes (no effect needed).
    setPrevWait(waitSeconds);
    setRemaining(waitSeconds);
  }
  useEffect(() => {
    if (remaining === null || remaining <= 0) return;
    const id = setTimeout(() => setRemaining((r) => (r === null ? r : r - 1)), 1000);
    return () => clearTimeout(id);
  }, [remaining]);

  const statusText =
    remaining !== null && remaining > 0
      ? `Waiting ${remaining}s for the AI provider's free-tier rate limit, then continuing…`
      : activeIdx >= 0
        ? `${STAGES[activeIdx].label}… (step ${activeIdx + 1} of ${STAGES.length})`
        : "Starting…";

  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-md space-y-3">
        <p
          role="status"
          className="text-center text-sm font-medium text-muted-foreground"
        >
          {statusText}
        </p>
        <ol className="space-y-1.5" aria-label="Analysis progress">
          {STAGES.map((st, i) => {
            const done = i < activeIdx;
            const active = i === activeIdx;
            return (
              <li
                key={st.key}
                aria-current={active ? "step" : undefined}
                className={`flex items-center gap-2 text-sm ${
                  done || active ? "text-foreground" : "text-muted-foreground/60"
                }`}
              >
                {done ? (
                  <Check className="h-4 w-4 text-good" aria-hidden />
                ) : active ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
                ) : (
                  <span className="h-4 w-4 border" aria-hidden />
                )}
                {st.label}
                <span className="sr-only">
                  {done ? " (done)" : active ? " (in progress)" : " (pending)"}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-48" />
            </CardHeader>
            <CardContent className="space-y-3">
              {i === 0 ? (
                <div className="flex justify-center py-4">
                  <Skeleton className="h-24 w-48" />
                </div>
              ) : (
                <>
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-4/6" />
                  <Skeleton className="h-4 w-full" />
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-56" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
