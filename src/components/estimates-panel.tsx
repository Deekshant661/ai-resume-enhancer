"use client";

import { useEffect, useMemo, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { useAppStore } from "@/store/app-store";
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
    <section className="border-y border-foreground/80 py-4">
      <h3 className="text-base font-semibold">
        AI-estimated numbers to review ({estimates.length})
      </h3>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        The AI suggested quantified impact but won&apos;t invent facts, so it
        filled in realistic estimates. They are suggestions, not sourced
        figures. Swap in your real numbers in the editor; export works either
        way.
      </p>
      <ul className="mt-3 space-y-1.5">
        {estimates.map((e, i) => (
          <li key={i} className="flex flex-wrap items-baseline gap-2 text-sm">
            <Badge variant="outline" className="num font-semibold">
              {e.value}
            </Badge>
            <span className="text-muted-foreground">
              {e.location}
              {replaced(e.snippet) && (
                <span className="ml-1 text-good"> · replaced</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
