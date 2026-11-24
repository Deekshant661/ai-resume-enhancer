// Verifies: save/open project round-trips the whole run, the run token is never
// saved, and bad files (not JSON, wrong app/version, tampered, oversized) are
// rejected with a user-facing message that never echoes file content.
import { parseProject, projectFileName, toProject, MAX_PROJECT_BYTES } from "../src/lib/project";
import { OptimizationResultSchema, type Resume } from "../src/lib/schema";

let n = 0;
function assert(c: unknown, m: string): asserts c {
  n++;
  if (!c) { console.error("FAIL:", m); process.exit(1); }
}

const resume: Resume = {
  contact: { name: "Jane Q. Doe", email: "jane@x.com", phone: "1", location: "Austin, TX", linkedin: "", website: "" },
  summary: "Frontend engineer.", education: [], projects: [], certifications: [], skills: ["React"],
  experience: [{ company: "Acme", title: "Engineer", location: "", startDate: "Jan 2020", endDate: "Present", bullets: ["Built things."] }],
};
const result = OptimizationResultSchema.parse({
  overallScore: 58,
  subScores: { keywordMatch: 40, skillsCoverage: 50, formatting: 90, quantification: 30 },
  changes: [{ section: "summary", before: "a", after: "b", rationale: "c" }],
});
const edited: Resume = { ...resume, summary: "Edited summary <script>alert(1)</script>" };
const state = {
  resumeText: "Jane Doe resume text", resumeFileName: "resume.pdf", jdText: "Senior Frontend Engineer",
  resume, result, acceptedChanges: [0], forceOnePage: true, paper: "a4" as const, recruiterReview: null,
  editedResume: edited, aiResume: resume, sectionOrder: ["skills", "summary", "experience", "projects", "education", "certifications"] as const,
  editorFit: null, runToken: "SECRET-RUN-TOKEN",
};
const project = toProject({ ...state, sectionOrder: [...state.sectionOrder] }, new Date("2026-11-24T10:00:00Z"));
const text = JSON.stringify(project, null, 2);

assert(!text.includes("SECRET-RUN-TOKEN") && !("runToken" in project), "run token never saved");
const opened = parseProject(text);
assert(opened.ok, `round trip opens: ${!opened.ok && opened.error}`);
// Key order may differ (zod emits schema order); values must not.
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canon(x)])) : v;
assert(JSON.stringify(canon(opened.project)) === JSON.stringify(canon(project)), "round trip is exact");
assert(opened.project.editedResume?.summary === edited.summary, "edits kept verbatim (rendered as text, not HTML)");
assert(projectFileName(project) === "Jane_Q_Doe_project_2026-11-24.json", `file name: ${projectFileName(project)}`);

// Files saved before A4 support have no paper field: they open as Letter.
const legacy = parseProject(JSON.stringify({ ...project, paper: undefined }));
assert(legacy.ok && legacy.project.paper === "letter", "legacy file opens as letter");
assert(opened.project.paper === "a4", "paper round-trips");

const bad = (t: string, want: RegExp, why: string) => {
  const r = parseProject(t);
  assert(!r.ok && want.test(r.error), `${why}: ${JSON.stringify(r)}`);
  if (!r.ok) assert(!r.error.includes("Jane") && !r.error.includes("Acme"), `${why}: error echoes content`);
};
bad("not json {", /valid JSON/, "not JSON");
bad("null", /isn't a Resume Copilot project/, "null");
bad("[]", /isn't a Resume Copilot project/, "array");
bad(JSON.stringify({ ...project, app: "other" }), /isn't a Resume Copilot project/, "wrong app");
bad(JSON.stringify({ ...project, version: 2 }), /different version/, "wrong version");
bad(JSON.stringify({ ...project, resume: { ...resume, contact: { ...resume.contact, name: 5 } } }), /damaged/, "tampered field type");
bad(JSON.stringify({ ...project, result: undefined }), /damaged/, "missing result");
bad(JSON.stringify({ ...project, acceptedChanges: [7] }), /damaged/, "accepted change out of range");
bad(JSON.stringify({ ...project, sectionOrder: ["summary", "hobbies"] }), /damaged/, "unknown section");
bad(JSON.stringify({ ...project, paper: "legal" }), /damaged/, "unknown paper size");
bad(JSON.stringify({ ...project, jdText: "x".repeat(100_001) }), /damaged/, "oversized field");
bad(" ".repeat(MAX_PROJECT_BYTES + 1), /too large/, "oversized file");

// Unknown keys (incl. __proto__) are dropped, not merged into app state.
const extra = parseProject(text.replace('"app"', '"__proto__": {"polluted": true}, "runToken": "x", "app"'));
assert(extra.ok && !("runToken" in extra.project) && ({} as Record<string, unknown>).polluted === undefined, "unknown keys stripped, no prototype pollution");

console.log(`ALL PROJECT TESTS PASSED (${n} assertions)`);
