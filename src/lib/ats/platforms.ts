// Per-platform ATS simulation: scores a resume the way six enterprise ATS
// platforms are *documented* to behave (strict vs. lenient parsing, exact vs.
// semantic keyword matching, different weights). Deterministic, no API call.
//
// Profiles and scoring model ported from ats-screener
// (https://github.com/sunnypatell/ats-screener), MIT License,
// Copyright (c) 2026 Sunny Patel. These are approximations from public docs,
// NOT the vendors' proprietary algorithms.
//
// Differences from the original, on purpose:
//  - Input is our structured Resume (not raw parsed text), so section
//    detection is exact rather than heuristic.
//  - Layout flags (columns/tables/images) are not scored: our exports are
//    always single-column plain text, so they could never fire.
import type { Resume } from "@/lib/schema";
import { resumeFullText, tokenize } from "./score";
import { areSynonyms, getCanonical } from "./synonyms";

type Strategy = "exact" | "fuzzy" | "semantic";
type Weights = {
  formatting: number;
  keywordMatch: number;
  sections: number;
  experience: number;
  education: number;
  quantification: number;
};

export interface ScoringInput {
  text: string;
  skills: string[];
  sections: string[];
  bullets: string[];
  educationText: string;
  pageCount: number;
  wordCount: number;
  jd: string;
}

interface Quirk {
  // Positive = deduction, negative = bonus.
  check: (i: ScoringInput) => { penalty: number; message: string } | null;
}

export interface PlatformProfile {
  name: string;
  vendor: string;
  description: string;
  strictness: number;
  strategy: Strategy;
  weights: Weights;
  requiredSections: string[];
  quirks: Quirk[];
  passingScore: number;
}

const quantified = (b: string) => /\d+%|\$[\d,]+|\d+\s*(?:x|times)/i.test(b);
const missingOf = (i: ScoringInput, req: string[]) =>
  req.filter((r) => !i.sections.includes(r));

export const PROFILES: PlatformProfile[] = [
  {
    name: "Workday",
    vendor: "Workday, Inc.",
    description: "Strict parser, exact keyword matching, demands clean formatting",
    strictness: 0.9,
    strategy: "exact",
    weights: { formatting: 0.25, keywordMatch: 0.3, sections: 0.15, experience: 0.15, education: 0.1, quantification: 0.05 },
    requiredSections: ["contact", "experience", "education", "skills"],
    quirks: [
      {
        check: (i) =>
          i.pageCount > 2
            ? { penalty: 8, message: `Resume is ${i.pageCount} pages. Workday may truncate content beyond page 2.` }
            : null,
      },
    ],
    passingScore: 70,
  },
  {
    name: "Taleo",
    vendor: "Oracle",
    description: "Boolean keyword filtering, knockout questions, rigid parsing",
    strictness: 0.85,
    strategy: "exact",
    weights: { formatting: 0.2, keywordMatch: 0.35, sections: 0.15, experience: 0.15, education: 0.1, quantification: 0.05 },
    requiredSections: ["contact", "experience", "education", "skills"],
    quirks: [
      {
        check: (i) =>
          i.jd && i.skills.length < 5
            ? { penalty: 10, message: "Very few skills listed. Taleo relies heavily on keyword matching, so list relevant skills explicitly." }
            : null,
      },
      {
        check: (i) => {
          const m = missingOf(i, ["contact", "experience", "education", "skills"]);
          return m.length > 1
            ? { penalty: 8, message: `Missing standard sections: ${m.join(", ")}. Taleo requires clearly labeled sections.` }
            : null;
        },
      },
    ],
    passingScore: 65,
  },
  {
    name: "SuccessFactors",
    vendor: "SAP",
    description: "Enterprise structured parsing, rigid field mapping, exact matching",
    strictness: 0.85,
    strategy: "exact",
    weights: { formatting: 0.25, keywordMatch: 0.25, sections: 0.2, experience: 0.15, education: 0.1, quantification: 0.05 },
    requiredSections: ["contact", "experience", "education", "skills"],
    quirks: [
      {
        check: (i) =>
          !/\b(19|20)\d{2}\b/.test(i.text)
            ? { penalty: 10, message: "No dates detected. SuccessFactors requires structured date fields for each position." }
            : i.bullets.length === 0
              ? { penalty: 8, message: "No clear experience entries detected. SuccessFactors needs structured employer/title/date fields." }
              : null,
      },
      {
        check: (i) => {
          const m = missingOf(i, ["contact", "experience", "education", "skills"]);
          return m.length
            ? { penalty: m.length * 5, message: `Missing sections: ${m.join(", ")}. SuccessFactors maps standard sections to structured fields.` }
            : null;
        },
      },
    ],
    passingScore: 65,
  },
  {
    name: "iCIMS",
    vendor: "iCIMS, Inc.",
    description: "AI-assisted matching, fuzzy keywords, more format-tolerant",
    strictness: 0.6,
    strategy: "fuzzy",
    weights: { formatting: 0.15, keywordMatch: 0.3, sections: 0.15, experience: 0.2, education: 0.1, quantification: 0.1 },
    requiredSections: ["contact", "experience", "education"],
    quirks: [
      {
        check: (i) =>
          i.skills.length >= 10
            ? { penalty: -5, message: "Comprehensive skills list detected. iCIMS skill-taxonomy matching benefits from detailed skill listings." }
            : null,
      },
    ],
    passingScore: 60,
  },
  {
    name: "Greenhouse",
    vendor: "Greenhouse Software",
    description: "Structured scorecards, semantic matching, lenient formatting",
    strictness: 0.4,
    strategy: "semantic",
    weights: { formatting: 0.1, keywordMatch: 0.25, sections: 0.1, experience: 0.25, education: 0.1, quantification: 0.2 },
    requiredSections: ["experience", "education"],
    quirks: [
      {
        check: (i) =>
          i.bullets.filter(quantified).length / Math.max(1, i.bullets.length) >= 0.4
            ? { penalty: -8, message: "Strong quantification in experience bullets. Greenhouse scorecards reward measurable impact." }
            : null,
      },
      {
        check: (i) =>
          i.sections.includes("projects")
            ? { penalty: -3, message: "Projects section detected. Greenhouse hiring managers value seeing project work." }
            : null,
      },
    ],
    passingScore: 55,
  },
  {
    name: "Lever",
    vendor: "Employ Inc.",
    description: "Contextual matching, lenient parsing, values narrative quality",
    strictness: 0.35,
    strategy: "semantic",
    weights: { formatting: 0.08, keywordMatch: 0.22, sections: 0.1, experience: 0.3, education: 0.1, quantification: 0.2 },
    requiredSections: ["experience"],
    quirks: [
      {
        check: (i) => {
          const avg = i.bullets.length
            ? i.bullets.reduce((s, b) => s + b.length, 0) / i.bullets.length
            : 0;
          return avg >= 60 && avg <= 150
            ? { penalty: -5, message: "Well-detailed experience descriptions. Lever's contextual matching works best with descriptive bullets." }
            : null;
        },
      },
      {
        check: (i) =>
          i.sections.includes("summary")
            ? { penalty: -3, message: "Professional summary detected. Lever uses it for candidate context." }
            : null,
      },
    ],
    passingScore: 50,
  },
];

// ---------- component scorers (condensed from ats-screener) ----------

const ACTION_VERBS = new Set(
  `achieved accelerated administered advanced analyzed architected automated built
   centralized championed collaborated consolidated contributed converted
   coordinated created decreased delivered designed developed directed drove
   eliminated enabled engineered established exceeded executed expanded
   facilitated founded generated grew headed identified implemented improved
   increased influenced initiated innovated integrated introduced launched led
   leveraged managed maximized mentored migrated modernized negotiated operated
   optimized orchestrated organized outperformed overhauled oversaw pioneered
   planned presented prioritized produced programmed proposed published raised
   recommended redesigned reduced refactored reorganized replaced researched
   resolved restructured revamped scaled secured simplified spearheaded
   standardized streamlined strengthened supervised surpassed trained
   transformed translated unified upgraded`.split(/\s+/),
);

const QUANT_PATTERNS = [
  /\d+%/, /\$[\d,]+/, /\d+\s*(?:x|times)/i,
  /\d+\+?\s*(?:users?|customers?|clients?|employees?|members?|team)/i,
  /\d+\+?\s*(?:projects?|products?|applications?|systems?|services?)/i,
  /(?:top|first|#)\s*\d+/i, /\d+\s*(?:hours?|days?|weeks?|months?|years?)/i,
  /\d{1,3}(?:,\d{3})+/, /\d+\s*(?:million|billion|thousand|k|m|b)\b/i,
];

function scoreFormatting(i: ScoringInput, strictness: number) {
  let d = 0;
  const issues: string[] = [];
  if (i.pageCount > 2) {
    d += 5 * strictness;
    issues.push(`Resume is ${i.pageCount} pages (1-2 preferred).`);
  }
  if (i.wordCount < 150) {
    d += 10 * strictness;
    issues.push(`Only ${i.wordCount} words. This may indicate insufficient content.`);
  } else if (i.wordCount > 1500) {
    d += 3 * strictness;
    issues.push(`${i.wordCount} words is above average. Consider trimming.`);
  }
  const special =
    (i.text.match(/[^\w\s.,;:!?@#$%&*()\-+=/\\'"]/g) ?? []).length /
    Math.max(1, i.text.length);
  if (special > 0.05) {
    d += 8 * strictness;
    issues.push("High density of special characters suggests encoding problems.");
  }
  return { score: Math.max(0, Math.round(100 - d)), issues };
}

function scoreExperience(bullets: string[]) {
  if (!bullets.length) {
    return { score: 0, quantified: 0, actionVerbs: 0, notes: ["No experience bullets found."] };
  }
  let q = 0;
  let a = 0;
  for (const b of bullets) {
    if (QUANT_PATTERNS.some((p) => p.test(b))) q++;
    const first = b.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, "");
    if (first && ACTION_VERBS.has(first)) a++;
  }
  const n = bullets.length;
  const count = n >= 8 ? 30 : n >= 5 ? 25 : n >= 3 ? 20 : 10;
  const score = Math.round(
    Math.min(100, Math.min(1, q / n / 0.4) * 40 + Math.min(1, a / n / 0.7) * 30 + count),
  );
  const notes = [
    `${Math.round((q / n) * 100)}% of bullets are quantified (aim for 40%+).`,
    `${Math.round((a / n) * 100)}% of bullets start with an action verb (aim for 70%+).`,
  ];
  return { score, quantified: q, actionVerbs: a, notes };
}

const DEGREE = /phd|ph\.d|doctor|master|mba|\bm\.?s\b|\bm\.?a\b|\bm\.?tech\b|\bmsc\b|\bmca\b|bachelor|\bb\.?s\b|\bb\.?a\b|\bb\.?tech\b|\bb\.?e\b|\bbsc\b|\bb\.?com\b|\bbca\b|b\.?eng|associate|diploma|certificate/i;

function scoreEducation(t: string) {
  if (!t.trim()) return { score: 20, notes: ["No education section found."] };
  const notes: string[] = [];
  let s = 0;
  if (DEGREE.test(t)) s += 30;
  else notes.push("No clear degree type found. State your degree explicitly.");
  if (/[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)+/.test(t)) s += 20;
  else notes.push("Institution name may not be clearly parseable.");
  if (/\b(19|20)\d{2}\b/.test(t)) s += 15;
  else notes.push("No graduation date found. Include your graduation year.");
  if (/\b(?:in|of)\s+[A-Z]/.test(t) || /computer science|engineering|business|mathematics|biology|chemistry|physics|psychology|economics|finance|accounting|marketing|nursing|law|education|design/i.test(t)) s += 15;
  else notes.push("Consider explicitly stating your field of study.");
  if (/\bgpa\b|\b[34]\.\d{1,2}\s*\/?\s*4/i.test(t)) s += 10;
  if (/cum laude|dean'?s?\s*list|honors?|distinction/i.test(t)) s += 10;
  return { score: Math.min(100, s), notes };
}

function matchKeywords(text: string, jd: string, strategy: Strategy) {
  if (!jd.trim()) return { score: 100, matched: [], missing: [], synonymMatched: [] };
  const resumeTerms = new Set(tokenize(text));
  const resumeCanon = new Set([...resumeTerms].map(getCanonical));
  const jdTerms = [...new Set(tokenize(jd))];
  if (!jdTerms.length) return { score: 100, matched: [], missing: [], synonymMatched: [] };
  const lower = text.toLowerCase();
  const matched: string[] = [];
  const missing: string[] = [];
  const synonymMatched: string[] = [];

  for (const term of jdTerms) {
    if (resumeTerms.has(term)) { matched.push(term); continue; }
    if (strategy === "exact") { missing.push(term); continue; }
    if (
      resumeCanon.has(getCanonical(term)) ||
      [...resumeTerms].some((r) => areSynonyms(r, term))
    ) { synonymMatched.push(term); continue; }
    if (strategy === "fuzzy") { missing.push(term); continue; }
    // semantic: loose containment ("react" ~ "reactjs"), min 3 chars
    if (
      [...resumeTerms].some(
        (r) => Math.min(r.length, term.length) >= 3 && (r.includes(term) || term.includes(r)),
      )
    ) { synonymMatched.push(term); continue; }
    if (term.length >= 4 && lower.includes(term)) { matched.push(term); continue; }
    missing.push(term);
  }
  const eff = matched.length + synonymMatched.length * 0.8;
  return { score: Math.round(Math.min(100, (eff / jdTerms.length) * 100)), matched, missing, synonymMatched };
}

/**
 * Order missing JD terms for display: skill-like terms (acronyms, tool names,
 * anything capitalized mid-sentence in the posting: AWS, EC2, Terraform) before
 * generic verbs ("design", "manage"), which would otherwise lead the list.
 */
function rankMissing(missing: string[], jd: string): string[] {
  const skillLike = (t: string) => {
    if (/[+#./\d-]/.test(t)) return true;
    const esc = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const m of jd.matchAll(new RegExp(`\\b${esc}\\b`, "gi"))) {
      if (!/[A-Z]/.test(m[0])) continue;
      // Ignore a capital that is only a bullet/sentence start.
      const before = jd.slice(0, m.index).replace(/[ \t]+$/, "");
      if (before === "" || /[-*•.!?\n#]$/.test(before)) continue;
      return true;
    }
    return false;
  };
  const hits = missing.filter(skillLike);
  return [...hits, ...missing.filter((t) => !hits.includes(t))];
}

// ---------- public API ----------

export interface PlatformResult {
  name: string;
  vendor: string;
  description: string;
  strategy: Strategy;
  score: number;
  passes: boolean;
  passingScore: number;
  parts: { label: string; score: number }[];
  missingKeywords: string[];
  suggestions: string[];
}

export function buildInput(resume: Resume, jd: string, pageCount = 1): ScoringInput {
  const r = resume;
  const sections = [
    (r.contact.name || r.contact.email) && "contact",
    r.summary && "summary",
    r.experience.length && "experience",
    r.education.length && "education",
    r.skills.length && "skills",
    r.projects.length && "projects",
    r.certifications.length && "certifications",
  ].filter(Boolean) as string[];
  const text = resumeFullText(r);
  return {
    text,
    skills: r.skills,
    sections,
    bullets: r.experience.flatMap((e) => e.bullets),
    educationText: r.education
      .map((e) =>
        [e.institution, e.degree, e.field && `in ${e.field}`, e.startDate, e.endDate, e.details.join(" ")].join(" "),
      )
      .join("\n"),
    pageCount,
    wordCount: text.split(/\s+/).filter(Boolean).length,
    jd,
  };
}

export function scorePlatform(i: ScoringInput, p: PlatformProfile): PlatformResult {
  const fmt = scoreFormatting(i, p.strictness);
  const kw = matchKeywords(i.text, i.jd, p.strategy);
  const present = p.requiredSections.filter((s) => i.sections.includes(s));
  const missingSections = p.requiredSections.filter((s) => !i.sections.includes(s));
  const sectionScore = Math.round((present.length / p.requiredSections.length) * 100);
  const exp = scoreExperience(i.bullets);
  const edu = scoreEducation(i.educationText);
  const quant = i.bullets.length ? Math.round((exp.quantified / i.bullets.length) * 100) : 0;

  const w = p.weights;
  const weighted =
    fmt.score * w.formatting + kw.score * w.keywordMatch + sectionScore * w.sections +
    exp.score * w.experience + edu.score * w.education + quant * w.quantification;

  let adj = 0;
  const suggestions: string[] = [];
  for (const q of p.quirks) {
    const res = q.check(i);
    if (!res) continue;
    adj -= res.penalty;
    suggestions.push(res.message);
  }
  const score = Math.max(0, Math.min(100, Math.round(weighted + adj)));

  const missingRanked = rankMissing(kw.missing, i.jd);
  if (kw.score < 60 && missingRanked.length) {
    suggestions.unshift(
      `Add missing keywords from the job description: ${missingRanked.slice(0, 5).join(", ")}.` +
        (p.strategy === "exact" ? ` ${p.name} matches literally, so use the posting's exact terms, not synonyms.` : ""),
    );
  }
  if (missingSections.length) {
    suggestions.push(`Add missing sections: ${missingSections.join(", ")}. ${p.name} expects them.`);
  }
  if (i.bullets.length && exp.quantified / i.bullets.length < 0.3) {
    suggestions.push("Add more quantified achievements (numbers, percentages, dollar amounts).");
  }
  suggestions.push(...fmt.issues, ...(edu.score < 50 ? edu.notes : []));

  return {
    name: p.name,
    vendor: p.vendor,
    description: p.description,
    strategy: p.strategy,
    score,
    passes: score >= p.passingScore,
    passingScore: p.passingScore,
    parts: [
      { label: "Formatting", score: fmt.score },
      { label: "Keywords", score: kw.score },
      { label: "Sections", score: sectionScore },
      { label: "Experience", score: exp.score },
      { label: "Education", score: edu.score },
    ],
    missingKeywords: missingRanked.slice(0, 8),
    suggestions,
  };
}

/** Score a resume against all six platforms. Deterministic: same input, same output. */
export function scoreAllPlatforms(resume: Resume, jd: string, pageCount = 1): PlatformResult[] {
  const input = buildInput(resume, jd, pageCount);
  return PROFILES.map((p) => scorePlatform(input, p));
}
