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
  high: "border-bad text-bad",
  medium: "border-warn text-warn",
  low: "border-border text-muted-foreground",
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
