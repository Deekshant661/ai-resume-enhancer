// Save/open a whole run as a local JSON file. The file never goes to a server:
// it is built and read in the browser, and zod-validated on open because it
// is untrusted input (hand-edited, or from someone else).
import { z } from "zod";
import { PAPERS, SECTION_KEYS } from "@/lib/layout/sections";
import {
  FitReportSchema,
  OptimizationResultSchema,
  RecruiterReviewSchema,
  ResumeSchema,
} from "@/lib/schema";

export const PROJECT_APP = "resume-copilot";
export const PROJECT_VERSION = 1;
export const MAX_PROJECT_BYTES = 5 * 1024 * 1024;

export const ProjectSchema = z.object({
  app: z.literal(PROJECT_APP),
  version: z.literal(PROJECT_VERSION),
  savedAt: z.string().max(40),
  resumeText: z.string().max(100_000),
  resumeFileName: z.string().max(300),
  jdText: z.string().max(100_000),
  resume: ResumeSchema,
  result: OptimizationResultSchema,
  acceptedChanges: z.array(z.number().int().nonnegative()).max(1000),
  forceOnePage: z.boolean(),
  paper: z.enum(PAPERS).default("letter"), // absent in files saved before A4 support
  recruiterReview: RecruiterReviewSchema.nullable(),
  editedResume: ResumeSchema.nullable(),
  aiResume: ResumeSchema.nullable(),
  sectionOrder: z.array(z.enum(SECTION_KEYS)).max(SECTION_KEYS.length),
  editorFit: FitReportSchema.nullable(),
});
export type Project = z.infer<typeof ProjectSchema>;

/** The run token is left out on purpose: it is a short-lived server credential. */
export function toProject(s: Omit<Project, "app" | "version" | "savedAt">, now = new Date()): Project {
  return {
    app: PROJECT_APP,
    version: PROJECT_VERSION,
    savedAt: now.toISOString(),
    resumeText: s.resumeText,
    resumeFileName: s.resumeFileName,
    jdText: s.jdText,
    resume: s.resume,
    result: s.result,
    acceptedChanges: s.acceptedChanges,
    forceOnePage: s.forceOnePage,
    paper: s.paper,
    recruiterReview: s.recruiterReview,
    editedResume: s.editedResume,
    aiResume: s.aiResume,
    sectionOrder: s.sectionOrder,
    editorFit: s.editorFit,
  };
}

export type OpenResult = { ok: true; project: Project } | { ok: false; error: string };

/** Parse and validate a project file's text. Errors are user-facing and never echo content. */
export function parseProject(text: string): OpenResult {
  if (text.length > MAX_PROJECT_BYTES) return { ok: false, error: "That file is too large to be a saved project (max 5MB)." };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }
  const head = data as { app?: unknown; version?: unknown } | null;
  if (!head || typeof head !== "object" || head.app !== PROJECT_APP)
    return { ok: false, error: "That file isn't a Resume Copilot project." };
  if (head.version !== PROJECT_VERSION)
    return { ok: false, error: "This project was saved by a different version of the app and can't be opened." };
  const parsed = ProjectSchema.safeParse(data);
  if (!parsed.success) return { ok: false, error: "This project file is damaged or was edited by hand, so it can't be opened." };
  const project = parsed.data;
  const n = project.result.changes.length;
  if (project.acceptedChanges.some((i) => i >= n))
    return { ok: false, error: "This project file is damaged or was edited by hand, so it can't be opened." };
  return { ok: true, project };
}

/** File name like Jane_Doe_project_2026-11-24.json */
export function projectFileName(p: Project): string {
  const name = (p.editedResume ?? p.resume).contact.name.trim().split(/\s+/).filter(Boolean).join("_").replace(/[^\w-]+/g, "");
  return `${name || "Resume"}_project_${p.savedAt.slice(0, 10)}.json`;
}
