// One-page auto-fit engine (Phase 10).
//
// The LLM only *ranks* content (bulletMeta: relevanceScore + condensedVersion).
// This module provides the actual guarantee: it lays the resume out with real
// font metrics (pdf-lib Helvetica), measures rendered height against one US
// Letter page, and applies a strict fit cascade until it fits — or stops at
// the readability floors (body ≥ 10pt, margins ≥ 0.5in) and reports a warning
// instead of producing an unreadable page.
//
// ATS constraints enforced throughout: single column, standard section order
// (contact → summary → experience → education → skills), one-line role
// headers, plain dash bullets, contact info in the body.
import { PDFDocument, StandardFonts, type PDFFont } from "pdf-lib";
import type { BulletMeta, Resume } from "@/lib/schema";

/* ------------------------------------------------------------------ */
/* Style presets (values from ONE_PAGE_REFERENCE.md)                    */
/* ------------------------------------------------------------------ */

export interface FitStyle {
  marginIn: number; // 1 → 0.75 → 0.5 (floor)
  bodyPt: number; // 11 → 10.5 → 10 (floor)
  headingPt: number; // 13–14
  namePt: number;
  lineSpacing: number; // 1.15 → 1.0
  sectionGapPt: number; // space above each heading: ~9 baseline, ~5 compact
  paraGapPt: number; // gap between blocks (roles, paragraphs)
}

export const BASELINE_STYLE: FitStyle = {
  marginIn: 1,
  bodyPt: 11,
  headingPt: 13,
  namePt: 17,
  lineSpacing: 1.15,
  sectionGapPt: 9,
  paraGapPt: 4,
};

export const PAGE = { widthPt: 612, heightPt: 792 }; // US Letter, 72pt/in

export {
  DEFAULT_SECTION_ORDER,
  SECTION_KEYS,
  normalizeSectionOrder,
  type SectionKey,
} from "./sections";
import { normalizeSectionOrder, type SectionKey } from "./sections";

const CRITICAL_RELEVANCE = 0.8; // ≥ this = JD-critical: never condensed/dropped
const DEFAULT_RELEVANCE = 0.5; // bullets the LLM didn't rank
const MIN_BULLETS_PER_ROLE = 2;
const MAX_SKILLS_WHEN_TRIMMING = 12;

/* ------------------------------------------------------------------ */
/* Layout: build drawable lines with real font metrics                  */
/* ------------------------------------------------------------------ */

export interface LayoutItem {
  kind: "text" | "rule";
  text: string;
  bold: boolean;
  sizePt: number;
  indentPt: number;
  center: boolean;
  /** Vertical space this item consumes (line height or rule height). */
  heightPt: number;
  gapAfterPt: number;
  /** Which resume field produced this line (preview editing; export ignores). */
  source?: string;
}

export interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

/** Embed measurement fonts once; callers reuse for measure + render. */
export async function loadFonts(doc?: PDFDocument): Promise<Fonts> {
  const target = doc ?? (await PDFDocument.create());
  return {
    regular: await target.embedFont(StandardFonts.Helvetica),
    bold: await target.embedFont(StandardFonts.HelveticaBold),
  };
}

// pdf-lib's WinAnsi encoding rejects characters outside Latin-1.
export function sanitizeForPdf(text: string): string {
  return text
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-") // hyphens/dashes incl. U+2011 the LLM favors
    .replace(/[\u2000-\u200A\u202F]/g, " ")
    .replace(/•/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function wrap(text: string, font: PDFFont, sizePt: number, maxWidthPt: number): string[] {
  const words = sanitizeForPdf(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, sizePt) <= maxWidthPt) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

interface Block {
  text: string;
  bold?: boolean;
  sizePt?: number;
  indentPt?: number;
  center?: boolean;
  gapAfterPt?: number;
  /** Which resume field produced this block (used by the live preview). */
  source?: string;
}

export function contentWidthPt(style: FitStyle): number {
  return PAGE.widthPt - 2 * style.marginIn * 72;
}

export function usableHeightPt(style: FitStyle): number {
  return PAGE.heightPt - 2 * style.marginIn * 72;
}

/**
 * Lay the resume out as a flat list of lines/rules. This single function is
 * used both to MEASURE (sum of heights) and to RENDER the PDF, so the
 * measurement is exact, not an estimate.
 */
export function buildLayout(
  resume: Resume,
  style: FitStyle,
  fonts: Fonts,
  sectionOrder?: string[],
): { items: LayoutItem[]; totalHeightPt: number } {
  const order = normalizeSectionOrder(sectionOrder);
  const items: LayoutItem[] = [];
  const width = contentWidthPt(style);

  const pushText = (block: Block) => {
    if (!block.text) return;
    const sizePt = block.sizePt ?? style.bodyPt;
    const font = block.bold ? fonts.bold : fonts.regular;
    const indentPt = block.indentPt ?? 0;
    const lines = wrap(block.text, font, sizePt, width - indentPt);
    lines.forEach((line, i) => {
      items.push({
        kind: "text",
        text: line,
        bold: block.bold ?? false,
        sizePt,
        indentPt,
        center: block.center ?? false,
        heightPt: sizePt * style.lineSpacing,
        gapAfterPt: i === lines.length - 1 ? (block.gapAfterPt ?? 0) : 0,
        source: block.source,
      });
    });
  };

  const pushHeading = (title: string, source?: string) => {
    // Section gap sits above the heading: attach it to the previous item so
    // rendering and measuring treat it identically.
    if (items.length > 0) items[items.length - 1].gapAfterPt += style.sectionGapPt;
    items.push({
      kind: "text",
      text: title.toUpperCase(),
      bold: true,
      sizePt: style.headingPt,
      indentPt: 0,
      center: false,
      heightPt: style.headingPt * style.lineSpacing,
      gapAfterPt: 0,
      source,
    });
    items.push({
      kind: "rule",
      text: "",
      bold: false,
      sizePt: 0,
      indentPt: 0,
      center: false,
      heightPt: 1,
      gapAfterPt: 4,
      source,
    });
  };

  // 1. Contact — in the body, never a header/footer region.
  if (resume.contact.name) {
    pushText({ text: resume.contact.name, bold: true, sizePt: style.namePt, center: true, gapAfterPt: 2, source: "contact" });
  }
  const contactLine = [
    resume.contact.email,
    resume.contact.phone,
    resume.contact.location,
    resume.contact.linkedin,
    resume.contact.website,
  ]
    .filter(Boolean)
    .join(" | ");
  if (contactLine) {
    pushText({ text: contactLine, sizePt: Math.max(style.bodyPt - 1.5, 9), center: true, gapAfterPt: 2, source: "contact" });
  }

  // Body sections, in the (user-reorderable) ATS-safe section order.
  const sections: Record<SectionKey, () => void> = {
    summary: () => {
      if (!resume.summary) return;
      pushHeading("Professional Summary", "heading.summary");
      pushText({ text: resume.summary, gapAfterPt: style.paraGapPt, source: "summary" });
    },
    experience: () => {
      if (!resume.experience.length) return;
      pushHeading("Work Experience", "heading.experience");
      resume.experience.forEach((exp, ei) => {
        const dates = [exp.startDate, exp.endDate].filter(Boolean).join(" - ");
        const header = [
          [exp.title, exp.company].filter(Boolean).join(", "),
          exp.location,
          dates,
        ]
          .filter(Boolean)
          .join(" | ");
        pushText({ text: header, bold: true, gapAfterPt: 1, source: `experience.${ei}.header` });
        exp.bullets.forEach((b, bi) => {
          pushText({ text: `- ${b}`, indentPt: 10, gapAfterPt: 1, source: `experience.${ei}.bullets.${bi}` });
        });
        items[items.length - 1].gapAfterPt = style.paraGapPt;
      });
    },
    projects: () => {
      if (!resume.projects.length) return;
      pushHeading("Projects", "heading.projects");
      resume.projects.forEach((proj, pi) => {
        const header = [proj.name, proj.technologies.join(", ")].filter(Boolean).join(" | ");
        pushText({ text: header, bold: true, gapAfterPt: 1, source: `projects.${pi}.header` });
        if (proj.description)
          pushText({ text: proj.description, indentPt: 10, gapAfterPt: 1, source: `projects.${pi}.description` });
        proj.bullets.forEach((b, bi) => {
          pushText({ text: `- ${b}`, indentPt: 10, gapAfterPt: 1, source: `projects.${pi}.bullets.${bi}` });
        });
        items[items.length - 1].gapAfterPt = style.paraGapPt;
      });
    },
    education: () => {
      if (!resume.education.length) return;
      pushHeading("Education", "heading.education");
      resume.education.forEach((ed, ei) => {
        const dates = [ed.startDate, ed.endDate].filter(Boolean).join(" - ");
        const line = [
          [[ed.degree, ed.field].filter(Boolean).join(", "), ed.institution]
            .filter(Boolean)
            .join(" | "),
          dates,
        ]
          .filter(Boolean)
          .join(" | ");
        pushText({ text: line, bold: true, gapAfterPt: 1, source: `education.${ei}.header` });
        ed.details.forEach((d, di) =>
          pushText({ text: `- ${d}`, indentPt: 10, gapAfterPt: 1, source: `education.${ei}.details.${di}` }),
        );
        items[items.length - 1].gapAfterPt = style.paraGapPt;
      });
    },
    certifications: () => {
      if (!resume.certifications.length) return;
      pushHeading("Certifications", "heading.certifications");
      resume.certifications.forEach((cert, ci) => {
        pushText({
          text: `- ${[cert.name, cert.issuer, cert.date].filter(Boolean).join(" | ")}`,
          indentPt: 10,
          gapAfterPt: 1,
          source: `certifications.${ci}`,
        });
      });
      items[items.length - 1].gapAfterPt = style.paraGapPt;
    },
    achievements: () => {
      if (!resume.achievements.length) return;
      pushHeading("Achievements", "heading.achievements");
      resume.achievements.forEach((a, ai) => {
        pushText({ text: `- ${a}`, indentPt: 10, gapAfterPt: 1, source: `achievements.${ai}` });
      });
      items[items.length - 1].gapAfterPt = style.paraGapPt;
    },
    skills: () => {
      if (!resume.skills.length) return;
      pushHeading("Skills", "heading.skills");
      pushText({ text: resume.skills.join(", "), gapAfterPt: 0, source: "skills" });
    },
  };
  for (const key of order) sections[key]();

  const totalHeightPt = items.reduce((acc, it) => acc + it.heightPt + it.gapAfterPt, 0);
  return { items, totalHeightPt };
}

export function measureHeightPt(
  resume: Resume,
  style: FitStyle,
  fonts: Fonts,
  sectionOrder?: string[],
): number {
  return buildLayout(resume, style, fonts, sectionOrder).totalHeightPt;
}

/* ------------------------------------------------------------------ */
/* Fit cascade                                                          */
/* ------------------------------------------------------------------ */

export interface FitResult {
  resume: Resume;
  style: FitStyle;
  fitsOnePage: boolean;
  adjustmentsApplied: string[];
  itemsTrimmed: string[];
  totalHeightPt: number;
  usableHeightPt: number;
}

interface RankedBullet {
  kind: "experience" | "project";
  groupIndex: number;
  bulletIndex: number;
  text: string;
  relevance: number;
  condensed: string;
}

function metaMap(bulletMeta: BulletMeta[]): Map<string, BulletMeta> {
  const map = new Map<string, BulletMeta>();
  for (const m of bulletMeta) {
    map.set(m.text.trim(), m);
    // A bullet swapped for its condensed version keeps its ranking.
    if (m.condensedVersion.trim()) map.set(m.condensedVersion.trim(), m);
  }
  return map;
}

function rankBullets(resume: Resume, meta: Map<string, BulletMeta>): RankedBullet[] {
  const ranked: RankedBullet[] = [];
  resume.experience.forEach((exp, gi) => {
    exp.bullets.forEach((text, bi) => {
      const m = meta.get(text.trim());
      ranked.push({
        kind: "experience",
        groupIndex: gi,
        bulletIndex: bi,
        text,
        relevance: m?.relevanceScore ?? DEFAULT_RELEVANCE,
        condensed: m?.condensedVersion?.trim() ?? "",
      });
    });
  });
  resume.projects.forEach((proj, gi) => {
    proj.bullets.forEach((text, bi) => {
      const m = meta.get(text.trim());
      ranked.push({
        kind: "project",
        groupIndex: gi,
        bulletIndex: bi,
        text,
        relevance: m?.relevanceScore ?? DEFAULT_RELEVANCE,
        condensed: m?.condensedVersion?.trim() ?? "",
      });
    });
  });
  return ranked;
}

function roleRelevance(resume: Resume, meta: Map<string, BulletMeta>, gi: number): number {
  const bullets = resume.experience[gi]?.bullets ?? [];
  if (bullets.length === 0) return DEFAULT_RELEVANCE;
  const scores = bullets.map((b) => meta.get(b.trim())?.relevanceScore ?? DEFAULT_RELEVANCE);
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

/** Remove ATS filler that never earns its space. */
function stripFiller(resume: Resume): { removed: string[] } {
  const removed: string[] = [];
  const isFiller = (text: string) => /references\s+available\s+(up)?on\s+request/i.test(text);
  for (const exp of resume.experience) {
    exp.bullets = exp.bullets.filter((b) => {
      if (isFiller(b)) {
        removed.push(`Removed filler line: "${b}"`);
        return false;
      }
      return true;
    });
  }
  if (isFiller(resume.summary)) {
    resume.summary = resume.summary.replace(/references\s+available\s+(up)?on\s+request\.?/gi, "").trim();
    removed.push("Removed 'references available on request' from summary");
  }
  return { removed };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function truncate(text: string, max = 60): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/**
 * Apply the fit cascade until the resume fits one page, re-measuring after
 * every atomic adjustment. Stops at the readability floors and reports
 * fitsOnePage=false (with proposed further cuts) rather than crossing them.
 */
export async function fitToOnePage(
  inputResume: Resume,
  bulletMeta: BulletMeta[] = [],
  sectionOrder?: string[],
): Promise<FitResult> {
  const fonts = await loadFonts();
  const resume = clone(inputResume);
  const meta = metaMap(bulletMeta);
  let style: FitStyle = { ...BASELINE_STYLE };
  const adjustmentsApplied: string[] = [];
  const itemsTrimmed: string[] = [];

  const fits = () =>
    measureHeightPt(resume, style, fonts, sectionOrder) <= usableHeightPt(style);

  // Short resume: leave it completely untouched at baseline formatting.
  if (fits()) {
    return {
      resume,
      style,
      fitsOnePage: true,
      adjustmentsApplied,
      itemsTrimmed,
      totalHeightPt: measureHeightPt(resume, style, fonts, sectionOrder),
      usableHeightPt: usableHeightPt(style),
    };
  }

  // Pre-pass: drop pure ATS filler before any formatting changes.
  const { removed } = stripFiller(resume);
  itemsTrimmed.push(...removed);

  const done = (): FitResult => ({
    resume,
    style,
    fitsOnePage: fits(),
    adjustmentsApplied,
    itemsTrimmed,
    totalHeightPt: measureHeightPt(resume, style, fonts, sectionOrder),
    usableHeightPt: usableHeightPt(style),
  });

  if (fits()) return done();

  // 1. Line spacing 1.15 → 1.0
  style = { ...style, lineSpacing: 1.0 };
  adjustmentsApplied.push("Reduced line spacing to single (1.0)");
  if (fits()) return done();

  // 2. Compact section spacing / padding
  style = { ...style, sectionGapPt: 5, paraGapPt: 2.5 };
  adjustmentsApplied.push("Compacted section spacing");
  if (fits()) return done();

  // 3. Margins 1in → 0.75in → 0.5in (floor)
  for (const marginIn of [0.75, 0.5]) {
    style = { ...style, marginIn };
    adjustmentsApplied.push(`Reduced margins to ${marginIn}in`);
    if (fits()) return done();
  }

  // 4. Body font 11 → 10.5 → 10 (floor)
  for (const bodyPt of [10.5, 10]) {
    style = { ...style, bodyPt };
    adjustmentsApplied.push(`Reduced body font to ${bodyPt}pt`);
    if (fits()) return done();
  }

  // 5. Swap verbose bullets for condensedVersion, lowest relevance first.
  //    JD-critical bullets (relevance ≥ 0.8) always keep their full version.
  {
    const candidates = rankBullets(resume, meta)
      .filter(
        (b) =>
          b.relevance < CRITICAL_RELEVANCE &&
          b.condensed &&
          b.condensed.length < b.text.length,
      )
      .sort((a, b) => a.relevance - b.relevance);
    let condensedCount = 0;
    for (const c of candidates) {
      const list =
        c.kind === "experience"
          ? resume.experience[c.groupIndex].bullets
          : resume.projects[c.groupIndex].bullets;
      list[c.bulletIndex] = c.condensed;
      condensedCount++;
      if (fits()) break;
    }
    if (condensedCount > 0) {
      adjustmentsApplied.push(
        `Condensed ${condensedCount} lower-relevance bullet${condensedCount === 1 ? "" : "s"}`,
      );
      if (fits()) return done();
    }
  }

  // 6. Drop supplementary bullets from the oldest / lowest-relevance roles.
  //    Never the most recent role (index 0), never JD-critical bullets,
  //    and every kept role keeps at least MIN_BULLETS_PER_ROLE bullets.
  {
    let droppedCount = 0;
    let candidates = rankBullets(resume, meta)
      .filter(
        (b) =>
          b.relevance < CRITICAL_RELEVANCE &&
          !(b.kind === "experience" && b.groupIndex === 0),
      )
      // oldest roles first (higher group index), then lowest relevance
      .sort((a, b) => b.groupIndex - a.groupIndex || a.relevance - b.relevance);

    while (candidates.length > 0 && !fits()) {
      const next = candidates.find((c) => {
        const list =
          c.kind === "experience"
            ? resume.experience[c.groupIndex]?.bullets
            : resume.projects[c.groupIndex]?.bullets;
        return (list?.length ?? 0) > MIN_BULLETS_PER_ROLE;
      });
      if (!next) break;
      const group =
        next.kind === "experience"
          ? resume.experience[next.groupIndex]
          : resume.projects[next.groupIndex];
      const idx = group.bullets.indexOf(next.text);
      if (idx !== -1) {
        group.bullets.splice(idx, 1);
        droppedCount++;
        const label =
          next.kind === "experience"
            ? (resume.experience[next.groupIndex].company ?? "older role")
            : (resume.projects[next.groupIndex].name ?? "project");
        itemsTrimmed.push(`Dropped bullet from ${label}: "${truncate(next.text)}"`);
      }
      candidates = candidates.filter((c) => c !== next);
    }
    if (droppedCount > 0) {
      adjustmentsApplied.push(
        `Dropped ${droppedCount} supplementary bullet${droppedCount === 1 ? "" : "s"} from older roles`,
      );
      if (fits()) return done();
    }
  }

  // 7. Last resort: trim the skills list, then drop whole lowest-relevance
  //    old roles / projects (never the most recent role).
  {
    if (resume.skills.length > MAX_SKILLS_WHEN_TRIMMING) {
      const cut = resume.skills.splice(MAX_SKILLS_WHEN_TRIMMING);
      adjustmentsApplied.push(`Trimmed skills list to ${MAX_SKILLS_WHEN_TRIMMING}`);
      itemsTrimmed.push(`Removed skills: ${cut.join(", ")}`);
      if (fits()) return done();
    }

    // Projects first (supplementary), least relevant first.
    const projectOrder = resume.projects
      .map((_, gi) => gi)
      .sort((a, b) => {
        const rel = (gi: number) => {
          const bullets = resume.projects[gi].bullets;
          if (!bullets.length) return DEFAULT_RELEVANCE;
          return (
            bullets
              .map((t) => meta.get(t.trim())?.relevanceScore ?? DEFAULT_RELEVANCE)
              .reduce((x, y) => x + y, 0) / bullets.length
          );
        };
        return rel(a) - rel(b);
      });
    for (const gi of projectOrder) {
      const proj = resume.projects[gi];
      if (!proj) continue;
      itemsTrimmed.push(`Dropped project: ${proj.name || "(untitled)"}`);
      resume.projects.splice(resume.projects.indexOf(proj), 1);
      adjustmentsApplied.push("Dropped lowest-relevance project(s)");
      if (fits()) return done();
    }

    // Oldest, lowest-relevance roles — never index 0 (most recent).
    while (resume.experience.length > 1 && !fits()) {
      let dropIndex = -1;
      let lowest = Infinity;
      for (let gi = resume.experience.length - 1; gi >= 1; gi--) {
        const rel = roleRelevance(resume, meta, gi);
        if (rel < lowest && rel < CRITICAL_RELEVANCE) {
          lowest = rel;
          dropIndex = gi;
        }
      }
      if (dropIndex === -1) break; // all remaining roles are JD-critical
      const role = resume.experience[dropIndex];
      itemsTrimmed.push(
        `Dropped role: ${[role.title, role.company].filter(Boolean).join(" at ")}`,
      );
      resume.experience.splice(dropIndex, 1);
      adjustmentsApplied.push("Dropped lowest-relevance older role(s)");
    }
    if (fits()) return done();
  }

  // Still overflowing at the floors: warn instead of shrinking further.
  // Propose the cuts the cascade refused to make (JD-critical / recent-role
  // content) so the user can decide.
  const remaining = rankBullets(resume, meta).sort((a, b) => a.relevance - b.relevance);
  for (const r of remaining.slice(0, 5)) {
    const label =
      r.kind === "experience"
        ? resume.experience[r.groupIndex]?.company || "role"
        : resume.projects[r.groupIndex]?.name || "project";
    itemsTrimmed.push(`(proposed cut) ${label}: "${truncate(r.text)}"`);
  }
  return done();
}
