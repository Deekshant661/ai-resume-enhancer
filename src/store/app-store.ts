import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { applyOptimizations } from "@/lib/apply";
import { DEFAULT_SECTION_ORDER, normalizeSectionOrder, type SectionKey } from "@/lib/layout/sections";
import type { Paper } from "@/lib/layout/sections";
import type { Project } from "@/lib/project";
import type {
  FitReport,
  InterviewPrep,
  Outreach,
  OptimizationResult,
  RecruiterReview,
  Resume,
} from "@/lib/schema";

export type AppPhase = "input" | "optimizing" | "results";
export type OptimizeStage = "parse" | "score" | "rewrite" | "cover" | "finalize";

/** Live pipeline progress (in-memory only, never persisted). */
export interface OptimizeProgress {
  stage: OptimizeStage | null;
  /** Seconds the server says it is waiting out a provider rate limit. */
  waitSeconds: number | null;
}

const HISTORY_LIMIT = 50;

interface EditorSnapshot {
  resume: Resume;
  sectionOrder: SectionKey[];
}

interface AppState {
  resumeText: string;
  resumeFileName: string;
  jdText: string;
  phase: AppPhase;
  resume: Resume | null;
  result: OptimizationResult | null;
  /** Signed token from /api/optimize authorizing this run's recruiter review (null when abuse controls are off). */
  runToken: string | null;
  acceptedChanges: number[];
  error: string | null;
  progress: OptimizeProgress;
  forceOnePage: boolean;
  /** Page size for the preview, the fit and both exports. */
  paper: Paper;

  // Flagship AI Recruiter Review — generated on demand when the review page
  // opens (a separate LLM call), then cached here for the rest of the run.
  recruiterReview: RecruiterReview | null;
  /** Interview questions, generated on demand from /analysis (one LLM call). */
  interviewPrep: InterviewPrep | null;
  /** LinkedIn note + email, generated on demand from /analysis. */
  outreach: Outreach | null;

  // Phase 11 editor state. `editedResume` is the working copy; `aiResume` is
  // the AI-optimized snapshot taken when the editor was opened (for reset +
  // side-by-side comparison).
  editedResume: Resume | null;
  aiResume: Resume | null;
  sectionOrder: SectionKey[];
  editorFit: FitReport | null;
  past: EditorSnapshot[];
  future: EditorSnapshot[];

  setResumeText: (text: string, fileName?: string) => void;
  setJdText: (text: string) => void;
  setForceOnePage: (on: boolean) => void;
  setPaper: (paper: Paper) => void;
  startOptimizing: () => void;
  setProgress: (p: Partial<OptimizeProgress>) => void;
  setResults: (resume: Resume, result: OptimizationResult, runToken?: string | null) => void;
  setRecruiterReview: (review: RecruiterReview | null) => void;
  setInterviewPrep: (prep: InterviewPrep | null) => void;
  setOutreach: (outreach: Outreach | null) => void;
  failOptimizing: (error: string) => void;
  toggleChange: (index: number) => void;
  reset: () => void;

  openEditor: () => void;
  updateEdited: (next: Resume) => void;
  setSectionOrder: (order: SectionKey[]) => void;
  undo: () => void;
  redo: () => void;
  resetToAi: () => void;
  setEditorFit: (report: FitReport | null) => void;
  /** Replace the whole run with a validated project file (see lib/project.ts). */
  loadProject: (p: Project) => void;
}

// sessionStorage keeps a run alive across refreshes/page navigation but dies
// with the tab — resume content never touches a server or durable storage.
const noopStorage: Storage = {
  length: 0,
  clear: () => {},
  getItem: () => null,
  key: () => null,
  removeItem: () => {},
  setItem: () => {},
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
  resumeText: "",
  resumeFileName: "",
  jdText: "",
  phase: "input",
  resume: null,
  result: null,
  runToken: null,
  acceptedChanges: [],
  error: null,
  progress: { stage: null, waitSeconds: null },
  forceOnePage: true,
  paper: "letter",
  recruiterReview: null,
  interviewPrep: null,
  outreach: null,

  editedResume: null,
  aiResume: null,
  sectionOrder: [...DEFAULT_SECTION_ORDER],
  editorFit: null,
  past: [],
  future: [],

  setResumeText: (text, fileName = "") =>
    set({ resumeText: text, resumeFileName: fileName }),
  setJdText: (text) => set({ jdText: text }),
  setForceOnePage: (on) => set({ forceOnePage: on }),
  setPaper: (paper) => set({ paper }),
  startOptimizing: () =>
    set({ phase: "optimizing", error: null, progress: { stage: null, waitSeconds: null } }),
  setProgress: (p) => set((s) => ({ progress: { ...s.progress, ...p } })),
  setResults: (resume, result, runToken = null) =>
    set({
      phase: "results",
      resume,
      result,
      runToken,
      acceptedChanges: result.changes.map((_, i) => i),
      recruiterReview: null, // regenerated for each new run
      interviewPrep: null,
      outreach: null,
      editedResume: null,
      aiResume: null,
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      editorFit: result.fitReport ?? null,
      past: [],
      future: [],
    }),
  setRecruiterReview: (review) => set({ recruiterReview: review }),
  setInterviewPrep: (prep) => set({ interviewPrep: prep }),
  setOutreach: (outreach) => set({ outreach }),
  failOptimizing: (error) => set({ phase: "input", error }),
  toggleChange: (index) =>
    set((s) => ({
      acceptedChanges: s.acceptedChanges.includes(index)
        ? s.acceptedChanges.filter((i) => i !== index)
        : [...s.acceptedChanges, index].sort((a, b) => a - b),
    })),
  reset: () =>
    set({
      phase: "input",
      resume: null,
      result: null,
      runToken: null,
      acceptedChanges: [],
      error: null,
      recruiterReview: null,
      interviewPrep: null,
      outreach: null,
      editedResume: null,
      aiResume: null,
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      editorFit: null,
      past: [],
      future: [],
    }),

  openEditor: () => {
    const { resume, result, acceptedChanges, editedResume } = get();
    if (editedResume || !resume || !result) return; // already open / no data
    const ai = applyOptimizations(resume, result, acceptedChanges);
    set({
      aiResume: ai,
      editedResume: JSON.parse(JSON.stringify(ai)) as Resume,
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      past: [],
      future: [],
    });
  },

  updateEdited: (next) =>
    set((s) => ({
      editedResume: next,
      past: s.editedResume
        ? [...s.past, { resume: s.editedResume, sectionOrder: s.sectionOrder }].slice(
            -HISTORY_LIMIT,
          )
        : s.past,
      future: [],
    })),

  setSectionOrder: (order) =>
    set((s) => ({
      sectionOrder: order,
      past: s.editedResume
        ? [...s.past, { resume: s.editedResume, sectionOrder: s.sectionOrder }].slice(
            -HISTORY_LIMIT,
          )
        : s.past,
      future: [],
    })),

  undo: () =>
    set((s) => {
      const prev = s.past[s.past.length - 1];
      if (!prev || !s.editedResume) return s;
      return {
        editedResume: prev.resume,
        sectionOrder: prev.sectionOrder,
        past: s.past.slice(0, -1),
        future: [
          { resume: s.editedResume, sectionOrder: s.sectionOrder },
          ...s.future,
        ].slice(0, HISTORY_LIMIT),
      };
    }),

  redo: () =>
    set((s) => {
      const next = s.future[0];
      if (!next || !s.editedResume) return s;
      return {
        editedResume: next.resume,
        sectionOrder: next.sectionOrder,
        future: s.future.slice(1),
        past: [
          ...s.past,
          { resume: s.editedResume, sectionOrder: s.sectionOrder },
        ].slice(-HISTORY_LIMIT),
      };
    }),

  resetToAi: () =>
    set((s) => {
      if (!s.aiResume || !s.editedResume) return s;
      return {
        editedResume: JSON.parse(JSON.stringify(s.aiResume)) as Resume,
        sectionOrder: [...DEFAULT_SECTION_ORDER],
        past: [...s.past, { resume: s.editedResume, sectionOrder: s.sectionOrder }].slice(
          -HISTORY_LIMIT,
        ),
        future: [],
      };
    }),

      setEditorFit: (report) => set({ editorFit: report }),

      loadProject: (p) =>
        set({
          phase: "results",
          error: null,
          runToken: null, // never saved; a recruiter review re-run needs a fresh analysis
          resumeText: p.resumeText,
          resumeFileName: p.resumeFileName,
          jdText: p.jdText,
          resume: p.resume,
          result: p.result,
          acceptedChanges: p.acceptedChanges,
          forceOnePage: p.forceOnePage,
          paper: p.paper,
          recruiterReview: p.recruiterReview,
          interviewPrep: null, // not part of the project file
          outreach: null,
          editedResume: p.editedResume,
          aiResume: p.aiResume,
          sectionOrder: normalizeSectionOrder(p.sectionOrder),
          editorFit: p.editorFit,
          past: [],
          future: [],
        }),
    }),
    {
      name: "resume-copilot",
      version: 2,
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.sessionStorage : noopStorage,
      ),
      // Undo/redo stacks and transient flags stay in-memory only.
      partialize: (s) => ({
        resumeText: s.resumeText,
        resumeFileName: s.resumeFileName,
        jdText: s.jdText,
        resume: s.resume,
        result: s.result,
        runToken: s.runToken,
        acceptedChanges: s.acceptedChanges,
        forceOnePage: s.forceOnePage,
        paper: s.paper,
        recruiterReview: s.recruiterReview,
        interviewPrep: s.interviewPrep,
        outreach: s.outreach,
        editedResume: s.editedResume,
        aiResume: s.aiResume,
        sectionOrder: s.sectionOrder,
        editorFit: s.editorFit,
      }),
    },
  ),
);
