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
