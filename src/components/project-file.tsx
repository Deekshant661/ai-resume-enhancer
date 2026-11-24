"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { FolderOpen, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MAX_PROJECT_BYTES, parseProject, projectFileName, toProject } from "@/lib/project";
import { useAppStore } from "@/store/app-store";

/** Download the current run as a JSON file. Built in the browser; nothing is uploaded. */
export function SaveProjectButton({ variant = "outline" }: { variant?: "outline" | "ghost" }) {
  const save = () => {
    const s = useAppStore.getState();
    if (!s.resume || !s.result) return;
    const project = toProject({ ...s, resume: s.resume, result: s.result });
    const url = URL.createObjectURL(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = projectFileName(project);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Project saved. Open it later from the upload page.");
  };
  return (
    <Button variant={variant} size="sm" onClick={save}>
      <Save className="mr-2 h-4 w-4" />
      Save project
    </Button>
  );
}

/** Pick a saved project file, validate it, and continue where it left off. */
export function OpenProjectButton() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);

  const open = async (file: File | undefined) => {
    if (input.current) input.current.value = ""; // allow re-picking the same file
    if (!file) return;
    if (file.size > MAX_PROJECT_BYTES) {
      toast.error("That file is too large to be a saved project (max 5MB).");
      return;
    }
    const res = parseProject(await file.text());
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    useAppStore.getState().loadProject(res.project);
    toast.success("Project opened.");
    router.push(res.project.editedResume ? "/editor" : "/analysis");
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-testid="open-project-input"
        onChange={(e) => void open(e.target.files?.[0])}
      />
      <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
        <FolderOpen className="mr-2 h-4 w-4" />
        Open saved project
      </Button>
    </>
  );
}
