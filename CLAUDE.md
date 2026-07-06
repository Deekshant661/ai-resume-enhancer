# CLAUDE.md — Build Spec: AI Resume Copilot

You are building a complete, deployable **AI Resume Copilot** web app. Work autonomously, create real files, run commands to verify, and fix your own errors before moving on. **Only free tools / free tiers — zero cost, no credit card for core features.**

## How to work (Claude Code operating instructions)

- Build in phases. After each phase, run the verification command listed and fix any errors before continuing.
- Create actual files with real, runnable code — no placeholders, no `// TODO: implement`.
- After scaffolding, run `npm run build` and `npm run lint` and resolve all errors yourself.
- Keep a running `PROGRESS.md` checklist; tick items as you finish them.
- Commit after each passing phase with a clear message (`git add -A && git commit -m "..."`).
- Never print or log resume/API-key contents. Keep all keys server-side.
- If a dependency install fails, diagnose and retry before asking me.
- Ask me only when a decision is genuinely blocking (e.g., I need to paste an API key). Otherwise proceed.

## Product

An intelligent resume optimizer that acts as an **AI Resume Copilot**:

1. Upload resume (PDF/DOCX) or paste text.
2. Paste a job description.
3. Analyze the JD like a recruiter → assign an **ATS Match Score** (e.g., "87% Match") with sub-scores.
4. Detect missing skills, certifications, keywords (skill-gap analysis).
5. Rewrite **only the sections that need improvement**, not the whole resume.
6. Quantify weak bullets by suggesting measurable impact.
7. Generate a tailored professional summary per application.
8. Recommend which projects/experiences to move higher.
9. Generate a customized cover letter.
10. Explain **why each change was made** (transparency panel).
11. Side-by-side original vs. optimized view.
12. Export final resume as **PDF or DOCX**.
13. Preserve factual accuracy — never fabricate employers, dates, titles, or experience.

## Tech stack (all free)

- Next.js 14 (App Router) + TypeScript + Tailwind + shadcn/ui.
- Backend via Next.js Route Handlers / Server Actions (single deployable app).
- LLM: **provider abstraction** — default **Groq** (free, fast Llama), fallback **Google Gemini** (free tier). Keys in env vars, server-side only. `lib/llm/provider.ts` exposes one `complete()` interface so providers swap via `LLM_PROVIDER` env.
- Parsing: `pdfjs-dist` (PDF), `mammoth` (DOCX).
- Export: `docx` (DOCX), `pdf-lib` or `@react-pdf/renderer` (PDF).
- Validation: `zod`. Client state: `zustand`.
- Optional persistence: Supabase (free) — behind a feature flag `ENABLE_HISTORY`, app must work fully without it.
- Hosting: **Vercel Hobby** (free, no card).

## Build phases

### Phase 0 — Scaffold
- `npx create-next-app@latest` (TS, App Router, Tailwind, ESLint, src dir).
- Init shadcn/ui, add: button, card, tabs, textarea, input, badge, progress, dialog, tooltip, skeleton, sonner.
- Create `.env.example`, `.gitignore`, `PROGRESS.md`, `git init`.
- **Verify:** `npm run dev` boots clean.

### Phase 1 — Domain model & schemas (`src/lib/schema.ts`)
- Zod schemas: `Resume` (contact, summary, experience[], education[], skills[], projects[], certifications[]), `JobDescription`, `OptimizationResult` (`overallScore`, `subScores {keywordMatch, skillsCoverage, formatting, quantification}`, `gaps[]`, `changes[] {section, before, after, rationale}`, `reorderSuggestions[]`, `tailoredSummary`, `coverLetter`).
- Export inferred TS types.
- **Verify:** `npx tsc --noEmit` passes.

### Phase 2 — File parsing (`src/lib/parse/`)
- `pdf.ts`, `docx.ts`, `index.ts` → raw text extractor. Validate mime + size (max 5MB).
- **Verify:** unit test with a sample file in `/tmp` extracts non-empty text.

### Phase 3 — LLM layer (`src/lib/llm/`)
- `provider.ts` (interface + Groq/Gemini implementations + failover with retry/backoff).
- `prompts/` with four templated system prompts, each forcing **strict JSON output** matching the Zod schemas:
  1. `parse-resume` (raw text → structured `Resume`).
  2. `score-and-gaps` (resume + JD → score + sub-scores + gaps).
  3. `rewrite` (section-level rewrites + rationale; only weak sections; preserve facts).
  4. `cover-letter`.
- Parse LLM output, strip code fences, `zod.safeParse`, retry once on invalid JSON.
- **Verify:** a script call returns schema-valid objects (mock or real key).

### Phase 4 — ATS scoring (`src/lib/ats/score.ts`)
- Hybrid: deterministic keyword/coverage overlap (tokenize JD vs resume, TF-IDF-ish) blended with the LLM semantic score. Output 0–100 + sub-scores. Deterministic part must run with no API call.
- **Verify:** unit test — higher overlap yields higher score.

### Phase 5 — API routes (`src/app/api/`)
- `POST /api/parse`, `POST /api/optimize`, `POST /api/export`. Rate-limit (in-memory token bucket keyed by IP). Zod-validate all inputs. Never log content.
- **Verify:** `curl` each route returns expected shape.

### Phase 6 — UI
- Single-page flow: upload/paste resume → paste JD → "Optimize" → results dashboard.
- Results: animated **Match Score** ring + sub-score bars; **Gaps** panel (missing skills/certs/keywords as badges); **Side-by-side diff** (original vs optimized, changed sections highlighted); **"Why this changed"** rationale under each change; tailored summary card; reorder suggestions; cover letter tab; **Export PDF / Export DOCX** buttons.
- Loading skeletons, toast errors, mobile responsive, clean professional design.
- **Verify:** full flow works end to end in `npm run dev` with a real resume + JD.

### Phase 7 — Export (`src/lib/export/`)
- `docx.ts` and `pdf.ts` produce clean, ATS-friendly documents (simple fonts, no tables/columns that break ATS). Wire to `/api/export`.
- **Verify:** downloaded files open correctly and contain optimized content.

### Phase 8 — Optional history (Supabase)
- Behind `ENABLE_HISTORY`. Migration SQL in `/supabase/`. App must run with the flag off.

### Phase 9 — Docs & deploy
- `README.md`: local setup + **step-by-step free Vercel deploy** + how to get free **Groq** and **Gemini** API keys (no card) + free-tier limit notes + env var list.
- **Verify:** `npm run build` succeeds (Vercel-ready).

## Guardrails
- Factual preservation is mandatory — the rewrite prompt must forbid inventing employers, titles, dates, or metrics; when suggesting a quantified metric it must mark it as a **placeholder** for the user to confirm.
- All keys server-side; validate/sanitize every input; cap file size; graceful failover if a provider is down.
- Type-safe end to end; everything runs on free tiers.

## Env (`.env.example`)
```
LLM_PROVIDER=groq            # groq | gemini
GROQ_API_KEY=
GEMINI_API_KEY=
ENABLE_HISTORY=false
SUPABASE_URL=
SUPABASE_ANON_KEY=
```

---

**Start now with Phase 0.** Print the planned folder structure first, then scaffold, verify, and continue phase by phase. Keep `PROGRESS.md` updated and commit after each passing phase.
