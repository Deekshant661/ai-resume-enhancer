import { z } from "zod";

// zod 4 probes `new Function` for its JIT fast path, which a strict CSP reports
// as a violation (and would block). Our payloads are small; skip the JIT.
z.config({ jitless: true });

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

/** LLM importance ranking for one bullet (one-page fit assist). */
export const BulletMetaSchema = z.object({
  /** Exact text of the bullet in the FINAL (optimized) resume. */
  text: z.string(),
  /** 0–1 relevance to this JD; ≥ 0.8 means JD-critical (never condensed/dropped). */
  relevanceScore: z.number().min(0).max(1),
  /** Shorter faithful rewrite (same facts/keywords, no fabrication). */
  condensedVersion: z.string().default(""),
});

/** A realistic number we auto-filled where the LLM left a placeholder. */
export const EstimateSchema = z.object({
  value: z.string(),
  original: z.string(),
  location: z.string().default(""),
  snippet: z.string().default(""),
});

/** Produced by the deterministic layout engine, not the LLM. */
export const FitReportSchema = z.object({
  fitsOnePage: z.boolean(),
  adjustmentsApplied: z.array(z.string()).default([]),
  itemsTrimmed: z.array(z.string()).default([]),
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
  bulletMeta: z.array(BulletMetaSchema).default([]),
  fitReport: FitReportSchema.optional(),
  estimates: z.array(EstimateSchema).default([]),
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
  bulletMeta: z.array(BulletMetaSchema).default([]),
});

export const CoverLetterResultSchema = z.object({
  coverLetter: z.string().min(1),
});

/* ------------------------------------------------------------------ */
/* AI Recruiter Review (flagship: a recruiter's read of the resume)    */
/* ------------------------------------------------------------------ */

/** One scored dimension in the multi-dimensional recruiter panel. */
export const RecruiterScoreSchema = z.object({
  /** Display name, e.g. "Technical Match", "Recruiter Confidence". */
  dimension: z.string(),
  score: z.number().min(0).max(100),
  /** Why this score — one or two concise sentences. */
  explanation: z.string().default(""),
  /** One concrete, actionable way to raise it. */
  improve: z.string().default(""),
  /**
   * Source of the number: "deterministic" dims come from our keyword/coverage
   * math (stable, explainable); "recruiter" dims are the LLM's judgment.
   */
  basis: z.enum(["deterministic", "recruiter"]).default("recruiter"),
});

/** One explained recommendation — every suggestion must justify itself. */
export const RecruiterRecommendationSchema = z.object({
  what: z.string(),
  why: z.string().default(""),
  /** Which part of the JD motivated it (transparency requirement). */
  jdSignal: z.string().default(""),
});

/** A recruiter's review of one area of the resume. */
export const RecruiterSectionSchema = z.object({
  key: z.enum([
    "technical",
    "experience",
    "projects",
    "story",
    "impact",
    "ats",
  ]),
  title: z.string(),
  summary: z.string().default(""),
  strengths: z.array(z.string()).default([]),
  concerns: z.array(z.string()).default([]),
  recommendations: z.array(RecruiterRecommendationSchema).default([]),
});

export const RecruiterVerdict = z.enum(["strong", "good", "moderate", "weak"]);

/**
 * The full recruiter review. The LLM returns its judgment dimensions,
 * narratives, sections, and verdict; the API route prepends deterministic
 * score dimensions (keyword/skills/impact/ATS) so those numbers stay stable
 * and explainable rather than drifting run-to-run.
 */
export const RecruiterReviewSchema = z.object({
  verdict: RecruiterVerdict,
  /** One-paragraph justification for the verdict tier. */
  verdictRationale: z.string().default(""),
  /** What a recruiter notices in the first 10–15 seconds. */
  firstImpression: z.string().default(""),
  scores: z.array(RecruiterScoreSchema).default([]),
  sections: z.array(RecruiterSectionSchema).default([]),
  /** Long-form "would I shortlist you, and why" narrative. */
  recruiterNote: z.string().default(""),
});

/* ------------------------------------------------------------------ */
/* Interview prep: likely questions + answer outlines from the resume  */
/* ------------------------------------------------------------------ */

export const InterviewQuestionSchema = z.object({
  category: z.enum(["technical", "experience", "behavioral", "gap"]),
  question: z.string(),
  /** What the interviewer is probing, tied to the posting. */
  why: z.string().default(""),
  /** Talking points drawn only from the resume (or honest framing for gaps). */
  answerPoints: z.array(z.string()).max(6).default([]),
});

export const InterviewPrepSchema = z.object({
  questions: z.array(InterviewQuestionSchema).min(1).max(12),
});

/* ------------------------------------------------------------------ */
/* Outreach: a LinkedIn note and a short email to the hiring team      */
/* ------------------------------------------------------------------ */

/** LinkedIn caps connection-request notes at 300 characters. */
export const LINKEDIN_NOTE_MAX = 300;

export const OutreachSchema = z.object({
  linkedinNote: z.string().min(1),
  emailSubject: z.string().min(1).max(150),
  emailBody: z.string().min(1).max(3000),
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
export type BulletMeta = z.infer<typeof BulletMetaSchema>;
export type FitReport = z.infer<typeof FitReportSchema>;
export type EstimateRecord = z.infer<typeof EstimateSchema>;
export type OptimizationResult = z.infer<typeof OptimizationResultSchema>;
export type ScoreAndGaps = z.infer<typeof ScoreAndGapsSchema>;
export type RewriteResult = z.infer<typeof RewriteResultSchema>;
export type CoverLetterResult = z.infer<typeof CoverLetterResultSchema>;
export type RecruiterScore = z.infer<typeof RecruiterScoreSchema>;
export type RecruiterRecommendation = z.infer<
  typeof RecruiterRecommendationSchema
>;
export type RecruiterSection = z.infer<typeof RecruiterSectionSchema>;
export type RecruiterReview = z.infer<typeof RecruiterReviewSchema>;
export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;
export type InterviewPrep = z.infer<typeof InterviewPrepSchema>;
export type Outreach = z.infer<typeof OutreachSchema>;
export type RecruiterVerdictValue = z.infer<typeof RecruiterVerdict>;
