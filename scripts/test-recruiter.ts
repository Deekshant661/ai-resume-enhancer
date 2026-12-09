// Verifies the AI Recruiter Review feature end-to-end without any API key:
//  - the mock provider dispatches the recruiter prompt correctly (NOT misrouted
//    to the ATS/score mock, even though the prompt mentions ATS)
//  - llmRecruiterReview returns a schema-valid RecruiterReview
//  - the route's composition (deterministic dims prepended to LLM judgment dims)
//    validates and is ordered correctly
//  - optional: a live POST to /api/recruiter-review if a dev server is running
import { deterministicScore } from "../src/lib/ats/score";
import { MockLLMProvider } from "../src/lib/llm/mock";
import { llmRecruiterReview } from "../src/lib/llm";
import { RECRUITER_REVIEW_SYSTEM } from "../src/lib/llm/prompts/recruiter-review";
import {
  RecruiterReviewSchema,
  type RecruiterScore,
  type Resume,
} from "../src/lib/schema";

const RESUME: Resume = {
  contact: {
    name: "Jane Doe",
    email: "jane@example.com",
    phone: "555-1234",
    location: "SF",
    linkedin: "",
    website: "",
  },
  summary: "Backend engineer with 6 years building APIs.",
  experience: [
    {
      company: "Acme Corp",
      title: "Senior Backend Engineer",
      location: "SF",
      startDate: "2019",
      endDate: "Present",
      bullets: [
        "Built REST APIs with FastAPI and PostgreSQL.",
        "Reduced p95 latency by 40% via caching.",
      ],
    },
  ],
  education: [],
  skills: ["Python", "FastAPI", "PostgreSQL", "AWS", "Docker"],
  projects: [
    {
      name: "Realtime analytics",
      description: "Streaming pipeline",
      technologies: ["Kafka", "Python"],
      bullets: ["Processed 1M events/day."],
      url: "",
    },
  ],
  certifications: [],
  achievements: [],
};

const JD =
  "Senior Backend Engineer\nWe need strong Python, FastAPI, PostgreSQL, and AWS experience. Kubernetes and event streaming a plus.";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  // 1. The mock provider must route the recruiter prompt to the recruiter
  //    handler — NOT the "ATS" score handler. A score payload has no `verdict`.
  const mock = new MockLLMProvider();
  const raw = await mock.complete({
    system: RECRUITER_REVIEW_SYSTEM,
    user: `RESUME (structured JSON):\n${JSON.stringify(
      RESUME,
    )}\n\nJOB DESCRIPTION:\n---\n${JD}\n---\n\nKNOWN GAPS (already detected, for context):\n[]\n\nReview.`,
  });
  const parsed = JSON.parse(raw);
  assert(
    typeof parsed.verdict === "string" && Array.isArray(parsed.sections),
    "mock dispatch misrouted the recruiter prompt (no verdict/sections)",
  );
  console.log("mock dispatch OK (recruiter prompt not misrouted to ATS)");

  // 2. llmRecruiterReview returns a schema-valid RecruiterReview via the mock.
  const review = await llmRecruiterReview(RESUME, JD, [], [mock]);
  RecruiterReviewSchema.parse(review);
  assert(
    ["strong", "good", "moderate", "weak"].includes(review.verdict),
    "verdict not a valid tier",
  );
  assert(review.scores.length >= 6, "expected >= 6 LLM judgment dimensions");
  console.log(
    `llmRecruiterReview OK (verdict=${review.verdict}, ${review.scores.length} judgment dims)`,
  );

  // 3. Route composition: deterministic dims are prepended, ordered first, and
  //    the whole thing re-validates.
  const det = deterministicScore(RESUME, JD);
  const deterministicDims: RecruiterScore[] = [
    { dimension: "ATS Compatibility", score: det.subScores.formatting, explanation: "", improve: "", basis: "deterministic" },
    { dimension: "Keyword Match", score: det.subScores.keywordMatch, explanation: "", improve: "", basis: "deterministic" },
    { dimension: "Skill Coverage", score: det.subScores.skillsCoverage, explanation: "", improve: "", basis: "deterministic" },
    { dimension: "Impact & Metrics", score: det.subScores.quantification, explanation: "", improve: "", basis: "deterministic" },
  ];
  const composed = RecruiterReviewSchema.parse({
    ...review,
    scores: [...deterministicDims, ...review.scores],
  });
  assert(composed.scores.length >= 10, "expected >= 10 total score dimensions");
  assert(
    composed.scores.slice(0, 4).every((s) => s.basis === "deterministic"),
    "deterministic dimensions must come first",
  );
  assert(
    composed.scores.slice(4).every((s) => s.basis === "recruiter"),
    "judgment dimensions must be marked 'recruiter'",
  );
  assert(
    composed.scores.every((s) => s.score >= 0 && s.score <= 100),
    "all scores must be 0-100",
  );
  console.log(
    `composition OK (${composed.scores.length} dims: 4 deterministic + ${
      composed.scores.length - 4
    } recruiter)`,
  );

  // 4. Optional live HTTP check (skips gracefully if no dev server).
  const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
  try {
    const res = await fetch(`${base}/api/recruiter-review`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ resume: RESUME, jobDescription: JD, gaps: [] }),
      signal: AbortSignal.timeout(30_000),
    });
    if (res.ok) {
      const data = await res.json();
      RecruiterReviewSchema.parse(data.recruiterReview);
      assert(
        data.recruiterReview.scores.length >= 10,
        "live route returned < 10 dimensions",
      );
      console.log(
        `live route OK (${base}, verdict=${data.recruiterReview.verdict}, ${data.recruiterReview.scores.length} dims)`,
      );
    } else {
      if (process.env.REQUIRE_LIVE) throw new Error(`live route returned ${res.status}`);
      console.log(`(live route returned ${res.status} — skipping live check)`);
    }
  } catch (e) {
    // REQUIRE_LIVE (CI): a missing/failing server is a failure, not a skip.
    if (process.env.REQUIRE_LIVE) throw e;
    console.log("(no dev server reachable — skipped live HTTP check)");
  }

  console.log("ALL RECRUITER TESTS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
