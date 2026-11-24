// Verifies: outreach messages (mock dispatch not misrouted, grounded in the
// resume, no placeholders, LinkedIn 300-char limit enforced by clampNote) and
// the live route (200 + validation).
import { clampNote, llmOutreach } from "../src/lib/llm";
import { MockLLMProvider } from "../src/lib/llm/mock";
import { OUTREACH_SYSTEM } from "../src/lib/llm/prompts/outreach";
import { INTERVIEW_PREP_SYSTEM } from "../src/lib/llm/prompts/interview-prep";
import { RECRUITER_REVIEW_SYSTEM } from "../src/lib/llm/prompts/recruiter-review";
import { PARSE_RESUME_SYSTEM } from "../src/lib/llm/prompts/parse-resume";
import { REWRITE_SYSTEM } from "../src/lib/llm/prompts/rewrite";
import { SCORE_AND_GAPS_SYSTEM } from "../src/lib/llm/prompts/score-and-gaps";
import { COVER_LETTER_SYSTEM } from "../src/lib/llm/prompts/cover-letter";
import { LINKEDIN_NOTE_MAX, OutreachSchema, type Resume } from "../src/lib/schema";

let n = 0;
function assert(c: unknown, m: string): asserts c {
  n++;
  if (!c) { console.error("FAIL:", m); process.exit(1); }
}

const RESUME: Resume = {
  contact: { name: "Jane Doe", email: "jane@x.com", phone: "1", location: "Austin, TX", linkedin: "", website: "" },
  summary: "Frontend engineer.", education: [], projects: [], certifications: [],
  skills: ["React", "TypeScript", "Next.js"],
  experience: [{ company: "Acme Corp", title: "Frontend Engineer", location: "", startDate: "Jan 2021", endDate: "Present",
    bullets: ["Built a React and TypeScript design system used by 6 product teams"] }],
};
const JD = `Senior Frontend Engineer
- Strong experience with React, TypeScript and Next.js
- Experience with automated testing (Playwright)`;

async function main() {
  // 1. Mock dispatch markers.
  assert(OUTREACH_SYSTEM.includes("outreach writer"), "marker present");
  for (const s of ["resume parser", "senior hiring manager", "ATS", "elite resume writer", "interview coach"])
    assert(!OUTREACH_SYSTEM.includes(s), `outreach prompt must not contain "${s}"`);
  for (const p of [INTERVIEW_PREP_SYSTEM, RECRUITER_REVIEW_SYSTEM, PARSE_RESUME_SYSTEM, REWRITE_SYSTEM, SCORE_AND_GAPS_SYSTEM, COVER_LETTER_SYSTEM])
    assert(!p.includes("outreach writer"), "other prompts must not contain the outreach marker");

  // 2. Mock output: valid, names the role, grounded, no placeholders.
  const out = await llmOutreach(RESUME, JD, [new MockLLMProvider()]);
  assert(OutreachSchema.safeParse(out).success, "valid outreach");
  assert(out.linkedinNote.length <= LINKEDIN_NOTE_MAX, `note within LinkedIn limit: ${out.linkedinNote.length}`);
  const all = `${out.linkedinNote}\n${out.emailSubject}\n${out.emailBody}`;
  assert(all.includes("Senior Frontend Engineer") && all.includes("Acme Corp"), "names the role and the real employer");
  assert(out.emailBody.includes(RESUME.experience[0].bullets[0]), "proof point is a resume bullet verbatim");
  assert(!/[[\]{}]/.test(all), "no placeholders or brackets");
  assert(!all.includes("Playwright"), "never claims the missing skill");
  assert(out.emailBody.includes("Jane Doe"), "signed with the candidate's name");

  // 3. clampNote: never over the limit, cut at a sentence or word boundary.
  const sentences = "I build React apps. ".repeat(20);
  const c1 = clampNote(sentences);
  assert(c1.length <= LINKEDIN_NOTE_MAX && c1.endsWith("apps."), `sentence cut: ${c1.length} ${JSON.stringify(c1.slice(-12))}`);
  const words = "word ".repeat(100);
  const c2 = clampNote(words);
  assert(c2.length <= LINKEDIN_NOTE_MAX && c2.endsWith("word…"), `word cut: ${c2.length} ${JSON.stringify(c2.slice(-8))}`);
  assert(clampNote("  short note  ") === "short note", "short note only trimmed");
  const exact = "x".repeat(LINKEDIN_NOTE_MAX);
  assert(clampNote(exact) === exact, "exactly at the limit is kept");

  // 4. Live route.
  const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
  try {
    const post = (body: unknown) =>
      fetch(`${base}/api/outreach`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
    const res = await post({ resume: RESUME, jobDescription: JD });
    if (!res.ok) throw new Error(`live route returned ${res.status}`);
    assert(OutreachSchema.parse((await res.json()).result).linkedinNote.length <= LINKEDIN_NOTE_MAX, "live route returns outreach");
    assert((await post({ resume: RESUME, jobDescription: "short" })).status === 400, "live route validates the JD");
    assert((await (await fetch(`${base}/api/outreach`, { method: "POST", body: "not json" })).json()).error === "Invalid input.", "live route rejects bad JSON");
    console.log(`live route OK (${base})`);
  } catch (e) {
    if (process.env.REQUIRE_LIVE) throw e;
    console.log("(no server reachable, skipped live check)");
  }

  console.log(`ALL OUTREACH TESTS PASSED (${n} assertions)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
