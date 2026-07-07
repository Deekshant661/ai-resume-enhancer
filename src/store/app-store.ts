import { create } from "zustand";
import type { OptimizationResult, Resume } from "@/lib/schema";

export type AppPhase = "input" | "optimizing" | "results";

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

  setResumeText: (text: string, fileName?: string) => void;
  setJdText: (text: string) => void;
  setForceOnePage: (on: boolean) => void;
  startOptimizing: () => void;
  setResults: (resume: Resume, result: OptimizationResult) => void;
  failOptimizing: (error: string) => void;
  toggleChange: (index: number) => void;
  reset: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  resumeText: "",
  resumeFileName: "",
  jdText: "",
  phase: "input",
  resume: null,
  result: null,
  acceptedChanges: [],
  error: null,
  forceOnePage: true,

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
    }),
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
    }),
}));
