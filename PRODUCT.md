# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: students and early-career applicants applying to many roles with little experience. They worry about ATS filters, a one-page limit and sounding credible, and they are often on a phone or a shared computer. Most are outside the US (the maintainer's own resume is an Indian B.Tech graduate's), so A4 is the default page size with a US Letter toggle.

## Product Purpose
Resume Copilot answers "would a recruiter shortlist me for this job, and what exactly should I fix?" The user adds a resume (PDF/DOCX or pasted text) and a job description. They get an honest recruiter-style verdict, an ATS match score plus per-platform simulations, skill gaps, transparent rewrites they can accept or reject, a tailored summary and cover letter, and a live editor that exports clean ATS-safe PDF/DOCX that fits one page. Success is the user leaving with a resume they trust more than the one they arrived with, without inventing anything.

## Positioning
Three claims a generic AI resume tool could not truthfully make together:
1. It never invents experience: every change is shown with its reason, numbers it adds are flagged estimates the user must confirm, and unsupported claims (such as years of experience) are stripped.
2. A recruiter-style verdict, not just a keyword score, alongside how six ATS platforms would score the resume.
3. A guaranteed one-page layout where the preview is exactly what downloads (one layout engine draws both).
Lead with trust, back it with the recruiter verdict and the exact preview.

## Operating Context
Free tier everywhere: Vercel Hobby, Groq (8,000 tokens/min) with an optional Gemini fallback. No accounts and no server-side storage of resume content; PDF/DOCX files are read in the browser and never uploaded (only extracted text goes to the AI step). Session state lives in the browser tab (sessionStorage). Analysis takes 5-30s depending on the provider's rate limit, so progress must be honest (real stages, visible waiting).

## Capabilities and Constraints
- Flow: `/` landing, `/upload`, `/analysis` (Recruiter Review, ATS score, per-platform scores, rewrites), `/editor` (WYSIWYG preview, form view, drag/keyboard reorder, undo/redo, export, cover letter).
- Exports are single-column, plain-text-safe, standard headings, fonts at least 10pt, margins at least 0.5in. Contact info and the most recent role are never auto-trimmed.
- Planned (undecided where unstated): outreach message and interview prep as on-demand actions, JD keyword highlighting, A4/Letter toggle, a second single-column "Modern" template, project export/import as JSON. Decided against: kanban tracker, two-column templates, bring-your-own-key, accounts.
- Terminology: "ATS score", "Recruiter Review", "gaps", "estimates" (AI-suggested numbers), "one-page fit".

## Brand Commitments
Name: Resume Copilot. Voice: plain, direct, honest about limits ("approximations from public documentation, not the vendors' real algorithms"). The visual direction is a Swiss-inspired system with our own tokens plus a dark mode (owner decision 2026-10-11, inspired by Resume Matcher's discipline, not a copy).

## Evidence on Hand
Real artifacts: a working app, `qa-artifacts/` (feature checklist, bug log, demo recording), the owner's resume `~/Downloads/Resume_Deekshant.pdf` for testing. Absent and must not be fabricated: testimonials, user counts, customer logos, benchmarks of recruiter outcomes, any claim that a score predicts a real hiring decision.

## Product Principles
1. Honesty over flattery: never present an estimate as fact, never hide why a change was made.
2. Show the mechanism: stages, waits, scores and reasons are visible, not decorative.
3. What you see is what you export: preview and file never diverge.
4. Private by default: nothing stored server-side, no accounts, files stay in the browser.
5. Works for the least-resourced user: phone-width layouts, keyboard-operable editing, readable contrast, no reliance on a fast connection.

## Accessibility & Inclusion
Target WCAG 2.2 AA. Known gaps to fix: keyboard reorder fails for tall sections (needs move up/down buttons); bullet-level drag needs a non-drag alternative; click-to-edit preview lines need real focusable controls. Support reduced motion; announce progress stages politely to screen readers.
