"use client";

import { ArrowUpDown } from "lucide-react";
import type { ReorderSuggestion } from "@/lib/schema";

export function ReorderPanel({
  suggestions,
}: {
  suggestions: ReorderSuggestion[];
}) {
  const meaningful = suggestions.filter((s) => s.from !== s.to);
  if (meaningful.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Your most relevant experience is already ordered well for this job.
      </p>
    );
  }
  return (
    <ul className="space-y-3">
      {meaningful.map((s, i) => (
        <li key={i} className="flex items-start gap-3 text-sm">
          <ArrowUpDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div>
            <span className="font-medium">{s.item}</span>: move from position{" "}
            {s.from + 1} to {s.to + 1}.
            {s.reason && (
              <span className="text-muted-foreground"> {s.reason}</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
