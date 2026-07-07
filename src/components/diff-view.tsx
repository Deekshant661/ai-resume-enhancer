"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useAppStore } from "@/store/app-store";
import type { Change } from "@/lib/schema";
import { Check, Lightbulb, X } from "lucide-react";
import { Button } from "@/components/ui/button";

function ChangeCard({ change, index }: { change: Change; index: number }) {
  const accepted = useAppStore((s) => s.acceptedChanges.includes(index));
  const toggleChange = useAppStore((s) => s.toggleChange);
  const estimates = useAppStore((s) => s.result?.estimates ?? []);
  const estimate = estimates.find((e) => e.snippet && change.after.includes(e.snippet));

  return (
    <Card className={accepted ? "" : "opacity-60"}>
      <CardContent className="pt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Badge variant="secondary" className="font-normal">
            {change.section}
          </Badge>
          <Button
            variant={accepted ? "outline" : "default"}
            size="sm"
            onClick={() => toggleChange(index)}
          >
            {accepted ? (
              <>
                <X className="mr-1 h-3.5 w-3.5" /> Exclude from export
              </>
            ) : (
              <>
                <Check className="mr-1 h-3.5 w-3.5" /> Include in export
              </>
            )}
          </Button>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border bg-muted/40 p-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Original
            </p>
            <p className="text-sm leading-relaxed">{change.before}</p>
          </div>
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Optimized
            </p>
            <p className="text-sm leading-relaxed">{change.after}</p>
          </div>
        </div>

        <div className="mt-3 flex gap-2 rounded-md bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-medium">Why this changed: </span>
            {change.rationale}
            {estimate && (
              <p className="mt-1 text-xs font-medium text-sky-700 dark:text-sky-400">
                “{estimate.value}” is an AI estimate, not a sourced figure —
                review it and swap in your real number in the editor.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function DiffView({ changes }: { changes: Change[] }) {
  if (changes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No rewrites suggested — the existing wording already fits this job
        well.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {changes.map((change, i) => (
        <ChangeCard key={i} change={change} index={i} />
      ))}
    </div>
  );
}
