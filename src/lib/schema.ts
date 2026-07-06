import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Resume                                                              */
/* ------------------------------------------------------------------ */

export const ContactSchema = z.object({
  name: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  location: z.string().default(""),
  linkedin: z.string().default(""),
  website: z.string().default(""),
});

export const ExperienceSchema = z.object({
  company: z.string().default(""),
  title: z.string().default(""),
  location: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  bullets: z.array(z.string()).default([]),
});

export const EducationSchema = z.object({
  institution: z.string().default(""),
  degree: z.string().default(""),
  field: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  details: z.array(z.string()).default([]),
});

export const ProjectSchema = z.object({
  name: z.string().default(""),
  description: z.string().default(""),
  technologies: z.array(z.string()).default([]),
  bullets: z.array(z.string()).default([]),
  url: z.string().default(""),
});

export const CertificationSchema = z.object({
  name: z.string().default(""),
  issuer: z.string().default(""),
  date: z.string().default(""),
});

export const ResumeSchema = z.object({
  contact: ContactSchema.default({
    name: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    website: "",
  }),
  summary: z.string().default(""),
  experience: z.array(ExperienceSchema).default([]),
  education: z.array(EducationSchema).default([]),
  skills: z.array(z.string()).default([]),
  projects: z.array(ProjectSchema).default([]),
  certifications: z.array(CertificationSchema).default([]),
});

/* ------------------------------------------------------------------ */
/* Job description                                                     */
/* ------------------------------------------------------------------ */

export const JobDescriptionSchema = z.object({
  title: z.string().default(""),
  company: z.string().default(""),
  rawText: z.string().min(1),
});

/* ------------------------------------------------------------------ */
/* Optimization result                                                 */
/* ------------------------------------------------------------------ */

export const SubScoresSchema = z.object({
  keywordMatch: z.number().min(0).max(100),
  skillsCoverage: z.number().min(0).max(100),
  formatting: z.number().min(0).max(100),
  quantification: z.number().min(0).max(100),
});

export const GapSchema = z.object({
  type: z.enum(["skill", "certification", "keyword", "experience"]),
  name: z.string(),
  importance: z.enum(["high", "medium", "low"]).default("medium"),
  suggestion: z.string().default(""),
});

export const ChangeSchema = z.object({
  section: z.string(),
  before: z.string(),
  after: z.string(),
  rationale: z.string(),
});

export const ReorderSuggestionSchema = z.object({
  item: z.string(),
  from: z.number().int().min(0),
  to: z.number().int().min(0),
  reason: z.string().default(""),
});

export const OptimizationResultSchema = z.object({
  overallScore: z.number().min(0).max(100),
  subScores: SubScoresSchema,
  gaps: z.array(GapSchema).default([]),
  changes: z.array(ChangeSchema).default([]),
  reorderSuggestions: z.array(ReorderSuggestionSchema).default([]),
  tailoredSummary: z.string().default(""),
  coverLetter: z.string().default(""),
});

/* ------------------------------------------------------------------ */
/* LLM sub-payloads (intermediate outputs, composed into the result)   */
/* ------------------------------------------------------------------ */

export const ScoreAndGapsSchema = z.object({
  semanticScore: z.number().min(0).max(100),
  subScores: SubScoresSchema,
  gaps: z.array(GapSchema).default([]),
});

export const RewriteResultSchema = z.object({
  changes: z.array(ChangeSchema).default([]),
  reorderSuggestions: z.array(ReorderSuggestionSchema).default([]),
  tailoredSummary: z.string().default(""),
});

export const CoverLetterResultSchema = z.object({
  coverLetter: z.string().min(1),
});

/* ------------------------------------------------------------------ */
/* Inferred types                                                      */
/* ------------------------------------------------------------------ */

export type Contact = z.infer<typeof ContactSchema>;
export type Experience = z.infer<typeof ExperienceSchema>;
export type Education = z.infer<typeof EducationSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Certification = z.infer<typeof CertificationSchema>;
export type Resume = z.infer<typeof ResumeSchema>;
export type JobDescription = z.infer<typeof JobDescriptionSchema>;
export type SubScores = z.infer<typeof SubScoresSchema>;
export type Gap = z.infer<typeof GapSchema>;
export type Change = z.infer<typeof ChangeSchema>;
export type ReorderSuggestion = z.infer<typeof ReorderSuggestionSchema>;
export type OptimizationResult = z.infer<typeof OptimizationResultSchema>;
export type ScoreAndGaps = z.infer<typeof ScoreAndGapsSchema>;
export type RewriteResult = z.infer<typeof RewriteResultSchema>;
export type CoverLetterResult = z.infer<typeof CoverLetterResultSchema>;
