# ONE_PAGE_REFERENCE — Layout targets & density guidance

Concrete, current best-practice specs for a one-page ATS-friendly resume. Use these to calibrate the baseline formatting and the compact presets in the auto-fit engine. All values are drawn from current (2025–2026) ATS resume guidance.

## Page & margins
- Page size: US Letter (8.5in × 11in). (EU users may want A4 — make page size a constant, default Letter.)
- Baseline margins: 1in all sides.
- Compact margins: 0.75in.
- Floor margins: 0.5in. (0.5in is widely cited as the tightest still-safe margin.)

## Fonts
- Allowed (ATS-safe): Calibri, Arial, Times New Roman. Default: Calibri.
- Body text: 11pt baseline → 10.5pt → 10pt floor.
- Section headings: 13–14pt.
- Name (top): larger, ~16–20pt is fine; it's one line.
- No script/decorative fonts ever.

## Line & section spacing
- Baseline line spacing: 1.15.
- Compact line spacing: 1.0 (single).
- Section spacing baseline: ~8–10pt above each heading; compact: ~4–6pt.
- Preserve *some* white space — overcrowding hurts both readability and recruiter scanning. The fit engine should prefer trimming content over crushing all white space to zero.

## Structure (ATS-standard order — do not reorder)
1. Contact (name, phone, email, city+state, LinkedIn, portfolio) — in the body, NOT header/footer.
2. Professional Summary — 2–3 sentences, tailored to the JD.
3. Work Experience — reverse chronological.
4. Education.
5. Skills.
(Projects/Certifications slot in per the app's existing reorder logic, but the core skeleton above is the ATS-safe default.)

## Space-saving techniques (apply before dropping content)
- Put job title, company, location, and dates on ONE line.
- Put degree + institution on one line; combine contact details onto one line separated by " | ".
- Bullets: max ~2 lines each; start with a strong action verb; drop pronouns and filler words.
- Combine skills/tools into one compact section; list only JD-relevant ones.
- Remove "References available on request" and full street address (city + state suffices).
- Prioritize results over responsibilities so bullets are naturally shorter and higher-impact.

## Content density guidance (rough targets for a typical single page)
- Summary: 2–3 lines.
- Experience: usually 2–4 roles shown; 2–4 bullets each, most recent role gets the most.
- Each bullet: ideally one line, max two.
- Skills: one compact block, ~8–15 JD-relevant keywords.
- Total: a well-formatted one-pager is roughly 400–600 words depending on font/margins — but WORD COUNT IS NOT THE GUARANTEE. Physical rendered height is. Word count is only a rough sanity signal.

## Hard constraints (never violate, even to fit)
- Single column. No tables, text boxes, multi-column layouts, images, icons, graphics, or decorative lines (all break ATS parsing).
- Simple round bullets or dashes only.
- Contact info in body text.
- Body font never below 10pt; margins never below 0.5in.
- If it can't fit within these floors without cutting important content, WARN the user and show proposed cuts rather than producing an unreadable page.

## Why physical measurement, not word count
Two resumes with identical word counts can render as one page or two depending on font, margins, spacing, and number of section breaks. The engine must measure the actual rendered height of the laid-out document and iterate — word count alone will give false "fits" and false "overflows."
