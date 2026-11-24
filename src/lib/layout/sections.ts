// Section-order constants shared by client (store, editor) and server (fit
// engine, exporters). Kept free of pdf-lib so client bundles stay light.

/** Page sizes in points (72pt/in). A4 is 210 × 297 mm. */
export const PAPER = {
  letter: { widthPt: 612, heightPt: 792 },
  a4: { widthPt: 595.28, heightPt: 841.89 },
} as const;
export type Paper = keyof typeof PAPER;
export const PAPERS = ["letter", "a4"] as const satisfies readonly Paper[];

/** Fixed ATS-safe section set; users may reorder but not invent sections. */
export const SECTION_KEYS = [
  "summary",
  "experience",
  "projects",
  "education",
  "certifications",
  "skills",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
export const DEFAULT_SECTION_ORDER: SectionKey[] = [...SECTION_KEYS];

/** Sanitize an arbitrary order: dedupe, drop unknowns, append missing keys. */
export function normalizeSectionOrder(order?: string[]): SectionKey[] {
  const seen = new Set<SectionKey>();
  const result: SectionKey[] = [];
  for (const key of order ?? []) {
    if ((SECTION_KEYS as readonly string[]).includes(key) && !seen.has(key as SectionKey)) {
      seen.add(key as SectionKey);
      result.push(key as SectionKey);
    }
  }
  for (const key of DEFAULT_SECTION_ORDER) {
    if (!seen.has(key)) result.push(key);
  }
  return result;
}
