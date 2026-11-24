// Verifies: deterministic job-requirement extraction (years, seniority, salary,
// work mode, location) and the comparison with the resume. Unknown stays null.
import { compareRequirements, extractRequirements } from "../src/lib/jd/requirements";
import type { Resume } from "../src/lib/schema";

const x = extractRequirements;

// --- years: forms, word numbers, ranges; only when it's about experience
eq(x("Requirements: 5+ years of experience with Python.").yearsMin, 5, "5+ years");
eq(x("3-5 years of professional experience").yearsMin, 3, "range min");
eq(x("3-5 years of professional experience").yearsMax, 5, "range max");
eq(x("3 to 5 years experience in sales").yearsMax, 5, "'to' range");
eq(x("A minimum of five years of relevant experience.").yearsMin, 5, "word number");
eq(x("Experience: at least 2 years building APIs").yearsMin, 2, "label before");
eq(x("Our company was founded 20 years ago. 10+ years of history.").yearsMin, null, "non-experience years ignored");
eq(x("You have 4+ years of backend experience. Nice to have: 8+ years of experience in fintech.").yearsMin, 4, "preferred line doesn't override required");
eq(x("6 months of experience with React").yearsMin, null, "months are not years");

// --- seniority: title line or explicit level label only
eq(x("Senior Software Engineer\nWe are hiring...").seniority, "Senior", "title line");
eq(x("Staff Data Scientist - Payments").seniority, "Staff", "staff");
eq(x("Software Engineer Intern\n...").seniority, "Intern", "intern");
eq(x("Backend Engineer\nSeniority level: Mid-Senior level").seniority, "Mid-senior", "label");
eq(x("Backend Engineer\nYou will work with senior stakeholders.").seniority, null, "'senior stakeholders' is not a level");

// --- salary
deep(x("Salary: $120k - $150k per year").salary, { min: 120000, max: 150000, currency: "USD", period: "year" }, "$k range");
deep(x("Pay range $120,000 – $150,000 annually").salary, { min: 120000, max: 150000, currency: "USD", period: "year" }, "comma range");
deep(x("Compensation: $45/hr").salary, { min: 45, max: null, currency: "USD", period: "hour" }, "hourly");
deep(x("CTC: ₹12-18 LPA").salary, { min: 1200000, max: 1800000, currency: "INR", period: "year" }, "LPA");
deep(x("12 - 18 LPA, Bangalore").salary, { min: 1200000, max: 1800000, currency: "INR", period: "year" }, "LPA without symbol");
deep(x("Salary £50,000 + benefits").salary, { min: 50000, max: null, currency: "GBP", period: null }, "pound, no period stated");
deep(x("Base salary EUR 60k-70k").salary, { min: 60000, max: 70000, currency: "EUR", period: null }, "EUR code");
eq(x("We raised $50 million. Team of 50. $5k signing bonus. 401(k).").salary, null, "funding/bonus/team size are not salary");

// --- work mode
eq(x("This is a fully remote role.").workMode, "remote", "remote");
eq(x("Hybrid: 3 days a week in our NYC office.").workMode, "hybrid", "hybrid");
eq(x("This role is not remote. Work from our Austin office.").workMode, "onsite", "negated remote");
eq(x("On-site in Berlin.").workMode, "onsite", "onsite");
eq(x("Experience with hybrid cloud on AWS.").workMode, null, "hybrid cloud is not a work mode");
eq(x("Remote (occasional on-site visits)").workMode, "remote", "remote with visits");
eq(x("Workplace type: Hybrid. Remote options considered.").workMode, "hybrid", "explicit label wins");

// --- location
eq(x("Location: Austin, TX (Hybrid)\nAbout us").location, "Austin, TX", "label, mode stripped");
eq(x("Location: Austin, TX — hybrid, 3 days a week in office").location, "Austin, TX", "trailing details after a dash");
eq(x("Location: Remote").location, null, "location that's only a mode");
eq(x("Location: Remote").workMode, "remote", "...but sets the mode");
eq(x("Based in London, UK.").location, "London, UK", "based in");

// --- empty JD: everything unknown
deep(x("Write great code with us."), { yearsMin: null, yearsMax: null, seniority: null, salary: null, workMode: null, location: null }, "nothing stated");

// --- compare
const resume = (start: string, loc: string): Resume => ({
  contact: { name: "A", email: "", phone: "", location: loc, linkedin: "", website: "" },
  summary: "", education: [], skills: [], projects: [], certifications: [],
  experience: start ? [{ company: "Co", title: "Eng", location: "", startDate: start, endDate: "Present", bullets: [] }] : [],
});
const now = 2026;
let c = compareRequirements(x("5+ years of experience. Location: Austin, TX"), resume("Jan 2023", "Austin, Texas"), now);
deep(c.years, { have: 3, status: "short" }, "3 vs 5+ is short");
deep(c.location, { have: "Austin, Texas", status: "ok" }, "same city");
c = compareRequirements(x("2+ years of experience. Location: Berlin, Germany"), resume("2019", "Pune, India"), now);
deep(c.years, { have: 7, status: "meets" }, "7 vs 2+ meets");
deep(c.location, { have: "Pune, India", status: "differs" }, "different city");
c = compareRequirements(x("Fully remote. 3+ years of experience."), resume("", ""), now);
deep(c.years, { have: null, status: "unknown" }, "no dates on resume");
deep(c.location, { have: null, status: "ok" }, "remote needs no move");
c = compareRequirements(x("Location: New York or San Francisco"), resume("2020", "San Francisco, CA"), now);
eq(c.location.status, "ok", "one of several cities");
eq(compareRequirements(x("Location: LA"), resume("2020", "Dallas, TX"), now).location.status, "differs", "LA is not Dallas");
deep(c.years, { have: 6, status: "unknown" }, "JD states no years");

// --- adversarial review cases (each was a wrong value before)
eq(x("1.5 years of experience with Go").yearsMin, null, "1.5 years is not 5");
deep([x("Up to 2 years of experience").yearsMin, x("Up to 2 years of experience").yearsMax], [0, 2], "up to N is a maximum");
eq(x("A 4 year degree or equivalent work experience").yearsMin, null, "degree length is not experience");
eq(x("You will collaborate with remote teams across time zones. This role is in our Austin office.").workMode, null, "remote teams is not a remote job");
eq(x("We are a remote-first company. Remote (US) role.").workMode, "remote", "remote-first / Remote (US)");
eq(x("We offer a $10,000 sign-on bonus").salary, null, "bonus is not salary");
eq(x("We have raised $50,000,000 from investors").salary, null, "funding is not salary");
deep(x("Our app serves 10 lakh users daily. Salary: $120,000 per year").salary, { min: 120000, max: null, currency: "USD", period: "year" }, "lakh users is not pay");
eq(x("Work Location: In person").location, null, "'In person' is not a place");
eq(x("Work Location: Hybrid remote in Austin, TX 78701").location, "Austin, TX", "leading 'in' and ZIP stripped");
eq(compareRequirements(x("Location: United States"), resume("2020", "Austin, TX"), now).location.status, "unknown", "country-only location can't be compared");
eq(compareRequirements(x("Location: Malmö, Sweden"), resume("2020", "Malmö, Sweden"), now).location.status, "ok", "non-ASCII city matches");
eq(x("Mid-Market Account Executive").seniority, null, "mid-market is not mid-level");
eq(x("Staff Accountant").seniority, null, "staff accountant is not staff level");
const t0 = Date.now();
x("1".repeat(50000));
eq(Date.now() - t0 < 500, true, "long digit runs stay fast");

console.log("ALL REQUIREMENTS TESTS PASSED");

function eq(a: unknown, b: unknown, m: string) {
  if (a !== b) { console.error(`FAIL: ${m}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); process.exit(1); }
}
function deep(a: unknown, b: unknown, m: string) {
  eq(JSON.stringify(a), JSON.stringify(b), m);
}
