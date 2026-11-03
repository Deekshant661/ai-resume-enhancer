"use client";

import type { RecruiterScore } from "@/lib/schema";

function tierText(score: number): string {
  if (score >= 75) return "text-good";
  if (score >= 50) return "text-warn";
  return "text-bad";
}

function ScoreRow({ s }: { s: RecruiterScore }) {
  return (
    <li className="border-b border-border py-3 last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">{s.dimension}</span>
        <span className={`num text-sm font-semibold ${tierText(s.score)}`}>
          {s.score}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={s.dimension}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={s.score}
        className="mt-1.5 h-1 w-full bg-muted"
      >
        <div className="h-full bg-foreground" style={{ width: `${s.score}%` }} />
      </div>
      {s.explanation && (
        <p className="mt-1.5 text-xs text-muted-foreground">{s.explanation}</p>
      )}
      {s.improve && (
        <p className="mt-1 text-xs">
          <span className="font-medium">To improve:</span> {s.improve}
        </p>
      )}
    </li>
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
        <h3 className="border-b border-foreground/80 pb-2 text-base font-semibold">
          Objective: ATS and keyword math
        </h3>
        <ul>
          {deterministic.map((s) => (
            <ScoreRow key={s.dimension} s={s} />
          ))}
        </ul>
      </div>
      <div>
        <h3 className="border-b border-foreground/80 pb-2 text-base font-semibold">
          Recruiter judgment
        </h3>
        <ul>
          {judgment.map((s) => (
            <ScoreRow key={s.dimension} s={s} />
          ))}
        </ul>
      </div>
    </div>
  );
}
