// Verifies: JD keyword report (matched/missing, synonyms, JD display casing,
// skill-first ranking) and line highlighting (exact round-trip, whole tokens only).
import { jobKeywords, highlightSegments } from "../src/lib/ats/keywords";
import type { Resume } from "../src/lib/schema";

let n = 0;
function assert(c: unknown, m: string): asserts c {
  n++;
  if (!c) { console.error("FAIL:", m); process.exit(1); }
}

const resume: Resume = {
  contact: { name: "A", email: "a@x.com", phone: "", location: "", linkedin: "", website: "" },
  summary: "Frontend engineer building reactive UIs.",
  education: [], projects: [], certifications: [],
  skills: ["React", "TypeScript", "JS", "Node.js"],
  experience: [{ company: "Co", title: "Engineer", location: "", startDate: "2020", endDate: "Present",
    bullets: ["Built dashboards with React and TypeScript, shipped via CI/CD."] }],
};
const jd = `We build great products as a team.
- Experience with React, TypeScript and JavaScript
- Testing with Playwright; APIs in GraphQL
- Familiar with CI/CD and C++ is a plus. You will build things with the team.`;

const r = jobKeywords(resume, jd);
const has = (a: string[], k: string) => a.includes(k);
assert(has(r.matched, "React") && has(r.matched, "TypeScript"), `React/TypeScript matched: ${r.matched}`);
assert(has(r.matched, "JavaScript"), `JS <-> JavaScript synonym match: ${r.matched}`);
assert(has(r.matched, "CI/CD"), `CI/CD matched with JD casing: ${r.matched}`);
assert(has(r.missing, "Playwright") && has(r.missing, "GraphQL") && has(r.missing, "C++"), `missing: ${r.missing}`);
const all = [...r.matched, ...r.missing].map((k) => k.toLowerCase());
for (const g of ["build", "team", "products", "great", "things", "testing"]) assert(!all.includes(g), `"${g}" is not a keyword`);
assert(new Set(all).size === all.length, "deduped");
assert(r.matched.indexOf("React") < r.matched.indexOf("TypeScript"), "matched in JD order");
assert(r.matched.every((k) => !r.missing.includes(k)), "matched/missing disjoint");

// Everyday words that share a synonym group with a tool are not keywords in
// lowercase, but the capitalised tool name still is.
const everyday = jobKeywords(resume, "Next steps: go live and express interest in word processing.\nWe use Go and Next.js daily.");
const everydayAll = [...everyday.matched, ...everyday.missing].map((k) => k.toLowerCase());
assert(!everydayAll.includes("express") && !everydayAll.includes("word") && !everydayAll.includes("steps"), `everyday words excluded: ${everydayAll}`);
assert(everydayAll.includes("go") && everydayAll.includes("next.js"), `capitalised tools kept: ${everydayAll}`);
// Adversarial review: no junk as "missing keywords" (users act on this list).
const junk = jobKeywords(resume, `Senior Software Engineer at Acme Corp (San Francisco, CA)
Title: Backend Engineer, full-time, remote/hybrid.
Requirements: 5+ years of experience, e.g. React. We raised $40M and grew 10x. We are cross-functional and fast-paced and/or on-call. Acme Corp builds tools.
Experience with Kafka and Airflow is required.
Benefits: 401k, PTO, U.S. citizens.`);
const junkAll = [...junk.matched, ...junk.missing].map((k) => k.toLowerCase());
for (const j of ["40m", "10x", "software", "acme", "corp", "san", "francisco", "ca", "backend", "full-time", "remote/hybrid", "5+", "e.g", "cross-functional", "fast-paced", "and/or", "on-call", "401k", "pto", "u.s", "title", "requirements", "benefits"])
  assert(!junkAll.includes(j), `"${j}" is not a keyword: ${junkAll}`);
assert(junk.missing.includes("Kafka") && junk.missing.includes("Airflow"), `tools named in a skills sentence count: ${junk.missing}`);
// Slash compounds on the resume count for each part.
const slash = jobKeywords({ ...resume, skills: ["React/Node.js"] }, "Experience with Node.js and React.");
assert(slash.matched.includes("Node.js") && slash.matched.includes("React") && !slash.missing.length, `slash compound: ${JSON.stringify(slash)}`);
assert(JSON.stringify(highlightSegments("React/Node.js", ["Node.js"])) === JSON.stringify([{ text: "React/", hit: false }, { text: "Node.js", hit: true }]), "slash part highlighted");
// Short/everyday keywords only highlight when capitalised.
assert(highlightSegments("Helped the team go live with Go", ["Go"]).filter((s) => s.hit).map((s) => s.text).join("|") === "Go", "'go live' not highlighted, 'Go' is");

const empty = jobKeywords(resume, "");
assert(empty.matched.length === 0 && empty.missing.length === 0, "empty JD -> empty lists");

// Highlighting
const kw = r.matched;
const lines = [
  "- Built dashboards with React and TypeScript, shipped via CI/CD.",
  "Node.js, JS; C++ (react) ...",
  "reactive Reactor preact typescripts",
  "",
  "   ",
  "--- . / -",
];
for (const l of lines) {
  const s = highlightSegments(l, kw);
  assert(s.map((x) => x.text).join("") === l, `round-trip: ${JSON.stringify(l)}`);
  assert(s.every((x) => x.text.length > 0), `no empty segments: ${JSON.stringify(l)}`);
}
const hits = (l: string, k: readonly string[] = kw) => highlightSegments(l, k).filter((s) => s.hit).map((s) => s.text);
assert(JSON.stringify(hits(lines[0])) === JSON.stringify(["React", "TypeScript", "CI/CD"]), `bullet hits: ${hits(lines[0])}`);
assert(JSON.stringify(hits("Node.js, JS; C++ (react) ...", ["Node.js", "JavaScript", "C++", "React"])) ===
  JSON.stringify(["Node.js", "JS", "C++", "react"]), `symbol hits: ${hits("Node.js, JS; C++ (react) ...", ["Node.js", "JavaScript", "C++", "React"])}`);
assert(hits(lines[2]).length === 0, "no partial-word hits (reactive, Reactor, typescripts)");
assert(highlightSegments("", kw).length === 0, "empty line -> no segments");
assert(hits("React", []).length === 0, "no keywords -> no hits");

// Performance: 50K-char JD.
const big = (jd + "\n").repeat(Math.ceil(50_000 / jd.length)).slice(0, 50_000) +
  Array.from({ length: 2000 }, (_, i) => ` Tool${i}`).join("");
const t0 = performance.now();
jobKeywords(resume, big);
const ms = performance.now() - t0;
assert(ms < 500, `50K JD took ${ms.toFixed(0)}ms`);

console.log(`ALL KEYWORD TESTS PASSED (${n} assertions, 50K JD ${ms.toFixed(0)}ms)`);
