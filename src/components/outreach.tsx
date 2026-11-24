"use client";

import { useState } from "react";
import { Copy, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fetchOnDemand } from "@/lib/on-demand";
import { LINKEDIN_NOTE_MAX, OutreachSchema, type Resume } from "@/lib/schema";
import { useAppStore } from "@/store/app-store";

function CopyButton({ text, label }: { text: string; label: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied.`);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it instead.");
    }
  };
  return (
    <Button variant="ghost" size="sm" onClick={() => void copy()} aria-label={`Copy ${label.toLowerCase()}`}>
      <Copy className="mr-1.5 h-3.5 w-3.5" />
      Copy
    </Button>
  );
}

/** A LinkedIn connection note and a short email to the hiring team (one AI call). */
export function Outreach({ resume, jd }: { resume: Resume; jd: string }) {
  const { outreach, setOutreach, runToken } = useAppStore();
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    setBusy(true);
    try {
      setOutreach(await fetchOnDemand("/api/outreach", OutreachSchema, { resume, jobDescription: jd }, runToken));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't write the outreach message.");
    } finally {
      setBusy(false);
    }
  };

  if (!outreach) {
    return (
      <Button variant="outline" onClick={() => void generate()} disabled={busy}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
        {busy ? "Writing…" : "Write outreach messages"}
      </Button>
    );
  }

  const email = `Subject: ${outreach.emailSubject}\n\n${outreach.emailBody}`;
  return (
    <div className="grid gap-8 border-t border-foreground/80 pt-4 lg:grid-cols-2" data-testid="outreach">
      <div>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">LinkedIn connection note</h3>
          <CopyButton text={outreach.linkedinNote} label="LinkedIn note" />
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm">{outreach.linkedinNote}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {outreach.linkedinNote.length} / {LINKEDIN_NOTE_MAX} characters
        </p>
      </div>
      <div>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Email</h3>
          <CopyButton text={email} label="Email" />
        </div>
        <p className="mt-2 text-sm font-medium">{outreach.emailSubject}</p>
        <p className="mt-2 whitespace-pre-wrap text-sm">{outreach.emailBody}</p>
      </div>
    </div>
  );
}
