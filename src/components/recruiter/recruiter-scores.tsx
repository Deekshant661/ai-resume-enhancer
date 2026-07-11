"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { RecruiterScore } from "@/lib/schema";
import { Cpu, Gauge, Lightbulb } from "lucide-react";

function tierColor(score: number): string {
  if (score >= 75) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 50) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
}

function barColor(score: number): string {
  if (score >= 75) return "bg-emerald-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-rose-500";
}

function ScoreRow({ s }: { s: RecruiterScore }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          {s.dimension}
          {s.improve && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Lightbulb className="h-3.5 w-3.5 cursor-help text-muted-foreground" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="text-xs">
                    <span className="font-medium">To improve:</span> {s.improve}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </span>
        <span className={`text-sm font-semibold tabular-nums ${tierColor(s.score)}`}>
          {s.score}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-all ${barColor(s.score)}`}
          style={{ width: `${s.score}%` }}
        />
      </div>
      {s.explanation && (
        <p className="mt-1 text-xs text-muted-foreground">{s.explanation}</p>
      )}
    </div>
  );
}

/**
 * The multi-dimensional recruiter score panel. Deterministic dimensions
 * (stable keyword/coverage/impact/ATS math) are grouped separately from the
 * recruiter's judgment dimensions so users can see which numbers are objective.
 */
export function RecruiterScores({ scores }: { scores: RecruiterScore[] }) {
  const deterministic = scores.filter((s) => s.basis === "deterministic");
  const judgment = scores.filter((s) => s.basis === "recruiter");

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div>
        <p className="mb-3 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <Gauge className="h-3.5 w-3.5" /> Objective (ATS &amp; keyword math)
        </p>
        <div className="space-y-4">
          {deterministic.map((s) => (
            <ScoreRow key={s.dimension} s={s} />
          ))}
        </div>
      </div>
      <div>
        <p className="mb-3 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <Cpu className="h-3.5 w-3.5" /> Recruiter judgment
        </p>
        <div className="space-y-4">
          {judgment.map((s) => (
            <ScoreRow key={s.dimension} s={s} />
          ))}
        </div>
      </div>
    </div>
  );
}
