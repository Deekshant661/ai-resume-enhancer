# FEATURE — Fully Editable Resume (Phase 11)

Add a full inline editor so the user can edit, add, remove, and reorder everything in the resume before exporting, then export the edited result to PDF or DOCX. Work autonomously, verify, update PROGRESS.md, commit when passing.

## Core principle: edit the STRUCTURED model, not free text

The app already parses resumes into a structured `Resume` object (contact, summary, experience[], education[], skills[], projects[], certifications[], with bullets). The editor MUST mutate that structured object — NOT a free-form rich-text canvas.

Why: export (PDF/DOCX), ATS scoring, and the Phase 10 one-page fit engine all consume the structured `Resume`. Editing structured data keeps all of them working. A free-form document canvas would break ATS-safety and one-page fit. So "fully editable" = every structured field is editable + sections/bullets are add/remove/reorderable.

## What must be editable

Everything, inline:
- **Contact:** name, email, phone, city/state, LinkedIn, portfolio — all text fields.
- **Summary:** free text edit.
- **Experience entries:** title, company, location, dates, and each bullet (edit text / add bullet / delete bullet).
- **Education, Projects, Certifications:** same — edit any field, add/remove entries.
- **Skills:** add / edit / remove individual skills (chip/tag UI).

## Reordering (drag and drop)
- Reorder **sections** (e.g., move Projects above Experience).
- Reorder **entries within a section** (e.g., move a role up).
- Reorder **bullets within an entry**.
- Use a lightweight DnD lib compatible with the stack — prefer `@dnd-kit/core` + `@dnd-kit/sortable` (React 18, accessible, free). Do NOT use react-beautiful-dnd (unmaintained).

## Add / remove
- Add a new blank entry to any section; add a new section from a fixed set of allowed ATS-standard section types (don't let users invent arbitrary section types that break ATS parsing — offer a defined list: Summary, Experience, Education, Skills, Projects, Certifications).
- Remove any entry, bullet, skill, or whole section (with a small confirm for whole-section deletion).

## State management
- The edited resume lives in the existing client store (Zustand). Editing mutates a working copy; keep the original AI-optimized version available so the side-by-side comparison still works and the user can reset.
- Add a **Reset to AI version** button and ideally simple **undo/redo** (a small history stack of resume states). Undo/redo is a nice-to-have; ship inline editing + DnD first, then undo/redo if time allows.

## Interaction with earlier phases (defaults — implement these)
- **User edits are final say.** They override AI suggestions. No rationale required for user edits.
- **One-page fit re-checks live.** After any edit, re-run the Phase 10 measurement and update the "✓ Fits on 1 page" / warning badge. Do NOT auto-trim on manual edits (that would fight the user) — just show the badge status. Offer a "Re-fit to one page" button the user can press if they want the engine to compress again.
- **Transparency panel** stays as the record of what the AI changed; user edits don't populate it.
- **ATS constraints** from ONE_PAGE_REFERENCE.md still hold — the editor should not offer formatting that breaks ATS (no tables, no columns, no images).

## Export (the edited version)
- Export must serialize the CURRENT edited structured `Resume` — not the pre-edit version.
- Keep both existing exporters and make sure DOCX export is clearly offered:
  - **Export as DOCX** (using the existing `docx`-package exporter from Phase 7).
  - **Export as PDF** (existing PDF exporter).
- Both buttons visible in the editor UI. Filename: `FirstName_LastName_Resume.pdf` / `.docx`.
- Exported docs stay ATS-safe (single column, standard fonts, standard headings) per the reference file.

## UI
- Editor view: the resume rendered as editable blocks. Click any text to edit in place (contentEditable or controlled inputs — controlled inputs are safer/simpler). Drag handles on sections/entries/bullets. "+ Add" affordances. Trash icons to remove.
- Toolbar: Reset to AI version, Re-fit to one page, Export PDF, Export DOCX, fit badge.
- Mobile: editing must work on touch — @dnd-kit supports touch sensors; verify drag works on a narrow viewport.
- Keep it clean and professional; loading/save states via existing toast system.

## Verify
- Edit a field → export → the exported PDF and DOCX contain the edited text (re-parse with the app's own extractors to confirm).
- Reorder a section via DnD → export reflects the new order.
- Add and delete a bullet / an entry / a skill → reflected in export.
- Add a whole section and remove one → reflected, confirm dialog fires on section delete.
- One-page badge updates after edits; "Re-fit to one page" recompresses correctly.
- Reset to AI version restores the optimized resume.
- Regression: optimize flow, one-page fit, side-by-side comparison all still work.
- `npm run build`, `npm run lint`, `npx tsc --noEmit` pass; DnD works on desktop and a narrow (mobile) viewport.

## Commit
Add a Phase 11 section to PROGRESS.md, tick items as they pass, commit `feat: fully editable resume with drag-reorder + edited-state export (Phase 11)`.
