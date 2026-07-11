# CLAUDE.md — AI Resume Copilot

Next.js 14 (App Router, TypeScript, Tailwind + shadcn/ui) app: upload a resume (PDF/DOCX) or paste text, paste a job description, get an ATS match score with sub-scores, skill-gap analysis, transparent section rewrites, a tailored summary and cover letter, a fully editable WYSIWYG preview with guaranteed one-page fit, and clean ATS-safe PDF/DOCX exports. Everything runs on free tiers.

**Status: all build phases (0–11) are complete.** The original phase-by-phase build spec has been executed; `PROGRESS.md` is the authoritative checklist of what shipped and how each item was verified. New work should follow the same pattern: build → verify with a script → tick PROGRESS.md → commit.

## Commands

```bash
npm run dev                        # dev server (use PORT=3001+ if :3000 is the user's session)
npm run build && npm run lint      # must pass before any commit
npx tsc --noEmit                   # must pass before any commit
npx tsx scripts/test-<name>.ts     # verification scripts (see below)
```

Test scripts (all must stay green — run the full set before committing):
`test-parse` (PDF/DOCX extraction), `test-llm` (provider chain, JSON retry, failover — uses a mock provider, no key needed), `test-ats` (deterministic scoring), `test-export` (export round-trip through the app's own parsers), `test-fit` (one-page cascade, floors, never-touch rules), `test-placeholders` (estimate fills + clean exports), `test-editor` (edit/reorder/delete round-trips), `test-preview` (preview == export, line-for-line), `test-recruiter` (AI Recruiter Review: mock dispatch, schema, deterministic-dim composition, live route). Some make live HTTP checks and skip gracefully if no dev server is running — start one with `LLM_PROVIDER=mock` for deterministic, keyless runs.

## Architecture

- `src/lib/schema.ts` — Zod schemas + types for everything (`Resume`, `OptimizationResult` incl. `bulletMeta`, `fitReport`, `estimates`). All API payloads are zod-validated.
- `src/lib/parse/` — PDF (`pdfjs-dist` legacy build) and DOCX (`mammoth`) text extraction; 5MB cap; these packages (plus `docx`, `pdf-lib`) must stay in `serverComponentsExternalPackages` in `next.config.mjs` or they break when bundled.
- `src/lib/llm/` — provider abstraction. `provider.ts`: Groq (primary) → Gemini (fallback), retry honoring provider-suggested `retry-after`, 3 attempts, 30s max backoff. `mock.ts`: `LLM_PROVIDER=mock` runs the whole app keyless with deterministic output. `json.ts`: fence-stripping + `safeParse` + one schema-repair retry. `prompts/`: five strict-JSON prompts (parse, score-and-gaps, rewrite, cover-letter, recruiter-review). **Mock dispatch keys on a system-string substring** — the recruiter-review prompt leads with "senior hiring manager" and is matched *before* the `"ATS"` branch so it isn't misrouted.
- `src/lib/ats/score.ts` — deterministic keyword/coverage model (no API call) blended 55/45 with the LLM semantic score.
- `src/lib/layout/fit.ts` — **the load-bearing module.** `buildLayout()` lays the resume out with real pdf-lib font metrics; the PDF exporter draws those exact lines, the DOCX exporter mirrors the same section walk, and the WYSIWYG preview renders the same items client-side. `fitToOnePage()` applies the fit cascade (spacing → margins ≥ 0.5in → font ≥ 10pt → condense low-relevance bullets → drop supplementary content) and never touches contact info, the most recent role, or bullets with `relevanceScore ≥ 0.8`. `sections.ts` holds section-order constants (kept pdf-lib-free so client bundles stay light).
- `src/lib/placeholders.ts` — detects `[X%]`-style tokens and fills them with deterministic, context-aware realistic estimates. Fills happen in `/api/optimize` (and defensively in `/api/export`); each fill is recorded as an `estimate` the UI flags as a suggestion.
- `src/lib/apply.ts` — applies accepted changes/reorders to produce the optimized `Resume`.
- `src/app/api/` — `parse`, `optimize`, `export`, `fit`, `history`, `recruiter-review`; all rate-limited per IP (`src/lib/rate-limit.ts`) and zod-validated. `recruiter-review` is the flagship **AI Recruiter Review**: on-demand (called from `/analysis`), reuses the already-parsed `resume` + JD + gaps (no re-parse), makes exactly ONE extra LLM call, and prepends 4 deterministic score dims (ATS/keyword/skill/impact from `deterministicScore`) to the 6 LLM judgment dims. Result is cached in the store's `recruiterReview` field (not inside `OptimizationResult`). Components live in `src/components/recruiter/`.
- `src/store/app-store.ts` — Zustand store, incl. editor state (`editedResume` working copy, `aiResume` snapshot, `sectionOrder`, undo/redo stacks).
- `src/components/editor/` — Phase 11 editor: `resume-preview.tsx` (WYSIWYG surface, click-to-edit, drag-reorder, page boundary), `section-editors.tsx` (structured form view), `sortable.tsx` (@dnd-kit wrappers). Lazy-loaded via `next/dynamic` — keep pdf-lib out of the first-load bundle (must stay ~140kB).
- `supabase/` + `src/lib/history/` — optional run history behind `ENABLE_HISTORY` (scores/counts only, never content). App must work with the flag off.

## Invariants — do not break these

1. **Never fabricate facts.** Prompts forbid inventing employers, titles, dates, metrics. Missing metrics become bracketed placeholders from the LLM, which the app fills with *clearly flagged* estimates for the user to confirm. Never present a filled number as sourced fact.
2. **Export is never blocked**, and exported files never contain raw `[X%]` tokens or highlight styling — clean plain text only.
3. **Preview == export.** The preview must render from `buildLayout()` — never a parallel HTML layout. Any change to layout/export must keep `scripts/test-preview.ts` (line-for-line equality) green.
4. **`bulletMeta.text` must exactly match final bullet text** (post-fill, post-rewrite) — the fit engine keys on it.
5. **ATS safety at every step:** single column, standard headings/order (contact always first), one-line role headers, plain dash bullets, fonts ≥ 10pt, margins ≥ 0.5in. At the floors, warn and propose cuts — never shrink further.
6. **Privacy:** never log or persist resume/JD content or API keys; keys are server-side only.
7. **Free-tier discipline:** LLM calls in `/api/optimize` run sequentially (parallel calls blow Groq's 12K tokens/min limit); inputs are capped; honor provider retry-after on 429.

## Env (`.env`, see `.env.example`)

`LLM_PROVIDER` = `groq` | `gemini` | `mock` · `GROQ_API_KEY` · `GEMINI_API_KEY` · optional `GROQ_MODEL`/`GEMINI_MODEL` · `ENABLE_HISTORY` + `SUPABASE_URL`/`SUPABASE_ANON_KEY`. Shell env does not reliably override `.env` in all setups — when testing mock behavior, confirm output is actually mock (mock output is labeled).

## Working conventions

- Verify with a `scripts/test-*.ts` script (run via `tsx`), not assertions in prose; re-run the whole suite plus build/lint/tsc before committing.
- Update `PROGRESS.md` (tick items, note how they were verified) with each unit of work; commit per completed unit with a clear message.
- The user often has their own dev server on `:3000` — don't kill it; run test servers on other ports and clean them up.
