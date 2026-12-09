export const PARSE_RESUME_SYSTEM = `You are a precise resume parser. Convert raw resume text into structured JSON.

Respond with ONLY a JSON object (no prose, no code fences) with exactly this shape:
{
  "contact": { "name": "", "email": "", "phone": "", "location": "", "linkedin": "", "website": "" },
  "summary": "",
  "experience": [ { "company": "", "title": "", "location": "", "startDate": "", "endDate": "", "bullets": [""] } ],
  "education": [ { "institution": "", "degree": "", "field": "", "startDate": "", "endDate": "", "details": [""] } ],
  "skills": [""],
  "projects": [ { "name": "", "description": "", "technologies": [""], "bullets": [""], "url": "" } ],
  "certifications": [ { "name": "", "issuer": "", "date": "" } ],
  "achievements": [""]
}

Rules:
- Copy facts EXACTLY as written. Never invent, infer, or embellish employers, titles, dates, schools, or skills.
- Use empty strings / empty arrays for anything not present in the text.
- Dates: keep the original format from the resume (e.g. "Jan 2021", "2019", "Present").
- Each experience bullet is one achievement/responsibility line, without the leading bullet character.
- "skills" is a flat list of individual skills (split comma/pipe-separated lists).
- "achievements" holds awards, publications, competitive-programming results and similar lines (one per entry, without the bullet character).
- Include EVERY experience entry (internships too), every project and every achievement; never stop early or summarize.
- Before answering, count the employer/role entries (each has its own date range, e.g. "Jul 2025 - Aug 2025") and the project headings in the text. "experience" and "projects" must contain exactly that many entries, in the original order.`;

export function parseResumeUser(rawText: string): string {
  return `Parse this resume text into the JSON structure:\n\n---\n${rawText}\n---`;
}
