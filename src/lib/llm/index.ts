import {
  CoverLetterResultSchema,
  InterviewPrepSchema,
  LINKEDIN_NOTE_MAX,
  OutreachSchema,
  RecruiterReviewSchema,
  ResumeSchema,
  RewriteResultSchema,
  ScoreAndGapsSchema,
  type CoverLetterResult,
  type Gap,
  type InterviewPrep,
  type Outreach,
  type RecruiterReview,
  type Resume,
  type RewriteResult,
  type ScoreAndGaps,
} from "@/lib/schema";
import { completeJson } from "./json";
import type { LLMProvider } from "./provider";
import { COVER_LETTER_SYSTEM, coverLetterUser } from "./prompts/cover-letter";
import { INTERVIEW_PREP_SYSTEM, interviewPrepUser } from "./prompts/interview-prep";
import { OUTREACH_SYSTEM, outreachUser } from "./prompts/outreach";
import { PARSE_RESUME_SYSTEM, parseResumeUser } from "./prompts/parse-resume";
import {
  RECRUITER_REVIEW_SYSTEM,
  recruiterReviewUser,
} from "./prompts/recruiter-review";
import { REWRITE_SYSTEM, rewriteUser } from "./prompts/rewrite";
import {
  SCORE_AND_GAPS_SYSTEM,
  scoreAndGapsUser,
} from "./prompts/score-and-gaps";

/** Optional per-call hooks (progress UI). */
export interface LLMHooks {
  onWait?: (ms: number) => void;
}

// Per-call output budgets. Groq's free tier is 8,000 tokens/min and counts the
// REQUESTED max_tokens against it, so a blanket 4096 forces rate-limit waits.
// Measured completions on a 5.4K-char resume (gpt-oss-20b): parse 1262,
// score 292, rewrite 932, cover letter 470, recruiter 1204; each limit below
// leaves ~2x headroom for longer resumes.
const MAX_TOKENS = {
  score: 900,
  cover: 800,
  outreach: 700, // ~300 tokens of output, ~2x headroom (not yet measured live)
  interview: 1800, // 8 questions x ~120 tokens, ~2x headroom (not yet measured live)
} as const;

const bulletCount = (r: Resume) =>
  r.experience.reduce((n, e) => n + e.bullets.length, 0) +
  r.projects.reduce((n, p) => n + p.bullets.length, 0);
// rewrite returns changes[] + bulletMeta[] (text + condensed per bullet), so it
// grows with bullet count; measured 932 tokens for ~14 bullets.
const rewriteMax = (r: Resume) => Math.min(4000, Math.max(1200, 600 + 110 * bulletCount(r)));
const recruiterMax = (r: Resume) => Math.min(3200, Math.max(2000, 1200 + 70 * bulletCount(r)));

export async function llmParseResume(
  rawText: string,
  providers?: LLMProvider[],
  hooks?: LLMHooks,
): Promise<Resume> {
  return completeJson(
    ResumeSchema,
    {
      system: PARSE_RESUME_SYSTEM,
      user: parseResumeUser(rawText),
      // Output size tracks input size (JSON ~ the resume's own length); a flat
      // limit would truncate a long resume into invalid JSON.
      maxTokens: Math.min(6000, Math.max(1500, Math.round(rawText.length * 0.35))),
      onWait: hooks?.onWait,
    },
    providers,
  );
}

export async function llmScoreAndGaps(
  resume: Resume,
  jdText: string,
  providers?: LLMProvider[],
  hooks?: LLMHooks,
): Promise<ScoreAndGaps> {
  return completeJson(
    ScoreAndGapsSchema,
    {
      system: SCORE_AND_GAPS_SYSTEM,
      user: scoreAndGapsUser(JSON.stringify(resume), jdText),
      maxTokens: MAX_TOKENS.score,
      onWait: hooks?.onWait,
    },
    providers,
  );
}

export async function llmRewrite(
  resume: Resume,
  jdText: string,
  gaps: Gap[],
  providers?: LLMProvider[],
  hooks?: LLMHooks,
): Promise<RewriteResult> {
  return completeJson(
    RewriteResultSchema,
    {
      system: REWRITE_SYSTEM,
      user: rewriteUser(JSON.stringify(resume), jdText, JSON.stringify(gaps)),
      temperature: 0.4,
      maxTokens: rewriteMax(resume),
      onWait: hooks?.onWait,
    },
    providers,
  );
}

export async function llmCoverLetter(
  resume: Resume,
  jdText: string,
  providers?: LLMProvider[],
  hooks?: LLMHooks,
): Promise<CoverLetterResult> {
  return completeJson(
    CoverLetterResultSchema,
    {
      system: COVER_LETTER_SYSTEM,
      user: coverLetterUser(JSON.stringify(resume), jdText),
      temperature: 0.5,
      maxTokens: MAX_TOKENS.cover,
      onWait: hooks?.onWait,
    },
    providers,
  );
}

/** Fit a note to LinkedIn's limit: cut at the last sentence end, else the last word. */
export function clampNote(note: string, max = LINKEDIN_NOTE_MAX): string {
  const s = note.trim();
  if (s.length <= max) return s;
  const head = s.slice(0, max);
  const sentence = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (sentence > max / 2) return head.slice(0, sentence + 1);
  return head.slice(0, head.lastIndexOf(" ", max - 2)).replace(/[,;:\s]+$/, "") + "…";
}

export async function llmOutreach(
  resume: Resume,
  jdText: string,
  providers?: LLMProvider[],
): Promise<Outreach> {
  const out = await completeJson(
    OutreachSchema,
    {
      system: OUTREACH_SYSTEM,
      user: outreachUser(JSON.stringify(resume), jdText),
      temperature: 0.5,
      maxTokens: MAX_TOKENS.outreach,
    },
    providers,
  );
  return { ...out, linkedinNote: clampNote(out.linkedinNote) };
}

export async function llmInterviewPrep(
  resume: Resume,
  jdText: string,
  providers?: LLMProvider[],
): Promise<InterviewPrep> {
  return completeJson(
    InterviewPrepSchema,
    {
      system: INTERVIEW_PREP_SYSTEM,
      user: interviewPrepUser(JSON.stringify(resume), jdText),
      temperature: 0.4,
      maxTokens: MAX_TOKENS.interview,
    },
    providers,
  );
}

export async function llmRecruiterReview(
  resume: Resume,
  jdText: string,
  gaps: Gap[],
  providers?: LLMProvider[],
  hooks?: LLMHooks,
): Promise<RecruiterReview> {
  return completeJson(
    RecruiterReviewSchema,
    {
      system: RECRUITER_REVIEW_SYSTEM,
      user: recruiterReviewUser(
        JSON.stringify(resume),
        jdText,
        JSON.stringify(gaps),
      ),
      temperature: 0.4,
      maxTokens: recruiterMax(resume),
      onWait: hooks?.onWait,
    },
    providers,
  );
}
