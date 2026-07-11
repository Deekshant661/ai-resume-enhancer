"use client";

import { Badge } from "@/components/ui/badge";
import type { RecruiterVerdictValue } from "@/lib/schema";
import { AlertTriangle, CircleDot, ThumbsUp, Trophy } from "lucide-react";

const VERDICTS: Record<
  RecruiterVerdictValue,
  { label: string; className: string; Icon: typeof Trophy }
> = {
  strong: {
    label: "Strong match",
    className:
      "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    Icon: Trophy,
  },
  good: {
    label: "Good match",
    className:
      "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-300",
    Icon: ThumbsUp,
  },
  moderate: {
    label: "Moderate match",
    className:
      "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
    Icon: CircleDot,
  },
  weak: {
    label: "Weak match",
    className:
      "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300",
    Icon: AlertTriangle,
  },
};

export function VerdictBadge({
  verdict,
  size = "md",
}: {
  verdict: RecruiterVerdictValue;
  size?: "md" | "lg";
}) {
  const v = VERDICTS[verdict];
  const big = size === "lg";
  return (
    <Badge
      variant="outline"
      className={`${v.className} ${big ? "gap-2 px-4 py-1.5 text-base" : "gap-1.5"}`}
    >
      <v.Icon className={big ? "h-5 w-5" : "h-3.5 w-3.5"} />
      {v.label}
    </Badge>
  );
}
