// Verifies the LLM layer returns schema-valid objects using a mock provider
// (no API key required). If GROQ_API_KEY or GEMINI_API_KEY is set, also runs
// one real end-to-end parse call.
import { completeJson } from "../src/lib/llm/json";
import {
  LLMError,
  type CompleteOptions,
  type LLMProvider,
} from "../src/lib/llm/provider";
import {
  llmCoverLetter,
  llmParseResume,
  llmRewrite,
  llmScoreAndGaps,
} from "../src/lib/llm";
import { ResumeSchema, type Resume } from "../src/lib/schema";

class MockProvider implements LLMProvider {
  readonly name = "mock";
  calls = 0;
  constructor(private readonly responses: string[]) {}
  async complete(_opts: CompleteOptions): Promise<string> {
    const res = this.responses[Math.min(this.calls, this.responses.length - 1)];
    this.calls++;
    return res;
  }
}

const MOCK_RESUME = {
  contact: {
    name: "Jane Doe",
    email: "jane@example.com",
    phone: "555-1234",
    location: "SF",
    linkedin: "",
    website: "",
  },
  summary: "Senior engineer with 8 years of experience.",
  experience: [
    {
      company: "Acme Corp",
      title: "Senior Software Engineer",
      location: "SF",
      startDate: "2019",
      endDate: "Present",
      bullets: ["Led a team of 5 engineers.", "Built React dashboards."],
    },
  ],
  education: [],
  skills: ["TypeScript", "React", "Node.js"],
  projects: [],
  certifications: [],
  achievements: [],
};

const MOCK_SCORE = {
  semanticScore: 78,
  subScores: {
    keywordMatch: 70,
    skillsCoverage: 80,
    formatting: 90,
    quantification: 40,
  },
  gaps: [
    {
      type: "skill",
      name: "Kubernetes",
      importance: "high",
      suggestion: "Highlight any container orchestration experience.",
    },
  ],
};

const MOCK_REWRITE = {
  changes: [
    {
      section: "experience: Acme Corp (bullet 1)",
      before: "Led a team of 5 engineers.",
      after: "Led a team of 5 engineers delivering [X%] faster releases.",
      rationale:
        "Adds quantified impact; [X%] is a placeholder for the candidate to confirm.",
    },
  ],
  reorderSuggestions: [
    { item: "Acme Corp experience", from: 0, to: 0, reason: "Already first." },
  ],
  tailoredSummary: "Senior engineer with 8 years of experience in React.",
};

const MOCK_LETTER = { coverLetter: "Dear Hiring Team,\n\nI build things.\n\nBest,\nJane" };

const JD = "We need a Senior React Engineer with Kubernetes experience.";

async function main() {
  // 1. Each high-level call returns a schema-valid object (fenced output).
  const resume = await llmParseResume("raw resume text", [
    new MockProvider(["```json\n" + JSON.stringify(MOCK_RESUME) + "\n```"]),
  ]);
  if (resume.contact.name !== "Jane Doe") throw new Error("parse-resume failed");
  console.log("parse-resume OK (fenced JSON stripped, schema valid)");

  const score = await llmScoreAndGaps(resume as Resume, JD, [
    new MockProvider([JSON.stringify(MOCK_SCORE)]),
  ]);
  if (score.semanticScore !== 78 || score.gaps[0].name !== "Kubernetes")
    throw new Error("score-and-gaps failed");
  console.log("score-and-gaps OK");

  const rewrite = await llmRewrite(resume as Resume, JD, score.gaps, [
    new MockProvider([JSON.stringify(MOCK_REWRITE)]),
  ]);
  if (!rewrite.changes[0].after.includes("[X%]"))
    throw new Error("rewrite failed");
  console.log("rewrite OK");

  const letter = await llmCoverLetter(resume as Resume, JD, [
    new MockProvider([JSON.stringify(MOCK_LETTER)]),
  ]);
  if (!letter.coverLetter.includes("Hiring Team"))
    throw new Error("cover-letter failed");
  console.log("cover-letter OK");

  // 2. Invalid JSON on first attempt → retried once and succeeds.
  const retryMock = new MockProvider([
    "Sure! Here is something that is not JSON at all",
    JSON.stringify(MOCK_RESUME),
  ]);
  await completeJson(ResumeSchema, { system: "s", user: "u" }, [retryMock]);
  if (retryMock.calls !== 2) throw new Error("retry-on-invalid-JSON failed");
  console.log("retry-on-invalid-JSON OK (2 calls)");

  // 3. Failover: first provider always errors, second succeeds.
  const failing: LLMProvider = {
    name: "down",
    async complete() {
      throw new LLMError("provider down (503)", true);
    },
  };
  const backup = new MockProvider([JSON.stringify(MOCK_RESUME)]);
  await completeJson(ResumeSchema, { system: "s", user: "u" }, [failing, backup]);
  if (backup.calls !== 1) throw new Error("failover failed");
  console.log("failover OK");

  // 4. Optional real-provider smoke test if a key is available.
  if (process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY) {
    const real = await llmParseResume(
      "John Smith\njohn@smith.dev\nSoftware Engineer at Initech (2020-2024)\nSkills: Python, Django",
    );
    if (!real.contact.name) throw new Error("real provider parse failed");
    console.log("real provider OK:", undefined);
  } else {
    console.log("(no API key set — skipped real provider smoke test)");
  }

  console.log("ALL LLM TESTS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
