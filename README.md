# AI Resume Copilot

**🔗 Live demo: https://ai-resume-enhancer-seven.vercel.app**

An intelligent resume optimizer: upload your resume (PDF/DOCX) or paste it, paste a job description, and get:

- **ATS Match Score** (0–100) with sub-scores for keyword match, skills coverage, formatting, and quantified impact — a hybrid of a deterministic keyword model and a recruiter-style LLM review
- **Per-platform ATS scores** — six simulated scores (Workday, Taleo, SuccessFactors, iCIMS, Greenhouse, Lever), each with its own keyword strategy, weights and pass cutoff, computed in your browser. Approximations from public documentation, not the vendors' real algorithms; model adapted from [ats-screener](https://github.com/sunnypatell/ats-screener) (MIT)
- **Skill-gap analysis** — missing skills, certifications, and keywords as prioritized badges with hover advice
- **Targeted rewrites** of only the weak sections, shown side-by-side with the original and a "why this changed" rationale for every edit
- **Quantification suggestions** with clearly marked `[placeholder]` metrics for you to confirm — the app never invents employers, titles, dates, or numbers
- **Tailored professional summary** and **cover letter** per application
- **Reorder suggestions** to surface your most relevant experience
- **Export** the optimized resume as an ATS-friendly **PDF or DOCX**

Everything runs on free tiers — no credit card required.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 + shadcn/ui · zod · zustand · pdfjs-dist / mammoth (parsing) · pdf-lib / docx (export) · Groq or Google Gemini (LLM, free tiers) · optional Supabase history.

## Local setup

```bash
git clone <your-repo-url>
cd resume-copilot
npm install
cp .env.example .env
# add your key(s) to .env — see below
npm run dev
```

Open http://localhost:3000.

**No API key yet?** Set `LLM_PROVIDER=mock` in `.env` to run the entire flow with a built-in deterministic mock (clearly labeled output) — useful for trying the UI before creating a key.

## Getting free API keys (no card required)

### Groq (default provider — fast, free Llama models)

1. Go to https://console.groq.com and sign up (Google/GitHub login works).
2. Open **API Keys** → **Create API Key**, copy it.
3. Put it in `.env` as `GROQ_API_KEY=gsk_...`

Free-tier notes: generous per-minute request/token limits (rate limits, not a paid quota). If you hit a 429 the app automatically retries with backoff and fails over to Gemini when configured.

### Google Gemini (fallback provider)

1. Go to https://aistudio.google.com and sign in with a Google account.
2. Click **Get API key** → **Create API key**, copy it.
3. Put it in `.env` as `GEMINI_API_KEY=AI...`

Free-tier notes: the free tier allows a limited number of requests per minute/day per model — plenty for personal use.

Set `LLM_PROVIDER=groq` (default) or `gemini` to choose the primary; the other becomes an automatic fallback if its key is present.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `LLM_PROVIDER` | no (default `groq`) | `groq`, `gemini`, or `mock` (keyless demo) |
| `GROQ_API_KEY` | one key required* | Groq API key (server-side only) |
| `GEMINI_API_KEY` | one key required* | Gemini API key (server-side only) |
| `GROQ_MODEL` | no | Override Groq model (default `openai/gpt-oss-20b`; the free tier caps every model at 8,000 tokens/min, and 120b exceeds it mid-pipeline) |
| `GEMINI_MODEL` | no | Override Gemini model (default `gemini-2.0-flash`) |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | no (set both) | Durable per-IP rate limit shared across serverless instances (free Upstash Redis). Without it the limiter is per instance. |
| `TURNSTILE_SECRET_KEY` / `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | no (set both) | Cloudflare Turnstile on the AI routes (free). The site key is baked in at build time, so redeploy after changing it. |
| `TRUST_PROXY` | no | Set `1` when the app runs behind your own reverse proxy (Docker/VPS) that sets `x-real-ip` or appends `x-forwarded-for`. On Vercel it is automatic. Without it the limiter ignores all forwarding headers (clients could rotate them) and every visitor shares one rate-limit bucket. |
| `HEALTH_TOKEN` | no | 16+ chars; unlocks config details and `?deep=1` on `/api/health` |
| `ENABLE_HISTORY` | no (default off) | `true` enables optional Supabase run history |
| `SUPABASE_URL` | only with history | Your Supabase project URL |
| `SUPABASE_ANON_KEY` | only with history | Your Supabase anon key |

\* At least one of `GROQ_API_KEY` / `GEMINI_API_KEY` (or `LLM_PROVIDER=mock`). Keys are used only in server code and are never sent to the browser or logged.

## Deploy to Vercel (free Hobby plan, step by step)

1. Push this repo to GitHub (public or private):
   ```bash
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
2. Go to https://vercel.com and sign up with your GitHub account (Hobby plan is free, no card).
3. Click **Add New… → Project** and **Import** your repo. Vercel auto-detects Next.js — keep the default build settings.
4. Under **Environment Variables**, add at minimum:
   - `LLM_PROVIDER` = `groq`
   - `GROQ_API_KEY` = your key (and/or `GEMINI_API_KEY`)
5. Click **Deploy**. First build takes a couple of minutes; you'll get a `https://<project>.vercel.app` URL.
6. Later changes: just `git push` — Vercel redeploys automatically.

Free-tier notes (Vercel Hobby): serverless function limits apply (this app sets a 60s max duration for `/api/optimize`, within Hobby limits); bandwidth/build minutes are capped but ample for personal use. All processing is stateless and in-memory, so no database is needed.

## Optional: run history (Supabase, free tier)

1. Create a free project at https://supabase.com (no card).
2. In the SQL editor, run `supabase/migrations/0001_history.sql`.
3. Set `ENABLE_HISTORY=true`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY` in your env.

History stores **scores and counts only** — resume and job-description content is never persisted. The app works fully with the flag off.

## Privacy & guardrails

- Resumes and job descriptions are processed in memory and never stored or logged.
- API keys live server-side only.
- The rewrite prompts forbid fabricating employers, titles, dates, or metrics; suggested numbers appear as `[placeholders]` you must confirm.
- PDF/DOCX files are read **in your browser** and never uploaded; only the extracted text is sent to the server for the AI step. Pasted text goes the same way.
- Uploads are validated (PDF/DOCX only, max 5MB) and all API routes are rate-limited per IP.

## Operations

- `GET /api/health` — public liveness (`ok`/`degraded`). With the `x-health-token` header matching `HEALTH_TOKEN` it also returns config problems, and `?deep=1` verifies the configured Groq model exists (503 if it was retired). No secrets or content, ever.
- Security headers are set in `next.config.mjs`; the CSP is currently **Report-Only**.
- CI (`.github/workflows/ci.yml`): lint, `tsc`, build, every `scripts/test-*.ts` against a mock-provider server, and a dependency audit.

## Scripts

```bash
npm run dev      # local dev server
npm run build    # production build (what Vercel runs)
npm run lint     # ESLint
npx tsx scripts/test-parse.ts    # PDF/DOCX extraction tests
npx tsx scripts/test-llm.ts      # LLM layer tests (mock; uses real key if set)
npx tsx scripts/test-ats.ts      # deterministic ATS scoring tests
npx tsx scripts/test-export.ts   # export round-trip tests
npx tsx scripts/test-platforms.ts # per-platform ATS scoring tests
npx tsx scripts/test-env.ts      # env validation tests
npx tsx scripts/test-secrets.ts  # no secrets in the client bundle (after `npm run build`)
```
