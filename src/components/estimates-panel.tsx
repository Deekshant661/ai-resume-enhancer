"use client";

import { useEffect, useMemo, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useAppStore } from "@/store/app-store";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";

/**
 * "AI-estimated numbers" panel: where the AI suggested a metric it filled in
 * a realistic estimate instead of leaving a raw [X%] token. Each one is a
 * SUGGESTION to review — never a confirmed fact — but export is never
 * blocked. Also fires the one-time non-blocking notice.
 */
export function EstimatesPanel() {
  const { result, editedResume } = useAppStore();
  const estimates = useMemo(
    () => (result?.estimates ?? []).filter((e) => e.location !== "Cover letter"),
    [result],
  );

  // Which estimates has the user already replaced with a real figure?
  const editedText = editedResume ? JSON.stringify(editedResume) : null;
  const replaced = (snippet: string) =>
    editedText !== null && snippet !== "" && !editedText.includes(snippet);

  // One-time, non-blocking notice per optimization run.
  const noticed = useRef<unknown>(null);
  useEffect(() => {
    if (!result || estimates.length === 0 || noticed.current === result) return;
    noticed.current = result;
    toast.info("We added estimated numbers where your resume had blanks", {
      description:
        "Please review the highlighted figures and replace them with your real numbers in the editor. You can export at any time.",
      duration: 9000,
    });
  }, [result, estimates.length]);

  if (estimates.length === 0) return null;

  return (
    <Card className="border-sky-300 bg-sky-50/60 dark:border-sky-800 dark:bg-sky-950/30">
      <CardContent className="pt-6">
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-sky-900 dark:text-sky-300">
          <Sparkles className="h-4 w-4 shrink-0" />
          AI-estimated numbers to review ({estimates.length})
        </div>
        <p className="mb-3 text-xs text-sky-800/80 dark:text-sky-400/80">
          The AI suggested quantified impact but won&apos;t invent facts, so it
          filled in realistic estimates. They&apos;re suggestions, not sourced
          figures — swap in your real numbers in the editor. Export works
          either way.
        </p>
        <ul className="space-y-1.5">
          {estimates.map((e, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-2 text-sm">
              <Badge
                variant="outline"
                className="border-sky-400 bg-sky-100 font-mono text-sky-900 dark:border-sky-700 dark:bg-sky-900/50 dark:text-sky-200"
              >
                {e.value}
              </Badge>
              <span className="text-muted-foreground">
                {e.location}
                {replaced(e.snippet) && (
                  <span className="ml-1 text-emerald-600 dark:text-emerald-400">
                    · replaced ✓
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
