"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const STEPS = [
  "Parsing your resume…",
  "Reading the job description like a recruiter…",
  "Scoring keyword and skill coverage…",
  "Rewriting weak sections…",
  "Drafting your cover letter…",
];

export function LoadingDashboard() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = setInterval(
      () => setStep((s) => Math.min(s + 1, STEPS.length - 1)),
      2800,
    );
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="text-center">
        <p className="animate-pulse text-sm font-medium text-muted-foreground">
          {STEPS[step]}
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-48" />
            </CardHeader>
            <CardContent className="space-y-3">
              {i === 0 ? (
                <div className="flex justify-center py-4">
                  <Skeleton className="h-36 w-36 rounded-full" />
                </div>
              ) : (
                <>
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-4/6" />
                  <Skeleton className="h-4 w-full" />
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-56" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
