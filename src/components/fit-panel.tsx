"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAppStore } from "@/store/app-store";
import type { FitReport } from "@/lib/schema";
import { AlertTriangle, CheckCircle2, Ruler, Scissors } from "lucide-react";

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

export function FitBadge({ report }: { report: FitReport }) {
  if (report.fitsOnePage) {
    return (
      <Badge
        variant="outline"
        className="border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
      >
        <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Fits on 1 page
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
    >
      <AlertTriangle className="mr-1 h-3.5 w-3.5" /> Doesn&apos;t fit on 1 page
    </Badge>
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
    <Card
      className={
        report.fitsOnePage
          ? ""
          : "border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/30"
      }
    >
      <CardContent className="pt-6">
        {!report.fitsOnePage && (
          <div className="mb-3 flex gap-2 text-sm font-medium text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            Couldn&apos;t fit on one page without dropping important content —
            review the suggested cuts below. Formatting floors (10pt font,
            0.5in margins) were respected instead of shrinking further.
          </div>
        )}

        {report.adjustmentsApplied.length > 0 && (
          <div className="mb-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
              <Ruler className="h-4 w-4 text-muted-foreground" />
              One-page fit adjustments
            </p>
            <ul className="list-inside list-disc space-y-0.5 text-sm text-muted-foreground">
              {report.adjustmentsApplied.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        )}

        {applied.length > 0 && (
          <div className="mb-1">
            <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
              <Scissors className="h-4 w-4 text-muted-foreground" />
              Content condensed or trimmed to fit
            </p>
            <ul className="list-inside list-disc space-y-0.5 text-sm text-muted-foreground">
              {applied.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        )}

        {proposed.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-amber-800 dark:text-amber-300">
              Suggested cuts (not applied — lowest-relevance first):
            </p>
            <ul className="list-inside list-disc space-y-0.5 text-sm text-muted-foreground">
              {proposed.map((t, i) => (
                <li key={i}>{t.replace("(proposed cut) ", "")}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Edit your resume text (or exclude some rewrites) and re-optimize,
              or export as-is on two pages by turning off “Force one page”.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
