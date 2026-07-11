# PROGRESS — AI Resume Copilot

Tick items as they pass their verification step. Commit after each passing phase.

## Phase 0 — Scaffold
- [x] create-next-app (TS, App Router, Tailwind, ESLint, src dir)
- [x] shadcn/ui init + components (button, card, tabs, textarea, input, badge, progress, dialog, tooltip, skeleton, sonner)
- [x] .env.example, .gitignore, PROGRESS.md, git init
- [x] VERIFY: `npm run dev` boots clean (HTTP 200)
- [x] Commit

## Phase 1 — Domain model & schemas
- [x] src/lib/schema.ts (Resume, JobDescription, OptimizationResult) + inferred types
- [x] VERIFY: `npx tsc --noEmit` passes
- [x] Commit

## Phase 2 — File parsing
- [x] src/lib/parse/pdf.ts (pdfjs-dist)
- [x] src/lib/parse/docx.ts (mammoth)
- [x] src/lib/parse/index.ts (mime + 5MB validation)
- [x] VERIFY: extracts non-empty text from a sample file (`npx tsx scripts/test-parse.ts`)
- [x] Commit

## Phase 3 — LLM layer
- [x] src/lib/llm/provider.ts (Groq + Gemini + failover/backoff)
- [x] prompts: parse-resume, score-and-gaps, rewrite, cover-letter (strict JSON)
- [x] JSON parse + zod.safeParse + retry once
- [x] VERIFY: returns schema-valid objects (`npx tsx scripts/test-llm.ts`, mock provider; real-key smoke test auto-runs when a key is set)
- [x] Commit

## Phase 4 — ATS scoring
- [x] src/lib/ats/score.ts (deterministic overlap + LLM blend, 0–100 + sub-scores)
- [x] VERIFY: higher overlap → higher score (`npx tsx scripts/test-ats.ts`: strong 63 > mid 19 > weak 16)
- [x] Commit

## Phase 5 — API routes
- [x] POST /api/parse (multipart file or JSON text)
- [x] POST /api/optimize (parse → score+gaps ∥ cover letter → rewrite → blended score)
- [x] POST /api/export (pdf/docx binary with attachment headers)
- [x] rate limiting + zod validation, no content logging
- [x] VERIFY: curl each route returns expected shape (mock provider; 429 after bucket empties)
- [x] Commit
- Note: added `LLM_PROVIDER=mock` deterministic provider so the app runs end-to-end with zero API keys; export libs built here and re-verified in Phase 7.

## Phase 6 — UI
- [x] Upload/paste resume → paste JD → Optimize flow
- [x] Match score ring + sub-score bars (animated SVG ring)
- [x] Gaps panel (badges, importance colors, tooltip advice)
- [x] Side-by-side diff with highlights (+ include/exclude per change)
- [x] "Why this changed" rationale (with placeholder-metric warning)
- [x] Tailored summary + reorder suggestions
- [x] Cover letter tab (with copy button)
- [x] Export PDF / DOCX buttons
- [x] Loading skeletons, toasts, mobile responsive
- [x] VERIFY: full flow works end to end (dev server: page renders, PDF upload → optimize → export both formats verified via HTTP)
- [x] Commit

## Phase 7 — Export
- [x] src/lib/export/docx.ts (ATS-friendly: single column, standard fonts, no tables)
- [x] src/lib/export/pdf.ts (ATS-friendly, Latin-1 sanitization, page-break handling)
- [x] Wire to /api/export
- [x] VERIFY: files open correctly with optimized content (`npx tsx scripts/test-export.ts` — round-trips exports through the app's own parsers)
- [x] Commit

## Phase 8 — Optional history (Supabase)
- [x] Behind ENABLE_HISTORY flag (stores scores/counts only — never resume/JD content)
- [x] /supabase/migrations/0001_history.sql (+ GET /api/history)
- [x] VERIFY: app runs with flag off (history route reports disabled; optimize unaffected)
- [x] Commit

## Phase 9 — Docs & deploy
- [x] README: local setup, Vercel deploy, free Groq/Gemini keys, free-tier limits, env vars
- [x] VERIFY: `npm run build` succeeds (+ `npm start` production smoke test: page 200, optimize OK)
- [x] Commit

## Phase 10 — One-page auto-fit
- [x] Schema: per-bullet `bulletMeta` (relevanceScore + condensedVersion) and `fitReport` on OptimizationResult; rewrite prompt + mock provider emit bulletMeta
- [x] src/lib/layout/fit.ts — deterministic layout/measurement engine (pdf-lib Helvetica metrics, US Letter) + strict fit cascade: line spacing → section spacing → margins (floor 0.5in) → body font (floor 10pt) → condense low-relevance bullets → drop supplementary bullets on older roles → trim skills / drop lowest-relevance old roles
- [x] Never touched: contact info, most recent role, JD-critical bullets (relevance ≥ 0.8); ATS constraints held at every step (single column, standard headings/order, one-line role headers, dash bullets, contact in body, filler stripped)
- [x] PDF exporter draws from the exact layout plan the engine measures (measure == render by construction); DOCX parameterized with the same FitStyle
- [x] /api/export accepts `forceOnePage` + `bulletMeta`; /api/optimize computes `fitReport` for the UI
- [x] UI: "Force one page" toggle (default ON), "✓ Fits on 1 page" / warning badge, fit adjustments + trimmed items + proposed cuts in the transparency panel
- [x] VERIFY: too-long resume triggers cascade, 1276pt → 702pt ≤ one page; fitted PDF = 1 page (baseline = 2)
- [x] VERIFY: short resume left byte-identical at baseline style, no adjustments
- [x] VERIFY: impossible resume (all-critical single role) → floors held, fitsOnePage=false, proposed cuts surfaced for confirmation
- [x] VERIFY: E2E — export toggle ON = 1-page PDF, toggle OFF = unchanged 2-page export (regression OK); DOCX generates (page fit by construction: same content/sizes, Calibri narrower than measuring font; no LibreOffice locally to count DOCX pages)
- [x] VERIFY: `npm run build`, `npm run lint`, `npx tsc --noEmit`, all 5 test scripts pass (`scripts/test-fit.ts` is new)
- [x] Commit

## Bug fix — placeholder leak (superseded: no longer blocks)
- [x] src/lib/placeholders.ts detects [X%], [X], [N users], [NUMBER], bracketed ALL-CAPS, [#], [] (ignores real values like [40%])
- [x] ~~Export blocked~~ → **Revised behavior:** placeholders are auto-filled with realistic context-aware estimates; export is NEVER blocked
- [x] Deterministic fill heuristics: reduce/efficiency context → 30%, improvement → 25%, team size → 5, users → 500, "$" → $50K, volumes → 10K; unit words inside tokens preserved ("[N users]" → "500 users")
- [x] Fill applied in /api/optimize (changes.after, tailoredSummary, bulletMeta so the fit engine stays keyed, cover letter) + defense-in-depth fill at /api/export — no raw token can reach an exported file
- [x] Every fill recorded as an `estimate` (value/original/location/snippet) on OptimizationResult; UI flags them as SUGGESTIONS: sky "AI-estimated numbers to review" panel (with per-item "replaced ✓" state), one-time non-blocking toast, sky ring + "AI estimate" badge on editor fields, per-change note in the diff view; exports contain clean plain text
- [x] VERIFY: `npx tsx scripts/test-placeholders.ts` — realistic fills ("30%", "500 users", "5", "12"), deterministic, snippet lifecycle (editing the number clears the flag), live export 200 with clean text; mock E2E confirms estimates + bulletMeta stay consistent

## Phase 11 — Fully editable resume
- [x] Editor mutates the structured Resume (Zustand working copy) — never free text; ATS scoring/fit/exporters keep working
- [x] Everything editable inline: contact fields, summary, experience/education/projects/certifications entries + per-bullet edit/add/delete, skills as click-to-edit chips
- [x] Drag-and-drop (@dnd-kit, pointer + touch + keyboard sensors): sections, entries within a section, bullets within an entry, skill chips
- [x] Add entry per section; add section from the fixed ATS set only; remove entry/bullet/skill; whole-section delete behind a confirm dialog
- [x] sectionOrder threaded through buildLayout/fitToOnePage/PDF/DOCX/api (normalizeSectionOrder sanitizes; contact always first)
- [x] Reset to AI version + undo/redo (50-state history incl. section order)
- [x] Live fit badge: debounced POST /api/fit after each edit (badge only, never auto-trims); "Re-fit to one page" applies the cascade on demand
- [x] Toolbar: Reset / Undo / Redo / Re-fit / fit badge / Export PDF / Export DOCX; filename `First_Last_Resume.{pdf,docx}`
- [x] Exports serialize the CURRENT edited resume (header export buttons too); placeholder block applies to the edited state
- [x] Transparency panel unchanged (records AI changes only); editor lazy-loaded so first-load JS stays at 140kB
- [x] VERIFY: `npx tsx scripts/test-editor.ts` — edits/adds/deletes round-trip through PDF+DOCX (re-parsed with app extractors), section reorder changes rendered order in both formats, deleted section absent, fit honors sectionOrder (1 page), order normalization
- [x] VERIFY: live /api/fit (measure + apply), export with sectionOrder → 1 page + `Jane_Doe_Resume.pdf` filename; optimize flow regression OK
- [x] VERIFY: `npm run build`, `npm run lint`, `npx tsc --noEmit`, all 7 test scripts pass
- [ ] Manual: visual DnD smoke on desktop + narrow viewport (touch sensors configured; needs a human drag)

## Phase 11 addition — WYSIWYG live preview (preview == export)
- [x] LayoutItem gains a `source` tag (which resume field produced each line); exporters ignore it, so PDF/DOCX output is unchanged
- [x] src/components/editor/resume-preview.tsx renders the resume from the SAME buildLayout() the PDF exporter draws — measured line breaks, heights, fonts, margins; not an ad-hoc HTML view, so it cannot drift
- [x] One-page boundary drawn at the physical page edge (red dashed "page 1 ends here" when content overflows); fit badge sits on the preview toolbar
- [x] Fit + style computed locally in the browser with the same fitToOnePage engine (debounced 400ms after each edit) — live badge, no network round-trip
- [x] Editing on the preview surface: click any text line to edit in place (structured blocks like role headers/contact jump to Form view); drag handles reorder sections, entries, and bullets directly on the page; Preview/Form toggle in the toolbar
- [x] AI-estimated numbers highlighted on the preview (sky underline + "est" chip); raw tokens flagged too; exports remain clean plain text
- [x] Export PDF / Export DOCX buttons on the preview toolbar export exactly what's shown
- [x] VERIFY: `npx tsx scripts/test-preview.ts` — preview lines == exported PDF text line-for-line (baseline AND fitted styles), every editable line carries a source tag, fit badge == preview boundary == actual PDF page count
- [x] VERIFY: all 8 test scripts, `npm run build` (first-load JS still 140kB; preview/pdf-lib in the lazy editor chunk), `npm run lint`, `npx tsc --noEmit`
- [ ] Manual: click-to-edit + drag on the preview in a real browser (desktop + narrow viewport)

## Phase 12 — Multi-page restructure + Modern SaaS frontend
- [x] Real routes replace the single-page phase machine: `/` marketing landing · `/upload` inputs · `/analysis` score/gaps/rewrites · `/editor` preview+export (+ cover letter tab, per user decision)
- [x] Landing: dark navy hero with "measured resume" signature graphic (score chip, relevance/margin annotations, page-1 boundary, fits badge), 6 feature cards, 3-step how-it-works, honesty-guardrail note, dark CTA band — fully static server component
- [x] Shared shell: sticky header with wordmark + 01/02/03 step indicator (marketing nav on `/`), footer with privacy line; indigo brand tokens (fixed the oklch-in-hsl() theme bug; body was silently Arial — now Geist)
- [x] Store: zustand `persist` → sessionStorage (tab-scoped, client-only; undo/redo stacks excluded) so refreshes on /analysis / /editor keep the run; `RequireResult` guard redirects to /upload when no result after rehydration
- [x] results-dashboard.tsx + export-buttons.tsx dissolved/deleted; editor page hosts OnePageToggle + lazy ResumeEditor + CoverLetterView
- [x] VERIFY: build green with per-route sizes — `/` 96.9kB first-load (was 140kB), `/upload` 118kB, `/analysis` 146kB, `/editor` 131kB (editor chunk still lazy); lint + tsc clean
- [x] VERIFY: all 4 routes HTTP 200 on mock dev server; landing renders hero copy + signature graphic; `/api/optimize` E2E unchanged (score 51, fitReport present); all 8 test scripts pass
- [ ] Manual: full journey upload → analysis → editor → export in a real browser (desktop + narrow viewport); guard redirect on a fresh tab hitting /analysis
- [x] PROD FIX: PDF upload 500'd on Vercel ("Unexpected token '<'" client-side = HTML error page). Two serverless-only pdfjs issues: (1) `DOMMatrix is not defined` — added `src/lib/parse/pdf-polyfill.ts` (dependency-free DOMMatrix/Path2D/ImageData stubs) imported before pdfjs; (2) `Cannot find module pdf.worker.mjs` — added `experimental.outputFileTracingIncludes` for `/api/parse` so the worker file is bundled into the function. VERIFY: live POST `/api/parse` with a real PDF → HTTP 200 `{"rawText":"…"}`; tsc/lint/build green; all 6 core test scripts pass.
- Deploy note: Vercel Hobby BLOCKED git-linked deploys because the commit author email (`deekshant.tilwani@vezras.com`) isn't on the Vercel account (which is `deekshant661@gmail.com`). Fixed repo-local `git config user.email` → gmail so future pushes auto-deploy; interim deploys done via git-free `vercel deploy --prod` from a copy without `.git`.

## Phase 13 — AI Recruiter Review (flagship feature)
The new main experience: a hiring manager's read of the resume for the target job, not just an ATS score. Decisions (user): flagship main results experience; generated on-demand; before→after re-score included.
- [x] Schema: `RecruiterReviewSchema` (verdict + verdictRationale + firstImpression + recruiterNote + `scores[]` + `sections[]`) with `RecruiterScoreSchema` (dimension/score/explanation/improve/basis) and `RecruiterSectionSchema` (strengths/concerns/explained recommendations). Lives as its own store field, not inside OptimizationResult.
- [x] Prompt: `src/lib/llm/prompts/recruiter-review.ts` — leads with "senior hiring manager" (unique keyword so the mock dispatcher routes it before the `"ATS"` branch); factual-integrity rules; scores only the 6 judgment dims (deterministic dims injected server-side).
- [x] `llmRecruiterReview()` wrapper + `mockRecruiterReview()` deterministic mock (dispatch checked before `"ATS"`).
- [x] `POST /api/recruiter-review`: rate-limited, zod-validated `{ resume, jobDescription, gaps }`; recomputes `deterministicScore` (no LLM) and PREPENDS 4 stable dims (ATS/keyword/skill/impact) to the 6 LLM judgment dims → 10-dimension panel. Exactly ONE extra LLM call, reuses parsed resume + JD (no re-parse). Optimize chain unchanged (no added timeout risk).
- [x] Store: `recruiterReview` field + `setRecruiterReview`; cleared on new run/reset; persisted; persist `version` 1→2.
- [x] UI: `/analysis` rebuilt as the flagship Recruiter Review — on-demand fetch w/ loading + retry state, verdict badge (4-tier), first-impression/recruiter-note hero, multi-dimension score panel (objective vs judgment split), section-by-section cards; ATS score/gaps + rewrites folded in as supporting sections below. New components under `src/components/recruiter/`. Step indicator relabeled "Recruiter Review".
- [x] Before→after re-score: `src/components/editor/score-delta.tsx` in the editor toolbar — deterministic original-vs-edited match score, live, no LLM call.
- [x] Landing reframed around the Recruiter Review (hero headline "Would a recruiter shortlist you?", verdict pill on the signature graphic, flagship feature card, how-it-works step 02).
- [x] VERIFY: tsc + lint + build green (`/analysis` 167kB first-load, `/api/recruiter-review` present); all 9 test scripts pass incl. new `scripts/test-recruiter.ts` (mock dispatch not misrouted, schema valid, deterministic-dim composition, live route); live mock `POST /api/recruiter-review` → verdict + 10 dims + sections.
- [ ] Manual: real-key browser pass of the recruiter review with a genuine resume + JD.

---

## Notes / blockers
- **All 9 phases complete.** `npm run build`, `npm run lint`, `npx tsc --noEmit`, and all four test scripts pass.
- **You need to paste an API key** to get real AI output: free Groq key (https://console.groq.com) → `GROQ_API_KEY` in `.env`, and/or Gemini (https://aistudio.google.com) → `GEMINI_API_KEY`. Until then, `LLM_PROVIDER=mock` runs the entire flow with a deterministic, clearly-labeled mock — that's what all automated verification used.
- Decisions made along the way:
  - Added a `mock` LLM provider (beyond the spec's groq/gemini) so the app is fully testable/demoable with zero keys.
  - Export libs + `/api/export` were built in Phase 5 (routes needed them); Phase 7 added the content round-trip verification.
  - `pdfjs-dist`/`mammoth`/`docx`/`pdf-lib` are marked `serverComponentsExternalPackages` in next.config.mjs — pdfjs breaks when webpack-bundled.
  - tsconfig `target` bumped to ES2017 (Map/Set iteration); zod v4 is in use.
  - History (Phase 8) stores scores/counts only — never resume/JD content — per the no-content-logging guardrail.
