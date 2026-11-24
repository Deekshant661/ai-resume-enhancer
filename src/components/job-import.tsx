"use client";

import { useState } from "react";
import { Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Paste a Greenhouse/Lever/Ashby job link to fill the description box. */
export function JobImport({ onImport }: { onImport: (text: string) => void }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (!url.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/import-job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = (await res.json().catch(() => null)) as { text?: string; title?: string; company?: string; error?: string } | null;
      if (!res.ok || !data?.text) throw new Error(data?.error ?? "Import failed. Paste the description instead.");
      onImport(data.text);
      toast.success(`Imported “${data.title}” at ${data.company}.`);
      setUrl("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <label htmlFor="job-link" className="sr-only">
          Job link
        </label>
        <Input
          id="job-link"
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Greenhouse, Lever or Ashby job link"
          maxLength={2000}
          aria-describedby={error ? "job-link-error" : undefined}
        />
        <Button type="submit" variant="outline" disabled={!url.trim() || busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}
          Import
        </Button>
      </form>
      {error && (
        <p id="job-link-error" role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
