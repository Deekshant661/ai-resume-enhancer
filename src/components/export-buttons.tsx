"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { applyOptimizations } from "@/lib/apply";
import { findPlaceholders } from "@/lib/placeholders";
import { useAppStore } from "@/store/app-store";
import { FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";

export function ExportButtons() {
  const { resume, result, acceptedChanges, forceOnePage, editedResume, sectionOrder } =
    useAppStore();
  const [busy, setBusy] = useState<"pdf" | "docx" | null>(null);

  const download = async (format: "pdf" | "docx") => {
    if (!resume || !result) return;
    // The user's edited version (if they opened the editor) is the final say.
    const optimized =
      editedResume ?? applyOptimizations(resume, result, acceptedChanges);

    // Block export while unresolved placeholders ([X%], [NUMBER], …) remain.
    const placeholders = findPlaceholders(optimized);
    if (placeholders.length > 0) {
      toast.error("Fill in placeholders before exporting", {
        description: `${placeholders.length} unresolved: ${placeholders
          .slice(0, 3)
          .map((p) => `${p.token} in ${p.location}`)
          .join("; ")}${placeholders.length > 3 ? "; …" : ""}. Use the editor or exclude those rewrites.`,
        duration: 8000,
      });
      return;
    }

    setBusy(format);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format,
          resume: optimized,
          forceOnePage,
          bulletMeta: result.bulletMeta,
          sectionOrder,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error ?? "Export failed.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const fileBase =
        optimized.contact.name.trim().split(/\s+/).filter(Boolean).join("_").replace(/[^\w-]+/g, "") ||
        "Resume";
      a.download = `${fileBase}_Resume.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Optimized resume downloaded as ${format.toUpperCase()}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {(["pdf", "docx"] as const).map((format) => (
        <Button
          key={format}
          variant={format === "pdf" ? "default" : "outline"}
          disabled={busy !== null}
          onClick={() => download(format)}
        >
          {busy === format ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <FileDown className="mr-2 h-4 w-4" />
          )}
          Export {format.toUpperCase()}
        </Button>
      ))}
    </div>
  );
}
