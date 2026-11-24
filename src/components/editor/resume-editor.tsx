"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ContactEditor,
  CertificationsEditor,
  EducationEditor,
  ExperienceEditor,
  ProjectsEditor,
  SkillsEditor,
  SummaryEditor,
  type SectionEditorProps,
} from "@/components/editor/section-editors";
import { moveItem, SortableList, SortableRow } from "@/components/editor/sortable";
import { ResumePreview } from "@/components/editor/resume-preview";
import { ScoreDelta } from "@/components/editor/score-delta";
import { FitBadge } from "@/components/fit-panel";
import { jobKeywords } from "@/lib/ats/keywords";
import { BASELINE_STYLE, fitToOnePage, type FitStyle } from "@/lib/layout/fit";
import { DEFAULT_SECTION_ORDER, type SectionKey } from "@/lib/layout/sections";
import type { Resume } from "@/lib/schema";
import { useAppStore } from "@/store/app-store";
import {
  FileDown,
  Highlighter,
  Loader2,
  Minimize2,
  PencilLine,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { SaveProjectButton } from "@/components/project-file";

const SECTION_LABEL: Record<SectionKey, string> = {
  summary: "Professional Summary",
  experience: "Work Experience",
  projects: "Projects",
  education: "Education",
  certifications: "Certifications",
  skills: "Skills",
};

const SECTION_COMPONENT: Record<SectionKey, (p: SectionEditorProps) => React.JSX.Element> = {
  summary: SummaryEditor,
  experience: ExperienceEditor,
  projects: ProjectsEditor,
  education: EducationEditor,
  certifications: CertificationsEditor,
  skills: SkillsEditor,
};

function sectionIsEmpty(resume: Resume, key: SectionKey): boolean {
  switch (key) {
    case "summary":
      return !resume.summary.trim();
    case "experience":
      return resume.experience.length === 0;
    case "projects":
      return resume.projects.length === 0;
    case "education":
      return resume.education.length === 0;
    case "certifications":
      return resume.certifications.length === 0;
    case "skills":
      return resume.skills.length === 0;
  }
}

function clearSection(draft: Resume, key: SectionKey): void {
  switch (key) {
    case "summary":
      draft.summary = "";
      break;
    case "experience":
      draft.experience = [];
      break;
    case "projects":
      draft.projects = [];
      break;
    case "education":
      draft.education = [];
      break;
    case "certifications":
      draft.certifications = [];
      break;
    case "skills":
      draft.skills = [];
      break;
  }
}

function seedSection(draft: Resume, key: SectionKey): void {
  switch (key) {
    case "summary":
      draft.summary = "Professional summary tailored to the role…";
      break;
    case "experience":
      draft.experience = [
        { company: "", title: "", location: "", startDate: "", endDate: "", bullets: [""] },
      ];
      break;
    case "projects":
      draft.projects = [
        { name: "", description: "", technologies: [], bullets: [], url: "" },
      ];
      break;
    case "education":
      draft.education = [
        { institution: "", degree: "", field: "", startDate: "", endDate: "", details: [] },
      ];
      break;
    case "certifications":
      draft.certifications = [{ name: "", issuer: "", date: "" }];
      break;
    case "skills":
      draft.skills = [];
      break;
  }
}

export function ResumeEditor() {
  const {
    editedResume,
    resume,
    jdText,
    result,
    sectionOrder,
    editorFit,
    past,
    future,
    forceOnePage,
    paper,
    openEditor,
    updateEdited,
    setSectionOrder,
    undo,
    redo,
    resetToAi,
    setEditorFit,
  } = useAppStore();

  const [confirmDelete, setConfirmDelete] = useState<SectionKey | null>(null);
  const [busyExport, setBusyExport] = useState<"pdf" | "docx" | null>(null);
  const [refitting, setRefitting] = useState(false);
  const [view, setView] = useState<"preview" | "form">(() =>
    // The scaled page is unreadable (about 5px type) and untappable on a phone; start in Form view there.
    typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches
      ? "form"
      : "preview",
  );
  const [liveStyle, setLiveStyle] = useState<FitStyle>({ ...BASELINE_STYLE, paper });
  const [showKeywords, setShowKeywords] = useState(true);
  const keywords = useMemo(
    () => (editedResume && jdText ? jobKeywords(editedResume, jdText) : null),
    [editedResume, jdText],
  );

  useEffect(() => {
    openEditor();
  }, [openEditor]);

  // AI-estimated numbers still present in the edited resume (suggestions to
  // review; never block anything).
  const estimates = result?.estimates;
  const pendingEstimates = useMemo(() => {
    if (!editedResume || !estimates) return [];
    const text = JSON.stringify(editedResume);
    return estimates.filter(
      (e) => e.location !== "Cover letter" && e.snippet && text.includes(e.snippet),
    );
  }, [editedResume, estimates]);

  // Live one-page fit re-check, debounced, computed locally with the SAME
  // engine the exporters use. Badge + preview style only — never auto-trims
  // the user's edits.
  const fitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!editedResume) return;
    if (fitTimer.current) clearTimeout(fitTimer.current);
    let cancelled = false;
    fitTimer.current = setTimeout(() => {
      void (async () => {
        try {
          const fit = await fitToOnePage(
            editedResume,
            result?.bulletMeta ?? [],
            sectionOrder,
            paper,
          );
          if (cancelled) return;
          setEditorFit({
            fitsOnePage: fit.fitsOnePage,
            adjustmentsApplied: fit.adjustmentsApplied,
            itemsTrimmed: fit.itemsTrimmed,
          });
          setLiveStyle(forceOnePage ? fit.style : { ...BASELINE_STYLE, paper });
        } catch {
          // keep the previous badge
        }
      })();
    }, 400);
    return () => {
      cancelled = true;
      if (fitTimer.current) clearTimeout(fitTimer.current);
    };
  }, [editedResume, sectionOrder, result?.bulletMeta, forceOnePage, paper, setEditorFit]);

  if (!editedResume) return null;

  const update = (mutate: (draft: Resume) => void) => {
    const next = JSON.parse(JSON.stringify(editedResume)) as Resume;
    mutate(next);
    updateEdited(next);
  };

  const refit = async () => {
    setRefitting(true);
    try {
      const fit = await fitToOnePage(
        editedResume,
        result?.bulletMeta ?? [],
        sectionOrder,
        paper,
      );
      updateEdited(fit.resume);
      setEditorFit({
        fitsOnePage: fit.fitsOnePage,
        adjustmentsApplied: fit.adjustmentsApplied,
        itemsTrimmed: fit.itemsTrimmed,
      });
      setLiveStyle(fit.style);
      const n = fit.adjustmentsApplied.length;
      toast.success(
        fit.fitsOnePage
          ? `Re-fit to one page (${n} adjustment${n === 1 ? "" : "s"})`
          : "Still over one page at readability floors — see suggested cuts",
        { description: fit.adjustmentsApplied.join("; ") || undefined },
      );
    } catch {
      toast.error("Re-fit failed — try again.");
    } finally {
      setRefitting(false);
    }
  };

  const exportAs = async (format: "pdf" | "docx") => {
    setBusyExport(format);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format,
          resume: editedResume,
          forceOnePage,
          paper,
          bulletMeta: result?.bulletMeta ?? [],
          sectionOrder,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Export failed.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const name =
        editedResume.contact.name.trim().split(/\s+/).filter(Boolean).join("_").replace(/[^\w-]+/g, "") ||
        "Resume";
      a.href = url;
      a.download = `${name}_Resume.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Edited resume exported as ${format.toUpperCase()}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusyExport(null);
    }
  };

  const presentSections = sectionOrder.filter((k) => !sectionIsEmpty(editedResume, k));
  const missingSections = DEFAULT_SECTION_ORDER.filter((k) =>
    sectionIsEmpty(editedResume, k),
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-foreground/80 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {editorFit && <FitBadge report={editorFit} />}
          {resume && (
            <ScoreDelta original={resume} edited={editedResume} jd={jdText} />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1">
        <div className="mr-2 flex overflow-hidden border border-foreground/70">
          {(["preview", "form"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                view === v
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        {keywords && (
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={showKeywords}
            onClick={() => setShowKeywords((v) => !v)}
            className={showKeywords ? "text-good" : undefined}
          >
            <Highlighter className="mr-1 h-3.5 w-3.5" /> Highlight keywords
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={past.length === 0} onClick={undo}>
          <Undo2 className="mr-1 h-3.5 w-3.5" /> Undo
        </Button>
        <Button variant="ghost" size="sm" disabled={future.length === 0} onClick={redo}>
          <Redo2 className="mr-1 h-3.5 w-3.5" /> Redo
        </Button>
        <Button variant="ghost" size="sm" onClick={() => { resetToAi(); toast.success("Restored the AI-optimized version"); }}>
          <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset to AI version
        </Button>
        <Button variant="ghost" size="sm" disabled={refitting} onClick={() => void refit()}>
          {refitting ? (
            <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Minimize2 className="mr-1 h-3.5 w-3.5" />
          )}
          Re-fit to one page
        </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["pdf", "docx"] as const).map((format) => (
            <Button
              key={format}
              size="sm"
              variant={format === "pdf" ? "default" : "outline"}
              disabled={busyExport !== null}
              onClick={() => void exportAs(format)}
            >
              {busyExport === format ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="mr-1.5 h-3.5 w-3.5" />
              )}
              Export {format.toUpperCase()}
            </Button>
          ))}
          <SaveProjectButton />
        </div>
      </div>

      {/* Estimate banner — suggested numbers to review; never blocks export. */}
      {pendingEstimates.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-info/40 bg-info/10 px-3 py-2 text-sm text-info dark:border-info/40 dark:bg-info/10 dark:text-info">
          <PencilLine className="h-4 w-4 shrink-0" />
          {pendingEstimates.length} AI-estimated number
          {pendingEstimates.length === 1 ? "" : "s"} (highlighted below) — click
          to swap in your real figures. Export works either way.
        </div>
      )}

      {view === "preview" && keywords && (
        <KeywordStrip matched={keywords.matched} missing={keywords.missing} />
      )}

      {view === "preview" && (
        <ResumePreview
          style={liveStyle}
          onOpenForm={() => setView("form")}
          keywords={showKeywords ? keywords?.matched : undefined}
        />
      )}

      {view === "form" && (
        <>
      {/* Contact (always present, not reorderable — ATS: contact stays first) */}
      <Card>
        <CardContent className="pt-5">
          <h3 className="mb-2 text-sm font-semibold">
            Contact
          </h3>
          <ContactEditor resume={editedResume} update={update} />
        </CardContent>
      </Card>

      {/* Reorderable sections */}
      <SortableList
        ids={presentSections}
        onReorder={(from, to) => {
          const visible = moveItem(presentSections, from, to);
          const hidden = sectionOrder.filter((k) => !visible.includes(k));
          setSectionOrder([...visible, ...hidden]);
        }}
      >
        <div className="space-y-3">
          {presentSections.map((key) => {
            const Editor = SECTION_COMPONENT[key];
            return (
              <SortableRow key={key} id={key} handleLabel={`Reorder ${SECTION_LABEL[key]} section`}>
                <Card>
                  <CardContent className="pt-5">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-sm font-semibold">
                        {SECTION_LABEL[key]}
                      </h3>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${SECTION_LABEL[key]} section`}
                        onClick={() => setConfirmDelete(key)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <Editor resume={editedResume} update={update} />
                  </CardContent>
                </Card>
              </SortableRow>
            );
          })}
        </div>
      </SortableList>

      {/* Add section (fixed ATS-standard set only) */}
      {missingSections.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Add section:</span>
          {missingSections.map((key) => (
            <Button
              key={key}
              variant="outline"
              size="sm"
              onClick={() => update((d) => seedSection(d, key))}
            >
              <Plus className="mr-1 h-3 w-3" /> {SECTION_LABEL[key]}
            </Button>
          ))}
        </div>
      )}
        </>
      )}

      {/* Section delete confirm */}
      <Dialog open={confirmDelete !== null} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Remove the {confirmDelete ? SECTION_LABEL[confirmDelete] : ""} section?
            </DialogTitle>
            <DialogDescription>
              This deletes all its content from the edited resume. You can undo,
              or restore everything with “Reset to AI version”.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirmDelete) update((d) => clearSection(d, confirmDelete));
                setConfirmDelete(null);
              }}
            >
              Remove section
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const MAX_MISSING = 12;

function KeywordStrip({ matched, missing }: { matched: string[]; missing: string[] }) {
  const total = matched.length + missing.length;
  if (total === 0) return null;
  const extra = missing.length - MAX_MISSING;
  return (
    <p data-testid="keyword-strip" data-missing={missing.join("|")} className="border-b border-foreground/20 pb-2 text-sm">
      Job keywords:{" "}
      <span className={`num ${missing.length ? "text-warn" : "text-good"}`}>
        {matched.length} of {total}
      </span>{" "}
      found
      {missing.length > 0 && (
        <span className="text-muted-foreground">
          {" · "}Missing: {missing.slice(0, MAX_MISSING).join(", ")}
          {extra > 0 && ` +${extra} more`}
        </span>
      )}
    </p>
  );
}
