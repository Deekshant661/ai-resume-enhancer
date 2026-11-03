"use client";

function scoreText(score: number): string {
  if (score >= 75) return "text-good";
  if (score >= 50) return "text-warn";
  return "text-bad";
}

/** The headline match score: a large mono number over a hairline bar (replaces the old ring). */
export function ScoreRing({ score }: { score: number }) {
  return (
    <div className="w-full max-w-xs">
      <p className={`num text-6xl font-semibold leading-none ${scoreText(score)}`}>
        {score}
        <span className="text-2xl text-muted-foreground">/100</span>
      </p>
      <div
        role="progressbar"
        aria-label="ATS match score"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        className="mt-3 h-1 w-full bg-muted"
      >
        <div className="h-full bg-foreground" style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}
