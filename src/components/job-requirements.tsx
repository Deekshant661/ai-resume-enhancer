"use client";

import { useMemo } from "react";
import {
  compareRequirements,
  extractRequirements,
  type Salary,
} from "@/lib/jd/requirements";
import type { Resume } from "@/lib/schema";

type Tone = "good" | "warn" | "muted";

interface Row {
  label: string;
  asks: string | null;
  have?: string | null;
  status?: { text: string; tone: Tone } | null;
}

const MODE = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" } as const;
const TONE: Record<Tone, string> = {
  good: "text-good",
  warn: "text-warn",
  muted: "text-muted-foreground",
};
const plural = (n: number) => `${n} year${n === 1 ? "" : "s"}`;

function formatSalary(s: Salary): string {
  const fmt = new Intl.NumberFormat(s.currency === "INR" ? "en-IN" : "en", {
    style: "currency",
    currency: s.currency,
    maximumFractionDigits: 0,
  });
  const range = s.max ? `${fmt.format(s.min)} – ${fmt.format(s.max)}` : fmt.format(s.min);
  return s.period ? `${range} per ${s.period}` : range;
}

/**
 * The posting's hard requirements next to what the resume shows. Read from
 * the job text in the browser with no AI call; anything the posting doesn't
 * state says so instead of being guessed.
 */
export function JobRequirements({ resume, jd }: { resume: Resume; jd: string }) {
  const rows = useMemo<Row[]>(() => {
    const req = extractRequirements(jd);
    const cmp = compareRequirements(req, resume);
    const { years, location } = cmp;

    const asksYears =
      req.yearsMin === null
        ? null
        : req.yearsMax
          ? `${req.yearsMin}–${plural(req.yearsMax)}`
          : `${req.yearsMin}+ ${req.yearsMin === 1 ? "year" : "years"}`;
    const yearsStatus =
      years.status === "meets"
        ? { text: "Meets it", tone: "good" as const }
        : years.status === "short" && req.yearsMin !== null && years.have !== null
          ? { text: `Short by ${plural(req.yearsMin - years.have)}`, tone: "warn" as const }
          : null;

    const locationStatus =
      location.status === "ok"
        ? { text: req.workMode === "remote" ? "Remote, no move needed" : "Same area", tone: "good" as const }
        : location.status === "differs"
          ? { text: "Different location", tone: "warn" as const }
          : null;

    return [
      {
        label: "Experience",
        asks: asksYears,
        have: years.have === null ? null : `${plural(years.have)} from your dates`,
        status: yearsStatus,
      },
      { label: "Seniority", asks: req.seniority },
      { label: "Salary", asks: req.salary && formatSalary(req.salary) },
      { label: "Work mode", asks: req.workMode && MODE[req.workMode] },
      {
        label: "Location",
        asks: req.location ?? (req.workMode === "remote" ? "Anywhere (remote)" : null),
        have: location.have,
        status: locationStatus,
      },
    ];
  }, [resume, jd]);

  return (
    <div>
      <div
        className="hidden grid-cols-[9rem_1fr_1fr_11rem] gap-4 border-b border-foreground/80 pb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground sm:grid"
        aria-hidden
      >
        <span />
        <span>The job asks</span>
        <span>Your resume</span>
        <span>Check</span>
      </div>
      <dl className="border-t border-foreground/80 sm:border-t-0">
        {rows.map((r) => (
          <div
            key={r.label}
            className="grid grid-cols-[7rem_1fr] gap-x-4 gap-y-1 border-b border-border py-3 sm:grid-cols-[9rem_1fr_1fr_11rem]"
          >
            <dt className="font-medium">{r.label}</dt>
            <dd className={r.asks ? "" : "text-muted-foreground"}>
              <span className="sr-only">The job asks: </span>
              {r.asks ?? "Not stated"}
            </dd>
            {r.have !== undefined && (
              <dd className="col-start-2 text-sm text-muted-foreground sm:col-start-auto sm:text-base">
                <span className="sr-only">Your resume: </span>
                <span className="sm:hidden" aria-hidden>
                  You:{" "}
                </span>
                {r.have ?? "Not on your resume"}
              </dd>
            )}
            {r.status && (
              <dd
                className={`col-start-2 text-sm font-medium sm:col-start-4 ${TONE[r.status.tone]}`}
              >
                {r.status.text}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </div>
  );
}
