// Verifies: higher JD/resume overlap yields a higher deterministic score.
import { blendScores, deterministicScore } from "../src/lib/ats/score";
import type { Resume } from "../src/lib/schema";

const JD = `Senior Frontend Engineer at Example Inc.
We are looking for a Senior Frontend Engineer with deep React and TypeScript
experience. You will build accessible interfaces with Next.js, manage state,
write unit tests with Jest, and collaborate on GraphQL APIs. Experience with
Tailwind, CI/CD pipelines, and AWS is preferred. React and TypeScript are
must-haves for this role.`;

function makeResume(skills: string[], bullets: string[]): Resume {
  return {
    contact: {
      name: "Jane Doe",
      email: "jane@example.com",
      phone: "555-1234",
      location: "SF",
      linkedin: "",
      website: "",
    },
    summary: "Engineer.",
    experience: [
      {
        company: "Acme",
        title: "Engineer",
        location: "SF",
        startDate: "2019",
        endDate: "Present",
        bullets,
      },
    ],
    education: [],
    skills,
    projects: [],
    certifications: [],
    achievements: [],
  };
}

const strongMatch = makeResume(
  ["React", "TypeScript", "Next.js", "Jest", "GraphQL", "Tailwind", "AWS"],
  [
    "Built accessible React interfaces with Next.js and TypeScript, cutting load time 40%.",
    "Wrote unit tests with Jest reaching 90% coverage.",
    "Designed GraphQL APIs and CI/CD pipelines on AWS.",
  ],
);

const weakMatch = makeResume(
  ["Photoshop", "Illustrator", "Copywriting"],
  ["Designed print brochures.", "Managed a social media calendar."],
);

const midMatch = makeResume(
  ["React", "JavaScript"],
  ["Built React components.", "Fixed bugs."],
);

function main() {
  const strong = deterministicScore(strongMatch, JD);
  const mid = deterministicScore(midMatch, JD);
  const weak = deterministicScore(weakMatch, JD);

  console.log("strong:", strong.score, strong.subScores);
  console.log("mid:   ", mid.score, mid.subScores);
  console.log("weak:  ", weak.score, weak.subScores);

  if (!(strong.score > mid.score && mid.score > weak.score))
    throw new Error("Score ordering violated: expected strong > mid > weak");
  console.log("ordering OK: strong > mid > weak");

  if (strong.subScores.keywordMatch <= weak.subScores.keywordMatch)
    throw new Error("keywordMatch should be higher for the strong resume");
  if (strong.subScores.quantification <= weak.subScores.quantification)
    throw new Error("quantification should reward numeric bullets");
  console.log("sub-score ordering OK");

  // Blending pulls toward the LLM semantic score but stays in range.
  const blended = blendScores(strong, {
    semanticScore: 90,
    subScores: {
      keywordMatch: 85,
      skillsCoverage: 88,
      formatting: 95,
      quantification: 70,
    },
  });
  if (blended.overallScore < strong.score)
    throw new Error("blend with higher LLM score should not lower the score");
  if (blended.overallScore > 100 || blended.overallScore < 0)
    throw new Error("blended score out of range");
  console.log("blend OK:", blended.overallScore);

  // Deterministic-only fallback (no LLM) works.
  const fallback = blendScores(weak, null);
  if (fallback.overallScore !== weak.score)
    throw new Error("deterministic fallback mismatch");
  console.log("no-LLM fallback OK");
  console.log("ALL ATS TESTS PASSED");
}

main();
