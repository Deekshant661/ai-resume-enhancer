"use client";

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { findPlaceholderTokens } from "@/lib/placeholders";
import { useAppStore } from "@/store/app-store";

// Inputs that flag AI-estimated numbers (suggestions to review — click and
// type your real figure) and any raw [X%]-style tokens. Purely visual; never
// blocks editing or export.
const ESTIMATE_RING =
  "border-sky-400 ring-2 ring-sky-300/50 dark:border-sky-600 dark:ring-sky-700/50";

/** AI estimates (from the last optimization) present in this text. */
function useEstimatesIn(value: string): string[] {
  const estimates = useAppStore((s) => s.result?.estimates);
  return useMemo(() => {
    if (!estimates) return [];
    return estimates
      .filter((e) => e.snippet && value.includes(e.snippet))
      .map((e) => e.value);
  }, [estimates, value]);
}

export function SuggestionBadges({ value }: { value: string }) {
  const estimateValues = useEstimatesIn(value);
  const rawTokens = findPlaceholderTokens(value);
  if (estimateValues.length === 0 && rawTokens.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      {estimateValues.map((v, i) => (
        <Badge
          key={`e${i}`}
          variant="outline"
          className="border-sky-400 bg-sky-100 font-mono text-[11px] text-sky-900 dark:border-sky-700 dark:bg-sky-900/50 dark:text-sky-200"
        >
          {v} · AI estimate
        </Badge>
      ))}
      {rawTokens.map((t, i) => (
        <Badge
          key={`t${i}`}
          variant="outline"
          className="border-amber-400 bg-amber-100 font-mono text-[11px] text-amber-900 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-200"
        >
          {t}
        </Badge>
      ))}
      <span className="text-xs text-sky-700 dark:text-sky-400">
        suggested value — replace with your real number
      </span>
    </div>
  );
}

export function EditField({
  value,
  onChange,
  placeholder,
  label,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  const flagged = useEstimatesIn(value).length > 0 || findPlaceholderTokens(value).length > 0;
  return (
    <div className={className}>
      {label && (
        <span className="mb-0.5 block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
      )}
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`h-8 text-sm ${flagged ? ESTIMATE_RING : ""}`}
      />
    </div>
  );
}

export function EditArea({
  value,
  onChange,
  placeholder,
  rows = 2,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  const flagged = useEstimatesIn(value).length > 0 || findPlaceholderTokens(value).length > 0;
  return (
    <div className="w-full">
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={`min-h-0 resize-y text-sm leading-snug ${flagged ? ESTIMATE_RING : ""}`}
      />
      <SuggestionBadges value={value} />
    </div>
  );
}
