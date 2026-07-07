"use client";

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { applyOptimizations } from "@/lib/apply";
import { findPlaceholders } from "@/lib/placeholders";
import { useAppStore } from "@/store/app-store";
import { PencilLine } from "lucide-react";

/**
 * "Needs your input" panel: lists unresolved placeholders ([X%], [NUMBER], …)
 * in the resume that would be exported right now. Export is blocked while
 * any remain.
 */
export function PlaceholderPanel() {
  const { resume, result, acceptedChanges } = useAppStore();

  const hits = useMemo(() => {
    if (!resume || !result) return [];
    return findPlaceholders(applyOptimizations(resume, result, acceptedChanges));
  }, [resume, result, acceptedChanges]);

  if (hits.length === 0) return null;

  return (
    <Card className="border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30">
      <CardContent className="pt-6">
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-amber-900 dark:text-amber-300">
          <PencilLine className="h-4 w-4 shrink-0" />
          Needs your input before export — {hits.length} placeholder
          {hits.length === 1 ? "" : "s"} to fill in
        </div>
        <p className="mb-3 text-xs text-amber-800/80 dark:text-amber-400/80">
          The AI suggested quantified metrics but won&apos;t invent numbers.
          Replace each placeholder with your real figure (in the editor), or
          exclude that rewrite. Export is blocked until these are resolved.
        </p>
        <ul className="space-y-1.5">
          {hits.map((hit, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-2 text-sm">
              <Badge
                variant="outline"
                className="border-amber-400 bg-amber-100 font-mono text-amber-900 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-200"
              >
                {hit.token}
              </Badge>
              <span className="text-muted-foreground">{hit.location}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
