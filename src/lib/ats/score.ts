// Hybrid ATS scoring: a deterministic keyword/coverage model (no API call)
// blended with the LLM's semantic score.
import type { Resume, ScoreAndGaps, SubScores } from "@/lib/schema";

const STOPWORDS = new Set(
  `a an and are as at be been by for from has have if in into is it its of on
   or our that the their them they this to was we will with you your not can
   able about across after all also am any because both but do does doing each
   etc more most other over per such than then these those through under until
   up out what when where which while who whom why would should could may
   might must need needs needed using use used work working experience years
   year strong ability team plus join looking role position candidate ideal
   responsibilities requirements qualifications preferred required including
   knowledge skills skill us company job description apply salary
   benefits`.split(/\s+/),
);

/** Tokenize keeping tech-relevant symbols (c++, c#, node.js, ci/cd). */
export function tokenize(text: string): string[] {
  return (
    text
      .toLowerCase()
      // keep letters, digits, and + # . / - inside tokens
      .split(/[^a-z0-9+#./-]+/)
      .map((t) => t.replace(/^[./-]+|[./-]+$/g, ""))
      .filter((t) => t.length > 1 && !STOPWORDS.has(t) && !/^\d+$/.test(t))
  );
}

function bigrams(tokens: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    out.push(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return out;
}

/**
 * Weighted JD terms: term frequency dampened by log, weighted up for longer
 * (more specific) terms — a corpus-free TF-IDF approximation. Bigrams count
 * as high-signal phrases.
 */
export function jdTerms(jdText: string): Map<string, number> {
  const tokens = tokenize(jdText);
  const counts = new Map<string, number>();
  for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);
  for (const b of bigrams(tokens)) counts.set(b, (counts.get(b) ?? 0) + 1);

  const weights = new Map<string, number>();
  for (const [term, count] of counts) {
    const isPhrase = term.includes(" ");
    if (isPhrase && count < 2) continue; // only repeated phrases matter
    const specificity = isPhrase ? 2 : Math.min(term.length / 6, 1.5);
    weights.set(term, (1 + Math.log(count)) * specificity);
  }
  return weights;
}

export function resumeFullText(resume: Resume, rawText?: string): string {
  const parts: string[] = [rawText ?? ""];
  parts.push(resume.summary, resume.skills.join(" "));
  for (const e of resume.experience)
    parts.push(e.company, e.title, e.bullets.join(" "));
  for (const p of resume.projects)
    parts.push(p.name, p.description, p.technologies.join(" "), p.bullets.join(" "));
  for (const c of resume.certifications) parts.push(c.name, c.issuer);
  parts.push(...resume.achievements);
  for (const ed of resume.education)
    parts.push(ed.institution, ed.degree, ed.field, ed.details.join(" "));
  return parts.join(" ");
}

/** 0-100: weighted share of JD terms present in the resume. */
export function keywordMatchScore(resumeText: string, jdText: string): number {
  const terms = jdTerms(jdText);
  if (terms.size === 0) return 0;

  const resumeTokens = new Set(tokenize(resumeText));
  const resumePhrases = new Set(bigrams(tokenize(resumeText)));

  let matched = 0;
  let total = 0;
  for (const [term, weight] of terms) {
    total += weight;
    const hit = term.includes(" ")
      ? resumePhrases.has(term)
      : resumeTokens.has(term);
    if (hit) matched += weight;
  }
  return Math.round((matched / total) * 100);
}

/** 0-100: share of the JD's skill-like terms covered by resume skills/text. */
export function skillsCoverageScore(resume: Resume, jdText: string): number {
  const jdTokens = new Set(tokenize(jdText));
  const resumeTokens = new Set(tokenize(resumeFullText(resume)));

  // Skill-like = tokens with tech symbols, camel-ish length, or listed in
  // the resume skills of *any* candidate — approximated here as tokens that
  // look specific (length ≥ 3, not purely alphabetic common words).
  const skillLike = [...jdTokens].filter(
    (t) => /[+#./-]/.test(t) || t.length >= 4,
  );
  if (skillLike.length === 0) return 50;
  const covered = skillLike.filter((t) => resumeTokens.has(t)).length;
  return Math.round((covered / skillLike.length) * 100);
}

/** 0-100 heuristic: structural completeness / ATS-friendliness. */
export function formattingScore(resume: Resume): number {
  let score = 0;
  if (resume.contact.email) score += 20;
  if (resume.contact.phone) score += 10;
  if (resume.contact.name) score += 10;
  if (resume.summary) score += 15;
  if (resume.experience.length > 0) score += 20;
  if (resume.experience.every((e) => e.bullets.length > 0)) score += 10;
  if (resume.skills.length >= 5) score += 10;
  if (resume.education.length > 0) score += 5;
  return Math.min(score, 100);
}

/** 0-100: share of experience/project bullets with measurable impact. */
export function quantificationScore(resume: Resume): number {
  const bullets = [
    ...resume.experience.flatMap((e) => e.bullets),
    ...resume.projects.flatMap((p) => p.bullets),
  ];
  if (bullets.length === 0) return 0;
  const quantified = bullets.filter((b) =>
    /\d|%|\$|\bmillion\b|\bthousand\b|\bbillion\b/i.test(b),
  ).length;
  return Math.round((quantified / bullets.length) * 100);
}

const SUB_WEIGHTS: Record<keyof SubScores, number> = {
  keywordMatch: 0.35,
  skillsCoverage: 0.35,
  formatting: 0.15,
  quantification: 0.15,
};

export interface DeterministicScore {
  score: number;
  subScores: SubScores;
}

/** Pure deterministic score — runs with no API call. */
export function deterministicScore(
  resume: Resume,
  jdText: string,
  rawResumeText?: string,
): DeterministicScore {
  const text = resumeFullText(resume, rawResumeText);
  const subScores: SubScores = {
    keywordMatch: keywordMatchScore(text, jdText),
    skillsCoverage: skillsCoverageScore(resume, jdText),
    formatting: formattingScore(resume),
    quantification: quantificationScore(resume),
  };
  const score = Math.round(
    (Object.keys(SUB_WEIGHTS) as (keyof SubScores)[]).reduce(
      (acc, k) => acc + subScores[k] * SUB_WEIGHTS[k],
      0,
    ),
  );
  return { score, subScores };
}

const DETERMINISTIC_BLEND = 0.55; // deterministic weight vs LLM semantic

/**
 * Blend the deterministic score with the LLM analysis. If the LLM analysis
 * is unavailable, the deterministic score stands alone.
 */
export function blendScores(
  det: DeterministicScore,
  llm?: Pick<ScoreAndGaps, "semanticScore" | "subScores"> | null,
): { overallScore: number; subScores: SubScores } {
  if (!llm) return { overallScore: det.score, subScores: det.subScores };

  const subScores: SubScores = {
    keywordMatch: Math.round(
      (det.subScores.keywordMatch + llm.subScores.keywordMatch) / 2,
    ),
    skillsCoverage: Math.round(
      (det.subScores.skillsCoverage + llm.subScores.skillsCoverage) / 2,
    ),
    formatting: Math.round(
      (det.subScores.formatting + llm.subScores.formatting) / 2,
    ),
    quantification: Math.round(
      (det.subScores.quantification + llm.subScores.quantification) / 2,
    ),
  };
  const overallScore = Math.round(
    det.score * DETERMINISTIC_BLEND +
      llm.semanticScore * (1 - DETERMINISTIC_BLEND),
  );
  return { overallScore: clamp(overallScore), subScores };
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, n));
}
