// JD keyword report + line highlighting for the "keyword highlighting" view.
// Pure and deterministic: same tokenizer as score.ts, same "fuzzy" match rule
// (exact, canonical, or synonym) as matchKeywords in platforms.ts.
//
// The keyword list is advice the user acts on ("add these to your resume"),
// so it is stricter than the platform scores' term list: only words that look
// like skills or tools, never company names, places, filler or benefits.
import type { Resume } from "@/lib/schema";
import { resumeFullText, tokenize } from "./score";
import { getCanonical, getSynonyms } from "./synonyms";

export interface KeywordReport {
  /** JD keywords the resume has (exact or synonym), display casing from the JD, deduped, in JD order. */
  matched: string[];
  /** JD keywords the resume lacks, display casing from the JD; tool-shaped terms first. */
  missing: string[];
}

export interface Segment { text: string; hit: boolean }

// Synonym-group entries that are also ordinary words.
const EVERYDAY = new Set([
  "next", "node", "express", "spring", "swift", "ruby", "rust", "containers",
  "torch", "word", "lean", "waterfall", "communication",
]);
// Tool-shaped or acronym tokens that are not skills.
const NOT_SKILLS = new Set([
  "e.g", "i.e", "etc", "and/or", "full-time", "part-time", "on-call", "on-site",
  "fast-paced", "cross-functional", "u.s", "u.s.a", "usa", "uk", "eu", "pto",
  "eoe", "llc", "inc", "ceo", "cto", "cfo", "coo", "vp", "remote/hybrid",
  "self-starter", "detail-oriented", "high-quality", "world-class", "end-to-end",
  "day-to-day", "long-term", "short-term", "hands-on", "well-being",
  "problem-solving", "decision-making", "ca", "ny", "tx", "wa", "nj", "il", "fl",
]);
// A plain capitalised word ("Kafka") counts only in a sentence about skills;
// "Acme Corp", "San Francisco" and title words never appear in one.
const SKILL_CONTEXT =
  /\b(?:experience|proficien\w*|knowledge|familiar\w*|expertise|skills?|tools?|stack|technolog\w*|frameworks?|languages?|platforms?|using|with|such as)\b/i;

/** Raw token spans of `text`, split and trimmed exactly like tokenize (no filtering). */
function spans(text: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (const m of text.matchAll(/[a-z0-9+#./-]+/gi)) {
    const lead = m[0].match(/^[./-]*/)![0].length;
    const body = m[0].slice(lead).replace(/[./-]+$/, "");
    if (body) out.push({ start: m.index + lead, end: m.index + lead + body.length });
  }
  return out;
}

const inSynonymGroup = (t: string) => getSynonyms(t).length > 1;
/** Short or everyday words ("go", "express") only count when capitalised. */
const ambiguous = (t: string) => /^[a-z]+$/.test(t) && (t.length < 4 || EVERYDAY.has(t));
const toolShaped = (raw: string) =>
  /[a-z][A-Z]/.test(raw) || // GraphQL, TypeScript
  /[+#]/.test(raw) || // C++, C#
  /[a-z][./][a-z]/i.test(raw) || // Node.js, CI/CD
  (/[a-z]/i.test(raw) && /\d/.test(raw)); // EC2, S3, ES6
const acronym = (raw: string) => /^[A-Z]{2,6}s?$/.test(raw);

interface Occurrence { raw: string; sentence: string; sentenceStart: boolean; firstLine: boolean }

function isKeyword(t: string, occ: Occurrence[]): boolean {
  // Amounts and counts ("5+", "401k", "$40M", "10x", "24/7") aren't skills.
  if (NOT_SKILLS.has(t) || /^\d+(?:\.\d+)?(?:k|m|mm|b|bn|x|%|\+)?$/i.test(t) || /^\d+(?:[/.-]\d+)+$/.test(t)) return false;
  const cased = occ.filter((o) => o.raw !== o.raw.toLowerCase());
  if (inSynonymGroup(t)) return !ambiguous(t) || cased.length > 0;
  if (occ.some((o) => toolShaped(o.raw) || acronym(o.raw))) return true;
  // The title line names the company, place and role: those words aren't skills
  // even when reused later ("Acme Corp builds tools").
  if (occ.some((o) => o.firstLine)) return false;
  return cased.some((o) => !o.sentenceStart && SKILL_CONTEXT.test(o.sentence));
}

export function jobKeywords(resume: Resume, jd: string): KeywordReport {
  // "React/Node.js" on a resume has both React and Node.js.
  const resumeTerms = new Set<string>();
  for (const t of tokenize(resumeFullText(resume))) {
    resumeTerms.add(t);
    if (t.includes("/")) for (const p of t.split("/")) if (p) resumeTerms.add(p);
  }
  const resumeCanon = new Set([...resumeTerms].map(getCanonical));

  // Every JD occurrence with its sentence, for the context checks above.
  const bounds = [0, ...[...jd.matchAll(/\n|[.!?:](?=\s)/g)].map((m) => m.index + 1), jd.length];
  const firstLineEnd = jd.indexOf("\n") === -1 ? jd.length : jd.indexOf("\n");
  const occurrences = new Map<string, Occurrence[]>();
  let b = 0;
  for (const s of spans(jd)) {
    while (bounds[b + 1] <= s.start) b++;
    const raw = jd.slice(s.start, s.end);
    const list = occurrences.get(raw.toLowerCase()) ?? [];
    list.push({
      raw,
      sentence: jd.slice(bounds[b], bounds[b + 1]),
      sentenceStart: !/\S/.test(jd.slice(bounds[b], s.start).replace(/[-*•#]/g, "")),
      firstLine: s.start < firstLineEnd,
    });
    occurrences.set(raw.toLowerCase(), list);
  }

  const matched: string[] = [];
  const strong: string[] = [];
  const weak: string[] = [];
  for (const t of new Set(tokenize(jd))) {
    const occ = occurrences.get(t) ?? [];
    if (!isKeyword(t, occ)) continue;
    const shown = occ.find((o) => o.raw !== o.raw.toLowerCase())?.raw ?? occ[0]?.raw ?? t;
    // areSynonyms(r, t) is exactly getCanonical(r) === getCanonical(t).
    if (resumeTerms.has(t) || resumeCanon.has(getCanonical(t))) matched.push(shown);
    else (shown !== shown.toLowerCase() || toolShaped(shown) ? strong : weak).push(shown);
  }
  return { matched, missing: [...strong, ...weak] };
}

/** Split one rendered line into segments; joined text === line exactly. */
export function highlightSegments(line: string, matched: readonly string[]): Segment[] {
  const keys = new Set(matched.map((k) => k.toLowerCase()));
  const canon = new Set(matched.map(getCanonical));
  const isHit = (raw: string) => {
    const tok = raw.toLowerCase();
    if (!keys.has(tok) && !canon.has(getCanonical(tok))) return false;
    return !ambiguous(tok) || raw !== tok; // "go live" isn't Go
  };
  const out: Segment[] = [];
  const push = (text: string, hit: boolean) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.hit === hit) last.text += text;
    else out.push({ text, hit });
  };
  let pos = 0;
  const mark = (start: number, end: number) => {
    push(line.slice(pos, start), false);
    push(line.slice(start, end), true);
    pos = end;
  };
  for (const { start, end } of spans(line)) {
    const raw = line.slice(start, end);
    if (isHit(raw)) { mark(start, end); continue; }
    // "React/Node.js": highlight the parts that match.
    let at = start;
    for (const part of raw.split("/")) {
      if (part && raw.includes("/") && isHit(part)) mark(at, at + part.length);
      at += part.length + 1;
    }
  }
  push(line.slice(pos), false);
  return out;
}
