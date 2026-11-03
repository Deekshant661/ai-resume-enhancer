"use client";

import type { RecruiterVerdictValue } from "@/lib/schema";

const VERDICTS: Record<RecruiterVerdictValue, { label: string; mark: string }> = {
  strong: { label: "Strong match", mark: "bg-good" },
  good: { label: "Good match", mark: "bg-info" },
  moderate: { label: "Moderate match", mark: "bg-warn" },
  weak: { label: "Weak match", mark: "bg-bad" },
};

/** Verdict as a word with a colour square: the word carries the meaning, the colour only backs it up. */
export function VerdictBadge({
  verdict,
  size = "md",
}: {
  verdict: RecruiterVerdictValue;
  size?: "md" | "lg";
}) {
  const v = VERDICTS[verdict];
  return (
    <span
      className={`inline-flex items-center gap-2 border border-foreground/80 ${
        size === "lg" ? "px-3 py-1 text-base font-semibold" : "px-2 py-0.5 text-xs font-medium"
      }`}
    >
      <span className={`h-2.5 w-2.5 ${v.mark}`} aria-hidden />
      {v.label}
    </span>
  );
}
