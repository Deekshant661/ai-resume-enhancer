"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RecruiterSection } from "@/lib/schema";
import {
  Boxes,
  Compass,
  Cpu,
  Gauge,
  Lightbulb,
  Route,
  ThumbsUp,
  TriangleAlert,
} from "lucide-react";

const SECTION_ICON: Record<RecruiterSection["key"], typeof Cpu> = {
  technical: Cpu,
  experience: Route,
  projects: Boxes,
  story: Compass,
  impact: Gauge,
  ats: Gauge,
};

export function ReviewSectionCard({ section }: { section: RecruiterSection }) {
  const Icon = SECTION_ICON[section.key] ?? Compass;
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Icon className="h-5 w-5 text-primary" />
          {section.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {section.summary && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {section.summary}
          </p>
        )}

        {(section.strengths.length > 0 || section.concerns.length > 0) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {section.strengths.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  <ThumbsUp className="h-4 w-4" /> Strengths
                </p>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {section.strengths.map((t, i) => (
                    <li key={i} className="flex gap-1.5">
                      <span className="text-emerald-500">•</span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {section.concerns.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-amber-700 dark:text-amber-400">
                  <TriangleAlert className="h-4 w-4" /> Concerns
                </p>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {section.concerns.map((t, i) => (
                    <li key={i} className="flex gap-1.5">
                      <span className="text-amber-500">•</span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {section.recommendations.length > 0 && (
          <div className="space-y-2">
            {section.recommendations.map((r, i) => (
              <div
                key={i}
                className="rounded-lg border border-sky-200 bg-sky-50/60 p-3 dark:border-sky-900 dark:bg-sky-950/30"
              >
                <p className="flex items-start gap-1.5 text-sm font-medium">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  {r.what}
                </p>
                {r.why && (
                  <p className="mt-1 pl-5 text-xs text-muted-foreground">
                    <span className="font-medium">Why:</span> {r.why}
                  </p>
                )}
                {r.jdSignal && (
                  <p className="mt-0.5 pl-5 text-xs text-muted-foreground">
                    <span className="font-medium">From the job post:</span>{" "}
                    <span className="italic">“{r.jdSignal}”</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
