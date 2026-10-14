// Invariant #1 backstop: the LLM sometimes copies a JD requirement ("2+ years
// of hands-on experience") into the summary/cover letter as if it were the
// candidate's own. Remove a years-of-experience claim the resume's own dates
// can't support. The prompts forbid it too; this catches the misses.
import type { Resume } from "@/lib/schema";

/** Whole years between the earliest experience start year and `now`. */
export function experienceYears(resume: Resume, now = new Date().getFullYear()): number {
  const starts = resume.experience
    .map((e) => e.startDate.match(/\b(19|20)\d{2}\b/)?.[0])
    .filter((y): y is string => !!y)
    .map(Number);
  return starts.length ? Math.max(0, now - Math.min(...starts)) : 0;
}

// "<N>+ years [of] " when "experience" follows within ~3 words.
const YEARS_CLAIM = /\b(\d+)\+?\s*years?\s+(?:of\s+)?(?=(?:\S+\s+){0,3}experience\b)/gi;

export function stripUnsupportedYears(text: string, resume: Resume, now?: number): string {
  const supported = experienceYears(resume, now);
  const original = JSON.stringify(resume);
  return text.replace(YEARS_CLAIM, (claim, n) =>
    Number(n) <= supported || original.includes(claim.trim()) ? claim : "",
  );
}
