// Placeholder detection + realistic auto-fill.
//
// The rewrite prompt deliberately inserts bracketed placeholders like "[X%]"
// instead of fabricating metrics. We replace each with a REALISTIC estimated
// number that fits the bullet's context, record it as an AI estimate (the UI
// flags these as suggestions to review — never as sourced fact), and never
// let a raw "[X%]" token reach an exported file. Export is never blocked.
import type { Resume } from "@/lib/schema";

export interface PlaceholderHit {
  /** Human-readable location, e.g. `Experience — Acme Corp, bullet 2`. */
  location: string;
  /** The raw placeholder token, e.g. `[X%]`. */
  token: string;
  /** Full text of the field containing the placeholder. */
  text: string;
  /** Machine path into the Resume object (for editor focusing). */
  path: string;
}

const BRACKET_RE = /\[([^\[\]\n]{0,40})\]/g;

/**
 * Is this bracketed content a placeholder (vs. legitimate bracketed text)?
 * Placeholder shapes: empty, X/N-style ([X%], [N users], [x]), numeric stubs
 * ([#], [0-9]?), and ALL-CAPS tokens ([NUMBER], [TEAM SIZE], [METRIC]).
 */
export function isPlaceholderContent(content: string): boolean {
  const t = content.trim();
  if (!t) return true; // "[]"
  if (/^(x{1,3}|n)\b/i.test(t)) return true; // [X%], [XX], [N], [N users]
  if (/^#+$/.test(t)) return true; // [#], [###]
  if (/^\d+%?$/.test(t)) return false; // [40%] — a real number, fine
  // ALL-CAPS (letters/spaces/underscores only, at least one letter)
  if (/^[A-Z][A-Z _-]*$/.test(t) && t === t.toUpperCase()) return true;
  return false;
}

/** Extract placeholder tokens from a single string. */
export function findPlaceholderTokens(text: string): string[] {
  const tokens: string[] = [];
  for (const match of text.matchAll(BRACKET_RE)) {
    if (isPlaceholderContent(match[1])) tokens.push(match[0]);
  }
  return tokens;
}

/* ------------------------------------------------------------------ */
/* Realistic auto-fill (deterministic, context-aware)                   */
/* ------------------------------------------------------------------ */

export interface Estimate {
  /** The realistic value we inserted, e.g. "30%" or "500 users". */
  value: string;
  /** The raw token it replaced, e.g. "[X%]". */
  original: string;
  /** Where it lives, e.g. `experience: Acme Corp (bullet 2)`. */
  location: string;
  /** Short context+value string used by the UI to spot/highlight it. */
  snippet: string;
}

const REDUCE_CTX =
  /reduc|cut|decreas|lower|shorten|drop|sav|fewer|faster|acceler|speed|latency|downtime|cost|time/i;
const INCREASE_CTX =
  /increas|improv|boost|grow|rais|gain|uplift|engag|adopt|revenue|conversion|throughput|reliab|efficien|coverage|performance/i;

/**
 * Pick a plausible value for a placeholder from its surrounding words.
 * Deterministic on purpose: same text always yields the same estimate, and
 * the numbers are deliberately modest (an efficiency gain reads like "30%",
 * never "300%").
 */
function estimateFor(token: string, before: string, after: string): string {
  const content = token.slice(1, -1).trim();
  // Unit words carried inside the token count as context: "[N users]" → "users".
  const ctx = `${before} ${content} ${after}`.toLowerCase();
  const suffix = content.replace(/^(x{1,3}|n|number|#+|metric)\b/i, "").trim();
  const wantsPercent = suffix.startsWith("%") || /percent/.test(ctx);

  if (wantsPercent) {
    const extra = suffix.replace(/^%/, "").trim();
    const pct = REDUCE_CTX.test(ctx) ? "30%" : INCREASE_CTX.test(ctx) ? "25%" : "20%";
    return extra ? `${pct} ${extra}` : pct;
  }

  let base: string;
  if (/team|direct report|mentor|engineer|developer|member|people|intern/.test(ctx)) {
    base = "5";
  } else if (/\$|revenue|budget|cost|saving|sales|arr/.test(ctx)) {
    base = "$50K";
  } else if (/user|customer|client|subscriber|account|stakeholder/.test(ctx)) {
    base = "500";
  } else if (/request|query|transaction|event|record|message|job/.test(ctx)) {
    base = "10K";
  } else if (/project|feature|release|deployment|integration|module|service/.test(ctx)) {
    base = "12";
  } else if (/hour|day|week|sprint/.test(ctx)) {
    base = "10";
  } else {
    base = REDUCE_CTX.test(ctx) || INCREASE_CTX.test(ctx) ? "25%" : "10";
  }
  return suffix && !base.includes(suffix) ? `${base} ${suffix}` : base;
}

/**
 * Replace every placeholder token in a string with a realistic estimate.
 * Returns the clean text plus a record of each fill (for UI flagging).
 */
export function fillPlaceholdersInText(
  text: string,
  location = "",
): { text: string; estimates: Estimate[] } {
  const estimates: Estimate[] = [];
  let out = "";
  let cursor = 0;
  for (const match of text.matchAll(BRACKET_RE)) {
    const token = match[0];
    const start = match.index ?? 0;
    if (!isPlaceholderContent(match[1])) continue;
    const before = text.slice(Math.max(0, start - 60), start);
    const afterCtx = text.slice(start + token.length, start + token.length + 60);
    const value = estimateFor(token, before, afterCtx);
    out += text.slice(cursor, start) + value;
    cursor = start + token.length;
    estimates.push({
      value,
      original: token,
      location,
      snippet: (before.slice(-12) + value).trim(),
    });
  }
  out += text.slice(cursor);
  return { text: out, estimates };
}

/** Fill every text field of a Resume (defense-in-depth used at export). */
export function fillPlaceholdersInResume(resume: Resume): {
  resume: Resume;
  estimates: Estimate[];
} {
  const next = JSON.parse(JSON.stringify(resume)) as Resume;
  const estimates: Estimate[] = [];
  const fill = (text: string, location: string): string => {
    const r = fillPlaceholdersInText(text, location);
    estimates.push(...r.estimates);
    return r.text;
  };

  next.summary = fill(next.summary, "Professional Summary");
  next.experience.forEach((exp, ei) => {
    const label = exp.company || exp.title || `entry ${ei + 1}`;
    exp.bullets = exp.bullets.map((b, bi) =>
      fill(b, `Experience — ${label}, bullet ${bi + 1}`),
    );
  });
  next.projects.forEach((proj, pi) => {
    const label = proj.name || `project ${pi + 1}`;
    proj.description = fill(proj.description, `Project — ${label}, description`);
    proj.bullets = proj.bullets.map((b, bi) =>
      fill(b, `Project — ${label}, bullet ${bi + 1}`),
    );
  });
  next.education.forEach((ed, ei) => {
    const label = ed.institution || `entry ${ei + 1}`;
    ed.details = ed.details.map((d, di) =>
      fill(d, `Education — ${label}, detail ${di + 1}`),
    );
  });
  return { resume: next, estimates };
}

/** Does this field's current text still contain one of the AI estimates? */
export function textHasEstimate(text: string, estimates: Estimate[]): boolean {
  return estimates.some((e) => e.snippet && text.includes(e.snippet));
}

/** Scan every text field of a Resume for unresolved placeholders. */
export function findPlaceholders(resume: Resume): PlaceholderHit[] {
  const hits: PlaceholderHit[] = [];
  const scan = (text: string, location: string, path: string) => {
    for (const token of findPlaceholderTokens(text)) {
      hits.push({ location, token, text, path });
    }
  };

  scan(resume.summary, "Professional Summary", "summary");

  resume.experience.forEach((exp, ei) => {
    const label = exp.company || exp.title || `entry ${ei + 1}`;
    exp.bullets.forEach((b, bi) =>
      scan(b, `Experience — ${label}, bullet ${bi + 1}`, `experience.${ei}.bullets.${bi}`),
    );
  });

  resume.projects.forEach((proj, pi) => {
    const label = proj.name || `project ${pi + 1}`;
    scan(proj.description, `Project — ${label}, description`, `projects.${pi}.description`);
    proj.bullets.forEach((b, bi) =>
      scan(b, `Project — ${label}, bullet ${bi + 1}`, `projects.${pi}.bullets.${bi}`),
    );
  });

  resume.education.forEach((ed, ei) => {
    const label = ed.institution || `entry ${ei + 1}`;
    ed.details.forEach((d, di) =>
      scan(d, `Education — ${label}, detail ${di + 1}`, `education.${ei}.details.${di}`),
    );
  });

  resume.skills.forEach((s, si) => scan(s, "Skills", `skills.${si}`));

  return hits;
}
