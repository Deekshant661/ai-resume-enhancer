"use client";

import { useAppStore } from "@/store/app-store";
import type { Change } from "@/lib/schema";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";

function ChangeCard({ change, index }: { change: Change; index: number }) {
  const accepted = useAppStore((s) => s.acceptedChanges.includes(index));
  const toggleChange = useAppStore((s) => s.toggleChange);
  const estimates = useAppStore((s) => s.result?.estimates ?? []);
  const estimate = estimates.find((e) => e.snippet && change.after.includes(e.snippet));

  return (
    <article className={`border-t border-border py-5 ${accepted ? "" : "opacity-60"}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{change.section}</h4>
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

      <div className="grid gap-4 md:grid-cols-2 md:gap-8">
        <div>
          <p className="mb-1 text-sm font-semibold text-muted-foreground">Original</p>
          <p className="text-sm leading-relaxed">{change.before}</p>
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold">Optimized</p>
          <p className="text-sm leading-relaxed">{change.after}</p>
        </div>
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Why this changed: </span>
        {change.rationale}
      </p>
      {estimate && (
        <p className="mt-1 text-sm font-medium">
          &ldquo;{estimate.value}&rdquo; is an AI estimate, not a sourced figure.
          Review it and swap in your real number in the editor.
        </p>
      )}
    </article>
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
    <div>
      {changes.map((change, i) => (
        <ChangeCard key={i} change={change} index={i} />
      ))}
    </div>
  );
}
