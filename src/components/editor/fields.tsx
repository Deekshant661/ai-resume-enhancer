"use client";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { findPlaceholderTokens } from "@/lib/placeholders";

// Inputs that visibly flag unresolved placeholders like [X%] — the editor is
// where the user replaces them with real numbers.
const PLACEHOLDER_RING =
  "border-amber-400 ring-2 ring-amber-300/60 dark:border-amber-600 dark:ring-amber-700/60";

export function PlaceholderBadges({ value }: { value: string }) {
  const tokens = findPlaceholderTokens(value);
  if (tokens.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      {tokens.map((t, i) => (
        <Badge
          key={i}
          variant="outline"
          className="border-amber-400 bg-amber-100 font-mono text-[11px] text-amber-900 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-200"
        >
          {t}
        </Badge>
      ))}
      <span className="text-xs text-amber-700 dark:text-amber-400">
        replace with your real number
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
  const hasPlaceholder = findPlaceholderTokens(value).length > 0;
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
        className={`h-8 text-sm ${hasPlaceholder ? PLACEHOLDER_RING : ""}`}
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
  const hasPlaceholder = findPlaceholderTokens(value).length > 0;
  return (
    <div className="w-full">
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className={`min-h-0 resize-y text-sm leading-snug ${hasPlaceholder ? PLACEHOLDER_RING : ""}`}
      />
      <PlaceholderBadges value={value} />
    </div>
  );
}
