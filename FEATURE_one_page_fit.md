# FEATURE — One-Page Fit (Phase 10)

Add a feature that **guarantees the optimized resume fits on exactly one page**, changing formatting and trimming content intelligently if needed. Work autonomously, verify, update PROGRESS.md, commit when passing.

## Why this is not just a prompt

The LLM produces text; it cannot see how tall the rendered page is. So one-page fit must be **enforced by a deterministic layout/measurement engine**, with the LLM only *ranking content by importance* so the engine knows what to compress or cut last. Prompting alone ("keep it to one page") is unreliable and is NOT acceptable as the guarantee.

## Design: two layers

### Layer 1 — LLM importance ranking (assist)
When optimizing, the LLM must also return, for every bullet/section, a `relevanceScore` (0–1) tied to the job description, and a `condensedVersion` of each bullet (a shorter rewrite preserving meaning + keywords). This is added to the existing OptimizationResult schema. No fabrication — condensing only.

### Layer 2 — Deterministic auto-fit engine (the guarantee)
In the export/render layer (`src/lib/export/` + a new `src/lib/layout/fit.ts`):
1. Render the resume with **baseline formatting** (see spec below).
2. Measure rendered height against one page (US Letter, 11in usable height after margins).
3. If it overflows, apply the **fit cascade** in order, re-measuring after each step, stopping the moment it fits:

**Fit cascade (strict priority order):**
1. Line spacing: 1.15 → 1.0
2. Section spacing / padding: reduce to compact preset
3. Margins: 1in → 0.75in → 0.5in (floor: 0.5in)
4. Body font: 11pt → 10.5pt → 10pt (floor: 10pt)
5. Swap verbose bullets for their `condensedVersion` (highest-impact first stays full; condense lowest-`relevanceScore` bullets first)
6. Drop supplementary bullets on the OLDEST / lowest-relevance roles (never the most recent role, never JD-critical bullets)
7. Drop whole lowest-relevance old roles / least-relevant skills last

**Never touch / never drop:** contact info, the most recent role, and any bullet the optimizer marked as JD-critical (high `relevanceScore`). Section order stays ATS-standard: contact → summary → experience → education → skills.

**Hard floors (readability — do not cross even "at any cost"):** body font ≥ 10pt, margins ≥ 0.5in. If content STILL overflows after the full cascade at the floors, do not shrink further — instead surface a clear UI warning: "Couldn't fit on one page without dropping important content — review suggested cuts," and show which items the engine would remove, letting the user confirm. (A silently unreadable 8pt resume is worse than asking.)

## ATS formatting rules (from research — bake these in as constraints)
The fit engine must stay ATS-safe at every step:
- Single-column layout only. No tables, text boxes, columns, images, icons, or decorative lines.
- Standard fonts: Calibri, Arial, or Times New Roman. Body 10–11pt, headings 13–14pt.
- Contact details in the body, not in a header/footer region.
- Simple round bullets or dashes.
- Job title, company, location, dates on ONE line to save space.
- Standard section headings (Professional Summary / Work Experience / Education / Skills).
- Drop "references available on request", full street address (city+state is enough), and filler.

## UI additions
- A toggle: **"Force one page"** (default ON).
- After export/preview, show a small badge: "✓ Fits on 1 page" or the warning above.
- If the engine trimmed/condensed content to fit, list what it changed in the existing "Why this changed" transparency panel (e.g., "Condensed 3 older bullets and reduced margins to fit one page").

## Reference material
See `ONE_PAGE_REFERENCE.md` in this folder — concrete layout targets and density guidance drawn from current ATS one-page best practice. Use it to calibrate the baseline formatting and the compact presets.

## Schema changes
Extend `OptimizationResult` (and update the Zod schema + types + the rewrite prompt) to include:
- per-bullet `relevanceScore: number` and `condensedVersion: string`
- a top-level `fitReport: { fitsOnePage: boolean; adjustmentsApplied: string[]; itemsTrimmed: string[] }`

## Verify
- Unit test `fit.ts`: a deliberately-too-long resume triggers the cascade and ends with a rendered height ≤ one page (or the warning path if impossible within floors).
- A short resume is left essentially untouched (no needless shrinking).
- Exported PDF and DOCX both physically render on one page for a normal-length resume.
- Regression: existing flow still works with "Force one page" toggled OFF.
- `npm run build`, `npm run lint`, `npx tsc --noEmit` all pass.

## Commit
Update PROGRESS.md with a Phase 10 section, tick items as they pass, commit `feat: one-page auto-fit engine (Phase 10)`.
