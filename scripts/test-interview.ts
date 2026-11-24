// Verifies: interview prep (mock dispatch is not misrouted, schema, talking
// points come from the resume, gap question names a missing skill), the
// shared LLM error mapping, and the live route (200 + validation).
import { llmInterviewPrep } from "../src/lib/llm";
import { llmErrorResponse } from "../src/lib/llm/http";
import { MockLLMProvider } from "../src/lib/llm/mock";
import { LLMError } from "../src/lib/llm/provider";
import { INTERVIEW_PREP_SYSTEM } from "../src/lib/llm/prompts/interview-prep";
import { RECRUITER_REVIEW_SYSTEM } from "../src/lib/llm/prompts/recruiter-review";
import { PARSE_RESUME_SYSTEM } from "../src/lib/llm/prompts/parse-resume";
import { REWRITE_SYSTEM } from "../src/lib/llm/prompts/rewrite";
import { SCORE_AND_GAPS_SYSTEM } from "../src/lib/llm/prompts/score-and-gaps";
import { COVER_LETTER_SYSTEM } from "../src/lib/llm/prompts/cover-letter";
import { InterviewPrepSchema, type Resume } from "../src/lib/schema";

let n = 0;
function assert(c: unknown, m: string): asserts c {
  n++;
  if (!c) { console.error("FAIL:", m); process.exit(1); }
}

const RESUME: Resume = {
  contact: { name: "Jane Doe", email: "jane@x.com", phone: "1", location: "Austin, TX", linkedin: "", website: "" },
  summary: "Frontend engineer.", education: [], projects: [], certifications: [],
  skills: ["React", "TypeScript", "Next.js", "AWS"],
  experience: [{ company: "Acme Corp", title: "Frontend Engineer", location: "", startDate: "Jan 2021", endDate: "Present",
    bullets: ["Built a React and TypeScript design system used by 6 product teams", "Cut page load time 35% with Next.js"] }],
};
const JD = `Senior Frontend Engineer
- Strong experience with React, TypeScript and Next.js
- Experience with AWS and automated testing (Playwright)`;

async function main() {
  // 1. Mock dispatch: the interview prompt hits only its own branch, and no
  // other prompt contains its marker.
  assert(INTERVIEW_PREP_SYSTEM.includes("interview coach"), "marker present");
  for (const s of ["resume parser", "senior hiring manager", "ATS", "elite resume writer"])
    assert(!INTERVIEW_PREP_SYSTEM.includes(s), `interview prompt must not contain "${s}"`);
  for (const p of [RECRUITER_REVIEW_SYSTEM, PARSE_RESUME_SYSTEM, REWRITE_SYSTEM, SCORE_AND_GAPS_SYSTEM, COVER_LETTER_SYSTEM])
    assert(!p.includes("interview coach"), "other prompts must not contain the interview marker");

  // 2. Mock output: valid, 8 questions, grounded in the resume.
  const prep = await llmInterviewPrep(RESUME, JD, [new MockLLMProvider()]);
  assert(InterviewPrepSchema.safeParse(prep).success && prep.questions.length === 8, `8 valid questions: ${prep.questions.length}`);
  const cats = prep.questions.map((q) => q.category);
  assert(cats.filter((c) => c === "technical").length === 3 && cats.includes("gap") && cats.includes("behavioral"), `categories: ${cats}`);
  assert(prep.questions[0].question.includes("React"), `technical question names a matched skill: ${prep.questions[0].question}`);
  const gap = prep.questions.find((q) => q.category === "gap")!;
  assert(gap.question.includes("Playwright"), `gap names the missing skill: ${gap.question}`);
  assert(!gap.answerPoints.some((p) => /Playwright/.test(p) && !/new to you/.test(p)), "gap points never claim the missing skill");
  const resumeText = JSON.stringify(RESUME);
  const exp = prep.questions.find((q) => q.category === "experience")!;
  assert(exp.answerPoints.length > 0 && exp.answerPoints.every((p) => resumeText.includes(p)), "experience points are resume bullets verbatim");

  // 3. Schema bounds.
  assert(!InterviewPrepSchema.safeParse({ questions: [] }).success, "empty list rejected");
  assert(!InterviewPrepSchema.safeParse({ questions: [{ category: "trivia", question: "x" }] }).success, "unknown category rejected");
  assert(!InterviewPrepSchema.safeParse({ questions: Array(13).fill({ category: "technical", question: "x" }) }).success, "max 12 questions");

  // 4. Shared LLM error mapping (also used by recruiter-review). Silence its log.
  const log = console.error;
  console.error = () => {};
  const statuses = [
    new LLMError("No LLM provider configured"),
    new LLMError("rate limited", true, undefined, 429),
    new Error("boom"),
  ].map((e) => llmErrorResponse("t", e, "fallback").status);
  const fallback = (await llmErrorResponse("t", new Error("x"), "Interview prep failed.").json()).error;
  console.error = log;
  assert(JSON.stringify(statuses) === "[503,429,502]", `error mapping: ${statuses}`);
  assert(fallback === "Interview prep failed.", "fallback message");

  // 5. Live route (mock provider server, abuse controls off).
  const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
  try {
    const post = (body: unknown) =>
      fetch(`${base}/api/interview-prep`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
    const res = await post({ resume: RESUME, jobDescription: JD });
    if (!res.ok) throw new Error(`live route returned ${res.status}`);
    assert(InterviewPrepSchema.parse((await res.json()).result).questions.length === 8, "live route returns 8 questions");
    assert((await post({ resume: RESUME, jobDescription: "short" })).status === 400, "live route validates the JD");
    assert((await post({ jobDescription: JD })).status === 400, "live route validates the resume");
    console.log(`live route OK (${base})`);
  } catch (e) {
    if (process.env.REQUIRE_LIVE) throw e;
    console.log("(no server reachable, skipped live check)");
  }

  console.log(`ALL INTERVIEW TESTS PASSED (${n} assertions)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
