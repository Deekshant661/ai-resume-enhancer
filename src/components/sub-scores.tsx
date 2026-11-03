"use client";

import { Progress } from "@/components/ui/progress";
import type { SubScores } from "@/lib/schema";

const LABELS: { key: keyof SubScores; label: string; hint: string }[] = [
  { key: "keywordMatch", label: "Keyword match", hint: "JD terms found in your resume" },
  { key: "skillsCoverage", label: "Skills coverage", hint: "Required skills you demonstrate" },
  { key: "formatting", label: "ATS formatting", hint: "Structure & completeness" },
  { key: "quantification", label: "Quantified impact", hint: "Bullets with measurable results" },
];

export function SubScoreBars({ subScores }: { subScores: SubScores }) {
  return (
    <div className="w-full space-y-4">
      {LABELS.map(({ key, label, hint }) => (
        <div key={key}>
          <div className="mb-1 flex items-baseline justify-between">
            <span className="text-sm font-medium">{label}</span>
            <span className="text-sm tabular-nums text-muted-foreground">
              {subScores[key]}%
            </span>
          </div>
          <Progress value={subScores[key]} aria-label={label} className="h-2" />
          <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
        </div>
      ))}
    </div>
  );
}
