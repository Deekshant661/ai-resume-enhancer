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
- [ ] Upload/paste resume → paste JD → Optimize flow
- [ ] Match score ring + sub-score bars
- [ ] Gaps panel (badges)
- [ ] Side-by-side diff with highlights
- [ ] "Why this changed" rationale
- [ ] Tailored summary + reorder suggestions
- [ ] Cover letter tab
- [ ] Export PDF / DOCX buttons
- [ ] Loading skeletons, toasts, mobile responsive
- [ ] VERIFY: full flow works end to end
- [ ] Commit

## Phase 7 — Export
- [ ] src/lib/export/docx.ts (ATS-friendly)
- [ ] src/lib/export/pdf.ts (ATS-friendly)
- [ ] Wire to /api/export
- [ ] VERIFY: files open correctly with optimized content
- [ ] Commit

## Phase 8 — Optional history (Supabase)
- [ ] Behind ENABLE_HISTORY flag
- [ ] /supabase migration SQL
- [ ] VERIFY: app runs with flag off
- [ ] Commit

## Phase 9 — Docs & deploy
- [ ] README: local setup, Vercel deploy, free Groq/Gemini keys, free-tier limits, env vars
- [ ] VERIFY: `npm run build` succeeds
- [ ] Commit

---

## Notes / blockers
(Claude: log any decisions, trade-offs, or things you need from me here.)
