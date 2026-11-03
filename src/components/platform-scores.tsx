"use client";

import { useMemo, useState } from "react";
import { scoreAllPlatforms } from "@/lib/ats/platforms";
import type { Resume } from "@/lib/schema";

const STRATEGY_LABEL = {
  exact: "Literal keyword match",
  fuzzy: "Synonym-aware match",
  semantic: "Semantic match",
} as const;

/**
 * Six scores from six simulated ATS platforms (Workday, Taleo, SuccessFactors,
 * iCIMS, Greenhouse, Lever). Pure deterministic math in the browser — no API
 * call, nothing leaves the page.
 */
export function PlatformScores({ resume, jd }: { resume: Resume; jd: string }) {
  const results = useMemo(() => scoreAllPlatforms(resume, jd), [resume, jd]);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <ul className="border-t border-foreground/80">
        {results.map((r) => {
          const expanded = open === r.name;
          return (
            <li key={r.name} className="border-b border-border">
              <button
                type="button"
                className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-3 text-left sm:grid-cols-[12rem_1fr_4rem_11rem]"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : r.name)}
              >
                <span>
                  <span className="block font-medium">{r.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {STRATEGY_LABEL[r.strategy]}
                  </span>
                </span>
                <span className="num text-right text-2xl font-semibold sm:order-3">
                  {r.score}
                </span>
                <span
                  role="progressbar"
                  aria-label={`${r.name} score`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={r.score}
                  className="col-span-2 h-1 bg-muted sm:order-2 sm:col-span-1"
                >
                  <span
                    className="block h-full bg-foreground"
                    style={{ width: `${r.score}%` }}
                  />
                </span>
                <span
                  className={`col-span-2 text-sm sm:order-4 sm:col-span-1 ${r.passes ? "text-good" : "text-bad"}`}
                >
                  {r.passes ? "Likely passes" : "Likely filtered"} (cutoff{" "}
                  {r.passingScore})
                </span>
              </button>

              {expanded && (
                <div className="space-y-3 pb-4 text-sm">
                  <p className="text-muted-foreground">{r.description}</p>
                  <ul className="max-w-md space-y-1">
                    {r.parts.map((p) => (
                      <li key={p.label} className="flex justify-between border-b border-border py-1">
                        <span>{p.label}</span>
                        <span className="num text-muted-foreground">{p.score}</span>
                      </li>
                    ))}
                  </ul>
                  {r.suggestions.length > 0 && (
                    <ul className="list-disc space-y-1 pl-4">
                      {r.suggestions.slice(0, 5).map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        Simulations based on each platform&apos;s public documentation, not the
        vendors&apos; actual algorithms. Not affiliated with or endorsed by any
        of them. Model adapted from{" "}
        <a
          className="underline"
          href="https://github.com/sunnypatell/ats-screener"
          target="_blank"
          rel="noreferrer"
        >
          ats-screener
        </a>{" "}
        (MIT).
      </p>
    </div>
  );
}
