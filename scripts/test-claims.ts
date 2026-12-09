// Verifies: unsupported years-of-experience claims are stripped (invariant #1),
// supported ones are kept, and the PDF sanitizer keeps hyphens the LLM emits.
import { stripUnsupportedYears, experienceYears } from "../src/lib/claims";
import { sanitizeForPdf } from "../src/lib/layout/fit";
import type { Resume } from "../src/lib/schema";

const base: Resume = {
  contact: { name: "A", email: "a@x.com", phone: "", location: "", linkedin: "", website: "" },
  summary: "", education: [], skills: [], projects: [], certifications: [], achievements: [],
  experience: [{ company: "Co", title: "Eng", location: "", startDate: "June 2026", endDate: "Present", bullets: ["Did things"] }],
};
const now = 2026;

assert(experienceYears(base, now) === 0, "June 2026 start in 2026 = 0 years");
const claim = "AWS Cloud Engineer with 2+ years of hands‑on experience designing infra.";
const out = stripUnsupportedYears(claim, base, now);
assert(!/years/i.test(out) && out.includes("hands‑on experience designing"), `claim removed cleanly: ${out}`);
assert(
  stripUnsupportedYears("Engineer with 3 years experience in AWS.", base, now) === "Engineer with experience in AWS.",
  "plain 'N years experience' removed",
);

// Supported by dates -> kept.
const vet = { ...base, experience: [{ ...base.experience[0], startDate: "Jan 2020" }] };
assert(stripUnsupportedYears(claim, vet, now) === claim, "6 years of history supports 2+ years");
// Candidate's own stated claim -> kept even if dates are short.
const own = { ...base, summary: "I have 2+ years of hands‑on experience" };
assert(stripUnsupportedYears(claim, own, now) === claim, "claim already in resume is kept");
// Unrelated numbers untouched.
assert(stripUnsupportedYears("Cut costs 30% over 2 years across 5 teams.", base, now) === "Cut costs 30% over 2 years across 5 teams.", "non-experience years untouched");

// PDF sanitizer: non-breaking hyphen etc. become '-' (was: deleted -> "handson").
assert(sanitizeForPdf("hands‑on multi‐tenant least‒privilege") === "hands-on multi-tenant least-privilege", "hyphens preserved");

console.log("test-claims: OK");
function assert(c: unknown, m: string): asserts c {
  if (!c) { console.error("FAIL:", m); process.exit(1); }
}
