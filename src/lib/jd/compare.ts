// Rank 2-5 job descriptions against one resume by the deterministic ATS score
// only (no LLM call), so the order is stable and costs nothing.
import type { Resume } from "@/lib/schema";
import { deterministicScore } from "@/lib/ats/score";
import { jobKeywords } from "@/lib/ats/keywords";

export const MAX_JOBS = 5;
const MAX_JD_CHARS = 20_000;

export interface RankedJob {
  /** Position in the input list (0-based). */
  index: number;
  title: string;
  score: number;
  matched: string[];
  missing: string[];
}

/** First non-empty line, trimmed, as the job's display name. */
export function jobTitle(jd: string, fallback: string): string {
  const line = jd.split("\n").map((l) => l.replace(/^[\s#*•-]+/, "").trim()).find(Boolean);
  if (!line) return fallback;
  return line.length > 70 ? `${line.slice(0, 67)}…` : line;
}

/** Best match first; ties keep input order. Blank JDs are skipped. */
export function rankJobs(resume: Resume, jds: readonly string[]): RankedJob[] {
  return jds
    .slice(0, MAX_JOBS)
    .map((raw, index) => ({ jd: raw.slice(0, MAX_JD_CHARS), index }))
    .filter(({ jd }) => jd.trim())
    .map(({ jd, index }) => ({
      index,
      title: jobTitle(jd, `Job ${index + 1}`),
      score: deterministicScore(resume, jd).score,
      ...jobKeywords(resume, jd),
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
}
