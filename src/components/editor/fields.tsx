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
  "border-info/40 ring-2 ring-info/40 dark:border-info/40 dark:ring-info/40";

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
          className="border-info/40 bg-info/10 font-mono text-[11px] text-info dark:border-info/40 dark:bg-info/10 dark:text-info"
        >
          {v} · AI estimate
        </Badge>
      ))}
      {rawTokens.map((t, i) => (
        <Badge
          key={`t${i}`}
          variant="outline"
          className="border-warn/40 bg-warn/10 font-mono text-[11px] text-warn dark:border-warn/40 dark:bg-warn/10 dark:text-warn"
        >
          {t}
        </Badge>
      ))}
      <span className="text-xs text-info dark:text-info">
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
    <label className={`block ${className}`}>
      {label && (
        <span className="mb-0.5 block text-xs font-medium text-muted-foreground">
          {label}
        </span>
      )}
      <Input
        aria-label={label ? undefined : placeholder || "Text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`h-8 text-sm ${flagged ? ESTIMATE_RING : ""}`}
      />
    </label>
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
        aria-label={placeholder || "Text"}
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
