// Verifies: per-platform ATS scoring is deterministic, covers all six
// platforms, and the strategies behave differently (exact < fuzzy on synonyms).
import { scoreAllPlatforms } from "../src/lib/ats/platforms";
import type { Resume } from "../src/lib/schema";

const JD = `Looking for a Javascript engineer with Postgres and Kubernetes experience.
Must know Javascript, Postgres and Kubernetes. Reactjs a plus.`;

const resume: Resume = {
  contact: { name: "Jane Doe", email: "jane@x.com", phone: "1", location: "", linkedin: "", website: "" },
  summary: "Engineer.",
  experience: [
    {
      company: "Acme", title: "Engineer", location: "", startDate: "2019", endDate: "2023",
      bullets: [
        "Built a JS service handling 10,000 requests per second",
        "Reduced latency by 30% using postgres indexes",
        "Led migration of 12 services to k8s",
      ],
    },
  ],
  education: [{ institution: "State University", degree: "Bachelor of Science", field: "Computer Science", startDate: "2015", endDate: "2019", details: [] }],
  skills: ["JS", "Postgres", "k8s", "React", "Node", "AWS"],
  projects: [],
  certifications: [],
  achievements: [],
};

const a = scoreAllPlatforms(resume, JD);
const b = scoreAllPlatforms(resume, JD);
assert(a.length === 6, "six platforms");
assert(JSON.stringify(a) === JSON.stringify(b), "deterministic");
for (const r of a) assert(r.score >= 0 && r.score <= 100, `${r.name} in range`);

const by = Object.fromEntries(a.map((r) => [r.name, r]));
const kw = (n: string) => by[n].parts.find((p) => p.label === "Keywords")!.score;
assert(kw("Taleo") < kw("iCIMS"), `exact(${kw("Taleo")}) < fuzzy(${kw("iCIMS")}) on synonyms (JS/k8s)`);
assert(kw("iCIMS") <= kw("Lever"), "fuzzy <= semantic");

// Weaker resume must not outscore the stronger one on any platform.
const bare = { ...resume, skills: [], experience: [], education: [] };
const w = scoreAllPlatforms(bare, JD);
a.forEach((r, i) => assert(r.score >= w[i].score, `${r.name}: strong >= bare`));

// Education: B.Tech degree + dates must be recognised (was: no degree, no date).
const btech = { ...resume, education: [{ institution: "Guru Gobind University", degree: "B.Tech", field: "Industrial IoT", startDate: "Nov 2022", endDate: "June 2026", details: [] }] };
const edu = scoreAllPlatforms(btech, JD)[0].parts.find((p) => p.label === "Education")!.score;
assert(edu >= 80, `B.Tech + dates should score >= 80, got ${edu}`);

// Missing keywords: tool names/acronyms must outrank generic verbs.
const jd2 = "- Design and manage infrastructure on AWS.\n- Automate provisioning with Terraform.";
const res2 = scoreAllPlatforms({ ...resume, skills: [], experience: [] }, jd2).find((r) => r.name === "Taleo")!;
const top = res2.missingKeywords.slice(0, 2);
assert(top.includes("aws") && top.includes("terraform"), `skill-like first, got ${top}`);

console.log(a.map((r) => `${r.name}=${r.score}`).join("  "));
console.log("test-platforms: OK");

function assert(c: unknown, m: string): asserts c {
  if (!c) { console.error("FAIL:", m); process.exit(1); }
}
