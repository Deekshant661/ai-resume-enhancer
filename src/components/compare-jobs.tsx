"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_JOBS, rankJobs } from "@/lib/jd/compare";
import type { Resume } from "@/lib/schema";

/**
 * Rank the current job against up to four more postings by the deterministic
 * ATS score. Runs in the browser with no AI call; nothing is sent anywhere.
 */
export function CompareJobs({ resume, jd }: { resume: Resume; jd: string }) {
  const [others, setOthers] = useState<string[]>([""]);
  const ranked = useMemo(() => rankJobs(resume, [jd, ...others]), [resume, jd, others]);
  const set = (i: number, v: string) => setOthers((o) => o.map((x, j) => (j === i ? v : x)));

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        {others.map((text, i) => (
          <div key={i} className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor={`compare-jd-${i}`} className="text-sm font-medium">
                Job {i + 2}
              </label>
              {others.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setOthers((o) => o.filter((_, j) => j !== i))}
                  aria-label={`Remove job ${i + 2}`}
                >
                  Remove
                </Button>
              )}
            </div>
            <Textarea
              id={`compare-jd-${i}`}
              value={text}
              onChange={(e) => set(i, e.target.value)}
              placeholder="Paste another job description…"
              rows={5}
              maxLength={20000}
            />
          </div>
        ))}
        {others.length < MAX_JOBS - 1 && (
          <Button variant="outline" size="sm" onClick={() => setOthers((o) => [...o, ""])}>
            Add another job
          </Button>
        )}
      </div>

      <div>
        {ranked.length < 2 ? (
          <p className="text-sm text-muted-foreground">
            Paste at least one more job to see which fits your resume best.
          </p>
        ) : (
          <ol className="border-t border-foreground/80" data-testid="compare-ranking">
            {ranked.map((j, rank) => (
              <li key={j.index} className="border-b border-border py-3" data-job={j.index + 1}>
                <div className="flex items-baseline gap-3">
                  <span className="w-6 text-sm text-muted-foreground">{rank + 1}.</span>
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {j.index === 0 ? `${j.title} (current job)` : j.title}
                  </span>
                  <span className="font-mono text-lg tabular-nums">{j.score}</span>
                </div>
                <p className="ml-9 mt-1 text-sm text-muted-foreground">
                  {j.matched.length} of {j.matched.length + j.missing.length} keywords found
                  {j.missing.length > 0 && <> · Missing: {j.missing.slice(0, 6).join(", ")}</>}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
