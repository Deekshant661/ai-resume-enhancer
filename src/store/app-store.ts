import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { applyOptimizations } from "@/lib/apply";
import { DEFAULT_SECTION_ORDER, type SectionKey } from "@/lib/layout/sections";
import type {
  FitReport,
  OptimizationResult,
  RecruiterReview,
  Resume,
} from "@/lib/schema";

export type AppPhase = "input" | "optimizing" | "results";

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
  acceptedChanges: number[];
  error: string | null;
  forceOnePage: boolean;

  // Flagship AI Recruiter Review — generated on demand when the review page
  // opens (a separate LLM call), then cached here for the rest of the run.
  recruiterReview: RecruiterReview | null;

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
  startOptimizing: () => void;
  setResults: (resume: Resume, result: OptimizationResult) => void;
  setRecruiterReview: (review: RecruiterReview | null) => void;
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
  acceptedChanges: [],
  error: null,
  forceOnePage: true,
  recruiterReview: null,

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
  startOptimizing: () => set({ phase: "optimizing", error: null }),
  setResults: (resume, result) =>
    set({
      phase: "results",
      resume,
      result,
      acceptedChanges: result.changes.map((_, i) => i),
      recruiterReview: null, // regenerated for each new run
      editedResume: null,
      aiResume: null,
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      editorFit: result.fitReport ?? null,
      past: [],
      future: [],
    }),
  setRecruiterReview: (review) => set({ recruiterReview: review }),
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
      acceptedChanges: [],
      error: null,
      recruiterReview: null,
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
        acceptedChanges: s.acceptedChanges,
        forceOnePage: s.forceOnePage,
        recruiterReview: s.recruiterReview,
        editedResume: s.editedResume,
        aiResume: s.aiResume,
        sectionOrder: s.sectionOrder,
        editorFit: s.editorFit,
      }),
    },
  ),
);
