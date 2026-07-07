// Unresolved-placeholder detection (pre-export guard).
//
// The rewrite prompt deliberately inserts bracketed placeholders like "[X%]"
// instead of fabricating metrics. Those must be resolved by the user before
// export — a resume with a literal "[X%]" in it is worse than no metric.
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
