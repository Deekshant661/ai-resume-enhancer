import {
  CoverLetterResultSchema,
  RecruiterReviewSchema,
  ResumeSchema,
  RewriteResultSchema,
  ScoreAndGapsSchema,
  type CoverLetterResult,
  type Gap,
  type RecruiterReview,
  type Resume,
  type RewriteResult,
  type ScoreAndGaps,
} from "@/lib/schema";
import { completeJson } from "./json";
import type { LLMProvider } from "./provider";
import { COVER_LETTER_SYSTEM, coverLetterUser } from "./prompts/cover-letter";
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

export async function llmParseResume(
  rawText: string,
  providers?: LLMProvider[],
): Promise<Resume> {
  return completeJson(
    ResumeSchema,
    { system: PARSE_RESUME_SYSTEM, user: parseResumeUser(rawText) },
    providers,
  );
}

export async function llmScoreAndGaps(
  resume: Resume,
  jdText: string,
  providers?: LLMProvider[],
): Promise<ScoreAndGaps> {
  return completeJson(
    ScoreAndGapsSchema,
    {
      system: SCORE_AND_GAPS_SYSTEM,
      user: scoreAndGapsUser(JSON.stringify(resume), jdText),
    },
    providers,
  );
}

export async function llmRewrite(
  resume: Resume,
  jdText: string,
  gaps: Gap[],
  providers?: LLMProvider[],
): Promise<RewriteResult> {
  return completeJson(
    RewriteResultSchema,
    {
      system: REWRITE_SYSTEM,
      user: rewriteUser(JSON.stringify(resume), jdText, JSON.stringify(gaps)),
      temperature: 0.4,
    },
    providers,
  );
}

export async function llmCoverLetter(
  resume: Resume,
  jdText: string,
  providers?: LLMProvider[],
): Promise<CoverLetterResult> {
  return completeJson(
    CoverLetterResultSchema,
    {
      system: COVER_LETTER_SYSTEM,
      user: coverLetterUser(JSON.stringify(resume), jdText),
      temperature: 0.5,
    },
    providers,
  );
}

export async function llmRecruiterReview(
  resume: Resume,
  jdText: string,
  gaps: Gap[],
  providers?: LLMProvider[],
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
      maxTokens: 4096,
    },
    providers,
  );
}
