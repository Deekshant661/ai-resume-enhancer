"use client";

import { useState } from "react";
import { Loader2, MessagesSquare } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InterviewPrepSchema, type InterviewQuestion, type Resume } from "@/lib/schema";
import { useAppStore } from "@/store/app-store";

const CATEGORY: Record<InterviewQuestion["category"], string> = {
  technical: "Technical",
  experience: "Your experience",
  behavioral: "Behavioral",
  gap: "Gap to prepare for",
};

/** Likely interview questions for this job, generated on demand (one AI call). */
export function InterviewPrep({ resume, jd }: { resume: Resume; jd: string }) {
  const { interviewPrep, setInterviewPrep, runToken } = useAppStore();
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/interview-prep", {
        method: "POST",
        headers: { "content-type": "application/json", ...(runToken ? { "x-run-token": runToken } : {}) },
        body: JSON.stringify({ resume, jobDescription: jd }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Interview prep failed.");
      setInterviewPrep(InterviewPrepSchema.parse(data.prep));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Interview prep failed.");
    } finally {
      setBusy(false);
    }
  };

  if (!interviewPrep) {
    return (
      <Button variant="outline" onClick={() => void generate()} disabled={busy}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <MessagesSquare className="mr-2 h-4 w-4" />}
        {busy ? "Preparing questions…" : "Prepare interview questions"}
      </Button>
    );
  }

  return (
    <ol className="border-t border-foreground/80" data-testid="interview-questions">
      {interviewPrep.questions.map((q, i) => (
        <li key={i} className="border-b border-border py-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{CATEGORY[q.category]}</p>
          <p className="mt-1 font-medium">{q.question}</p>
          {q.why && <p className="mt-1 text-sm text-muted-foreground">{q.why}</p>}
          {q.answerPoints.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm">
              {q.answerPoints.map((p, j) => (
                <li key={j}>{p}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
