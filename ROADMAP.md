# Roadmap

What the app does today, and what we can add next, ranked. P1 = build first.

## What we have today

**Input**
- Upload a resume (PDF or DOCX, 5 MB max) or paste the text. The file is read in the browser and never uploaded.
- Links inside the PDF (LinkedIn, GitHub) are kept.
- Paste a job description.

**Analysis**
- Overall ATS match score: keyword model (55%) blended with an AI judgment score (45%), plus sub-scores.
- Per-platform ATS scores for Workday, Taleo, SuccessFactors, iCIMS, Greenhouse and Lever (ported from ats-screener, MIT).
- Skill-gap analysis: which skills the job wants that the resume lacks.
- AI Recruiter Review: 10 scored dimensions and a hire / maybe / no verdict, run on demand.

**Rewriting**
- Section-by-section rewrites shown as a diff. Accept or reject each change.
- Tailored summary and cover letter.
- Missing numbers become clearly flagged estimates for you to confirm, never presented as facts.
- Any "N+ years experience" claim the resume's own dates can't support is removed automatically.

**Editor and export**
- WYSIWYG preview that matches the export line for line. Click to edit, drag to reorder sections and bullets, undo and redo.
- Guaranteed one-page fit: tightens spacing, margins and font size down to safe floors, then condenses low-relevance bullets.
- ATS-safe PDF and DOCX export: single column, standard headings, no leftover placeholders.

**Platform**
- Groq as the main AI provider, Gemini as fallback, and a mock provider for offline runs and tests.
- Live progress while optimizing, including a countdown when waiting out a rate limit.
- Bot protection (Cloudflare Turnstile), signed run tokens, and a per-IP AI budget (Upstash Redis, in-memory fallback).
- Security headers, report-only CSP, environment validation, `/api/health`, and error and 404 pages.
- Optional run history in Supabase (scores only, never resume content), off by default.
- Swiss-style design with dark mode, accessible (axe-clean).
- 16 verification scripts and a GitHub Actions CI workflow.

## What we can add

### P0: housekeeping (do first, small)
| Item | Why |
|---|---|
| Upgrade Next.js 16.4.0 to 16.4.4 | Known security vulnerability flagged during build. |
| Push the CI workflow | Waiting on `gh auth refresh -h github.com -s workflow`. |

### P1: high value, no new servers
| Feature | Source | What it does |
|---|---|---|
| **Job requirements check** | JobSpy idea (option A) | Pull years required, seniority, salary range, remote/hybrid/on-site and location out of the pasted job, the same fields JobSpy stores per job. Compare with the resume: "asks for 5+ years, your dates show 3". Reuses the date math in `claims.ts`. |
| **Keyword highlighting** | Resume Matcher | Highlight job-description keywords inside the resume preview: matched in one colour, missing listed alongside. Deterministic, reuses the `platforms.ts` tokenizer and synonyms. |
| **Compare several jobs** | JobSpy idea | Paste 2 to 5 job descriptions and rank them by how well the resume fits, using the free deterministic score with no AI calls. Answers "which of these should I apply to?" |
| **Save / open project** | Resume Matcher | Download resume + job + results as one `.json` file and load it back later. No database. |

### P2: good, slightly more work
| Feature | Source | What it does |
|---|---|---|
| **Import a job from a link** | JobSpy idea, terms-safe | Paste a Greenhouse, Lever or Ashby job URL and fetch the description through their official public job APIs. No scraping. LinkedIn and Indeed links are not supported. |
| Interview prep | Resume Matcher | Likely questions plus talking points from resume + job + gaps. One on-demand AI call, like the recruiter review. |
| Outreach message | Resume Matcher | Short cold email or LinkedIn note to the recruiter. One on-demand AI call. |
| A4 page size | Resume Matcher | Letter or A4 toggle. The layout engine takes page size as a parameter. |

### P3: bigger, decide later
| Feature | Source | What it does / risk |
|---|---|---|
| **Live job search** | JobSpy (option B) | Search LinkedIn, Indeed, Glassdoor, Google, Naukri and others for jobs matching the resume, then rank them with our scorer. Needs a separate Python service (JobSpy is Python; our app is Next.js on Vercel), for example on Render or Fly free tier. Risks: most of those sites forbid scraping in their terms, LinkedIn blocks aggressively, and results break when sites change. Safer for personal use than for a public app. |
| Second template ("Modern") | Resume Matcher | Still single column, so it stays ATS-safe. Two-column layouts are rejected. |

### Not doing
- Application tracker (kanban): a different product.
- Bring-your-own API key: would put keys in the browser.
- Two-column templates: not ATS-safe.
- Multiple languages: large effort, low value right now.

## Moving to the Windows laptop
1. Install Node 20+ and Git, then `git clone https://github.com/Deekshant661/ai-resume-enhancer` and `npm install`.
2. Create `.env` from `.env.example`. The keys are not in git, so copy them over yourself (password manager, not chat or email).
3. `npm run dev`. The PDF worker is copied into `public/` automatically.
4. Run the checks with `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `npx tsx scripts/test-<name>.ts`.
5. The internal notes (`PLAN-v2.md`, `PROGRESS.md`, `CLAUDE.md` and others) are git-ignored, so they will not come over with the clone. Copy them by hand if you want them.
