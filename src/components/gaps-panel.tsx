"use client";

import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Gap } from "@/lib/schema";

const TYPE_LABEL: Record<Gap["type"], string> = {
  skill: "Missing skills",
  certification: "Missing certifications",
  keyword: "Missing keywords",
  experience: "Experience gaps",
};

const IMPORTANCE_STYLE: Record<Gap["importance"], string> = {
  high: "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300",
  medium:
    "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
  low: "border-slate-300 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
};

export function GapsPanel({ gaps }: { gaps: Gap[] }) {
  if (gaps.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No significant gaps detected — your resume covers this job description
        well.
      </p>
    );
  }

  const grouped = new Map<Gap["type"], Gap[]>();
  for (const gap of gaps) {
    grouped.set(gap.type, [...(grouped.get(gap.type) ?? []), gap]);
  }

  return (
    <TooltipProvider delayDuration={150}>
      <div className="space-y-4">
        {[...grouped.entries()].map(([type, items]) => (
          <div key={type}>
            <h4 className="mb-2 text-sm font-medium text-muted-foreground">
              {TYPE_LABEL[type]}
            </h4>
            <div className="flex flex-wrap gap-2">
              {items.map((gap, i) => (
                <Tooltip key={`${gap.name}-${i}`}>
                  <TooltipTrigger asChild>
                    <Badge
                      variant="outline"
                      className={`cursor-help ${IMPORTANCE_STYLE[gap.importance]}`}
                    >
                      {gap.name}
                      {gap.importance === "high" && " !"}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-72">
                    <p className="text-xs">
                      <span className="font-semibold capitalize">
                        {gap.importance} priority.
                      </span>{" "}
                      {gap.suggestion || "Mentioned in the job description but not found in your resume."}
                    </p>
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>
        ))}
      </div>
    </TooltipProvider>
  );
}
