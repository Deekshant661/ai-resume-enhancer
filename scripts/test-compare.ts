// Verifies: job comparison ranks by the deterministic score only, stable ties,
// blank JDs skipped, 5-job cap, titles from the first line.
import { rankJobs, jobTitle, MAX_JOBS } from "../src/lib/jd/compare";
import { deterministicScore } from "../src/lib/ats/score";
import type { Resume } from "../src/lib/schema";

let n = 0;
function assert(c: unknown, m: string): asserts c {
  n++;
  if (!c) { console.error("FAIL:", m); process.exit(1); }
}

const resume: Resume = {
  contact: { name: "A", email: "a@x.com", phone: "1", location: "", linkedin: "", website: "" },
  summary: "Frontend engineer.", education: [], projects: [], certifications: [],
  skills: ["React", "TypeScript", "Node.js", "GraphQL", "CSS"],
  experience: [{ company: "Co", title: "Engineer", location: "", startDate: "2020", endDate: "Present",
    bullets: ["Built React and TypeScript dashboards used by 2,000 people."] }],
};
const good = "Frontend Engineer\nExperience with React, TypeScript, GraphQL and CSS.";
const mid = "Full-stack Engineer\nExperience with React, Python and Django.";
const bad = "Data Engineer\nExperience with Spark, Scala, Airflow and Snowflake.";

const r = rankJobs(resume, [bad, "", good, mid]);
assert(r.length === 3, `blank skipped: ${r.length}`);
assert(JSON.stringify(r.map((j) => j.index)) === "[2,3,0]", `order: ${r.map((j) => `${j.index}:${j.score}`)}`);
for (const j of r) assert(j.score === deterministicScore(resume, [bad, "", good, mid][j.index]).score, "score is the deterministic score");
assert(r[0].title === "Frontend Engineer" && r[0].missing.length === 0, `top job: ${JSON.stringify(r[0])}`);
assert(r[2].missing.includes("Spark") && r[2].matched.length === 0, `bad job gaps: ${JSON.stringify(r[2])}`);
assert(JSON.stringify(rankJobs(resume, [good, bad])) === JSON.stringify(rankJobs(resume, [good, bad])), "deterministic");

const tie = rankJobs(resume, [good, good]);
assert(tie[0].index === 0 && tie[1].index === 1, "ties keep input order");
assert(rankJobs(resume, Array(8).fill(good)).length === MAX_JOBS, "capped at 5");
assert(rankJobs(resume, []).length === 0, "empty input");
assert(jobTitle("\n  - ## Senior Dev  \nrest", "x") === "Senior Dev", "title strips bullets");
assert(jobTitle("   \n", "Job 2") === "Job 2", "fallback title");
assert(jobTitle("a".repeat(100), "x").length === 68, "long title cut");

console.log(`ALL COMPARE TESTS PASSED (${n} assertions)`);
