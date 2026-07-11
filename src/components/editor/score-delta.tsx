"use client";

import { useMemo } from "react";
import { deterministicScore } from "@/lib/ats/score";
import type { Resume } from "@/lib/schema";
import { ArrowRight, TrendingUp } from "lucide-react";

/**
 * Instant before→after match score. Both numbers come from the SAME
 * deterministic scorer (pure keyword/coverage math, no LLM call), so the
 * comparison is apples-to-apples and updates live as the user edits.
 */
export function ScoreDelta({
  original,
  edited,
  jd,
}: {
  original: Resume;
  edited: Resume;
  jd: string;
}) {
  const { before, after } = useMemo(() => {
    const b = deterministicScore(original, jd).score;
    const a = deterministicScore(edited, jd).score;
    return { before: b, after: a };
  }, [original, edited, jd]);

  if (!jd.trim()) return null;
  const delta = after - before;
  const deltaColor =
    delta > 0
      ? "text-emerald-600 dark:text-emerald-400"
      : delta < 0
        ? "text-rose-600 dark:text-rose-400"
        : "text-muted-foreground";

  return (
    <div
      className="flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs"
      title="Deterministic keyword/coverage match score: your original resume vs. this edited version"
    >
      <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="font-medium">Match</span>
      <span className="tabular-nums text-muted-foreground">{before}</span>
      <ArrowRight className="h-3 w-3 text-muted-foreground" />
      <span className="font-semibold tabular-nums">{after}</span>
      {delta !== 0 && (
        <span className={`font-semibold tabular-nums ${deltaColor}`}>
          ({delta > 0 ? "+" : ""}
          {delta})
        </span>
      )}
    </div>
  );
}
