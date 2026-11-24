"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAppStore } from "@/store/app-store";
import type { FitReport } from "@/lib/schema";
import { PAPERS, type Paper } from "@/lib/layout/sections";

export function OnePageToggle() {
  const { forceOnePage, setForceOnePage } = useAppStore();
  return (
    <div className="flex items-center gap-2">
      <Switch
        id="force-one-page"
        checked={forceOnePage}
        onCheckedChange={setForceOnePage}
      />
      <Label htmlFor="force-one-page" className="cursor-pointer text-sm">
        Force one page
      </Label>
    </div>
  );
}

const PAPER_LABEL: Record<Paper, string> = { letter: "Letter", a4: "A4" };

/** Page size for preview, fit and export (US Letter or A4). */
export function PaperToggle() {
  const { paper, setPaper } = useAppStore();
  return (
    <div role="group" aria-label="Page size" className="inline-flex border border-foreground/70 text-sm">
      {PAPERS.map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={paper === p}
          onClick={() => setPaper(p)}
          className={`px-3 py-1 ${paper === p ? "bg-foreground text-background" : "hover:bg-accent"}`}
        >
          {PAPER_LABEL[p]}
        </button>
      ))}
    </div>
  );
}

export function FitBadge({ report }: { report: FitReport }) {
  return (
    <span className="inline-flex items-center gap-2 border border-foreground/80 px-2 py-0.5 text-xs font-medium">
      <span
        className={`h-2.5 w-2.5 ${report.fitsOnePage ? "bg-good" : "bg-warn"}`}
        aria-hidden
      />
      {report.fitsOnePage ? "Fits on 1 page" : "Doesn't fit on 1 page"}
    </span>
  );
}

/**
 * Transparency entry for the one-page engine: what formatting was adjusted
 * and what content was condensed/trimmed (or is proposed for cutting).
 */
export function FitAdjustmentsPanel({ report }: { report: FitReport }) {
  const proposed = report.itemsTrimmed.filter((t) => t.startsWith("(proposed cut)"));
  const applied = report.itemsTrimmed.filter((t) => !t.startsWith("(proposed cut)"));

  if (
    report.fitsOnePage &&
    report.adjustmentsApplied.length === 0 &&
    applied.length === 0
  ) {
    return null; // nothing was needed — no panel
  }

  return (
    <section className="space-y-4 border-y border-foreground/80 py-4">
      {!report.fitsOnePage && (
        <p className="text-sm font-medium text-warn">
          Couldn&apos;t fit on one page without dropping important content.
          Review the suggested cuts below. Formatting floors (10pt font, 0.5in
          margins) were respected instead of shrinking further.
        </p>
      )}

      {report.adjustmentsApplied.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold">One-page fit adjustments</h3>
          <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-sm text-muted-foreground">
            {report.adjustmentsApplied.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      {applied.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold">Content condensed or trimmed to fit</h3>
          <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-sm text-muted-foreground">
            {applied.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {proposed.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-warn">
            Suggested cuts (not applied, lowest relevance first)
          </h3>
          <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-sm text-muted-foreground">
            {proposed.map((t, i) => (
              <li key={i}>{t.replace("(proposed cut) ", "")}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Edit your resume text (or exclude some rewrites) and re-optimize, or
            export as-is on two pages by turning off &ldquo;Force one page&rdquo;.
          </p>
        </div>
      )}
    </section>
  );
}
