// Job requirements check: pulls the hard requirements out of a pasted job
// description (years, seniority, salary, work mode, location) and compares
// them with the resume. Deterministic, no API call. Field shapes follow
// JobSpy's JobPost/Compensation (experience_range, job_level, compensation,
// is_remote/work_from_home_type, location). Anything not stated clearly is
// null: we never guess a requirement the posting doesn't make (invariant #1).
import { experienceYears } from "@/lib/claims";
import type { Resume } from "@/lib/schema";

export type WorkMode = "remote" | "hybrid" | "onsite";
export type SalaryPeriod = "year" | "month" | "week" | "day" | "hour";

export interface Salary {
  min: number;
  max: number | null;
  currency: string;
  /** null when the posting doesn't say (we don't infer it from the amount). */
  period: SalaryPeriod | null;
}

export interface JobRequirements {
  yearsMin: number | null;
  yearsMax: number | null;
  seniority: string | null;
  salary: Salary | null;
  workMode: WorkMode | null;
  location: string | null;
}

/* ---------------- years of experience ---------------- */

const WORD_NUMS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
};
const NUM = `(\\d{1,2}|${Object.keys(WORD_NUMS).join("|")})`;
const YEARS = `\\s*\\+?\\s*(?:years?|yrs?)\\b`;
// (?<![\d.,]) so "1.5 years" doesn't read as 5.
const RANGE_RE = new RegExp(`(?<![\\d.,])\\b${NUM}\\s*\\+?\\s*(?:-|–|—|to)\\s*${NUM}${YEARS}`, "gi");
const SINGLE_RE = new RegExp(`(?<![\\d.,])\\b${NUM}${YEARS}`, "gi");
const PREFERRED = /nice to have|preferred|bonus|ideally|\ba plus\b/i;
const NOT_EXPERIENCE = /^\s*(?:degree|bachelor|college|university|program|course)/i;
const num = (s: string) => WORD_NUMS[s.toLowerCase()] ?? Number(s);

function extractYears(jd: string): { min: number; max: number | null } | null {
  const required: { min: number; max: number | null }[] = [];
  const preferred: typeof required = [];
  // Only sentences about experience count ("founded 20 years ago" doesn't).
  for (const sentence of jd.split(/\n|[.;!?](?=\s|$)|•/)) {
    if (!/experience/i.test(sentence)) continue;
    const found: { min: number; max: number | null }[] = [];
    const rest = sentence.replace(RANGE_RE, (all: string, a: string, b: string, at: number) => {
      if (!NOT_EXPERIENCE.test(sentence.slice(at + all.length))) found.push({ min: num(a), max: num(b) });
      return " ";
    });
    for (const m of rest.matchAll(SINGLE_RE)) {
      if (NOT_EXPERIENCE.test(rest.slice(m.index + m[0].length))) continue; // "4 year degree"
      const upTo = /\bup to\s*$/i.test(rest.slice(0, m.index));
      found.push(upTo ? { min: 0, max: num(m[1]) } : { min: num(m[1]), max: null });
    }
    (PREFERRED.test(sentence) ? preferred : required).push(...found);
  }
  const pool = required.length ? required : preferred;
  return pool.length ? pool.reduce((a, b) => (b.min > a.min ? b : a)) : null;
}

/* ---------------- seniority ---------------- */

// Most specific first: "Senior Staff Engineer" is Staff, "Mid-Senior" isn't Senior.
const LEVELS: [string, RegExp][] = [
  ["Intern", /\bintern(ship)?\b/i],
  ["Entry level", /\bentry[- ]level\b|\bnew grad\b|\bgraduate\b/i],
  ["Junior", /\bjunior\b|\bjr\.?(?=\s)/i],
  ["Mid-senior", /\bmid[- ]senior\b/i],
  ["Mid-level", /\bmid[- ]?level\b|\bmid\b(?![- ]market)/i],
  ["Principal", /\bprincipal\b/i],
  ["Staff", /\bstaff\b(?!\s+(?:accountant|nurse|writer|auditor|attorney|pharmacist))/i],
  ["Director", /\bdirector\b/i],
  ["VP", /\bvp\b|\bvice president\b/i],
  ["Head of", /\bhead of\b/i],
  ["Lead", /\blead\b/i],
  ["Senior", /\bsenior\b|\bsr\.?(?=\s)/i],
];
const levelOf = (s: string) => LEVELS.find(([, re]) => re.test(s))?.[0] ?? null;

function extractSeniority(jd: string): string | null {
  // Only the title line or an explicit "level:" label: "senior stakeholders"
  // in the body is not a seniority requirement.
  const title = jd.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  if (title.length <= 120) {
    const fromTitle = levelOf(title);
    if (fromTitle) return fromTitle;
  }
  const label = jd.match(/\b(?:seniority|career|job|experience)?\s*level\s*:\s*([^\n]+)/i);
  return label ? levelOf(label[1]) : null;
}

/* ---------------- salary ---------------- */

const CURRENCIES: Record<string, string> = {
  "US$": "USD", $: "USD", "C$": "CAD", "A$": "AUD", "£": "GBP", "€": "EUR",
  "₹": "INR", Rs: "INR", "Rs.": "INR", USD: "USD", GBP: "GBP", EUR: "EUR",
  INR: "INR", CAD: "CAD", AUD: "AUD",
};
const CUR = `(US\\$|C\\$|A\\$|\\$|£|€|₹|Rs\\.?|(?<![A-Za-z])(?:USD|GBP|EUR|INR|CAD|AUD)(?![A-Za-z]))`;
const AMT = `(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)\\s*([kK](?![a-zA-Z]))?`;
const SALARY_RE = new RegExp(`${CUR}\\s*${AMT}(?:\\s*(?:-|–|—|to)\\s*${CUR}?\\s*${AMT})?`, "g");
const LAKH_RE = /(₹|INR|Rs\.?)?\s*(?<![\d.])(\d{1,3}(?:\.\d+)?)\s*(?:(?:-|–|to)\s*(\d{1,3}(?:\.\d+)?)\s*)?(LPA|lpa|lakhs?\b)/g;
// Money introduced as pay, and money that clearly isn't (text just around the amount).
const PAY_WORD = /\b(?:salary|compensation|pay|base|range|ctc|package|wages?|earn|ote)\b[^.\n]{0,40}$/i;
const NOT_PAY = /\b(?:bonus|raised|funding|revenue|valuation|budget|grant|award|invest\w*)\b[^.\n]{0,30}$/i;
const NOT_PAY_AFTER = /^\s*(?:million|billion|mn|bn|mm?)\b|^[^.\n]{0,25}\b(?:bonus|funding|revenue|users|customers)\b/i;
const PERIODS: [SalaryPeriod, RegExp][] = [
  ["year", /^\s*(?:(?:\/|per|an?)\s*(?:year|yr|annum)\b|annually|yearly|p\.?a\.?(?![a-z]))/i],
  ["month", /^\s*(?:(?:\/|per|an?)\s*(?:month|mo)\b|monthly)/i],
  ["week", /^\s*(?:(?:\/|per|an?)\s*(?:week|wk)\b|weekly)/i],
  ["day", /^\s*(?:(?:\/|per|an?)\s*day\b|daily)/i],
  ["hour", /^\s*(?:(?:\/|per|an?)\s*(?:hour|hr)\b|hourly)/i],
];
const amount = (s: string) => Number(s.replace(/,/g, ""));

function extractSalary(jd: string): Salary | null {
  for (const m of jd.matchAll(LAKH_RE)) {
    // "10 lakh users" isn't pay: need LPA, a currency, or a pay word before it.
    const before = jd.slice(Math.max(0, m.index - 60), m.index);
    if (!/lpa/i.test(m[4]) && !m[1] && !PAY_WORD.test(before)) continue;
    return {
      min: Math.round(Number(m[2]) * 100000),
      max: m[3] ? Math.round(Number(m[3]) * 100000) : null,
      currency: "INR",
      period: "year",
    };
  }
  for (const m of jd.matchAll(SALARY_RE)) {
    const tail = jd.slice(m.index + m[0].length, m.index + m[0].length + 30);
    const before = jd.slice(Math.max(0, m.index - 60), m.index);
    if (NOT_PAY_AFTER.test(tail) || NOT_PAY.test(before)) continue; // funding, bonus, scale
    const k2 = !!m[6];
    let min = amount(m[2]) * (m[3] || (k2 && amount(m[2]) < 1000) ? 1000 : 1);
    let max = m[5] ? amount(m[5]) * (k2 ? 1000 : 1) : null;
    if (max !== null && max < min) [min, max] = [max, min];
    const period = PERIODS.find(([, re]) => re.test(tail))?.[0] ?? null;
    // Without a stated period, only an amount introduced as pay counts.
    if (!period && !PAY_WORD.test(before)) continue;
    return { min, max, currency: CURRENCIES[m[1]] ?? "USD", period };
  }
  return null;
}

/* ---------------- work mode + location ---------------- */

const MODE_WORDS: [WorkMode, RegExp][] = [
  ["hybrid", /\bhybrid\b/i],
  ["remote", /\bremote\b|\bwork from home\b|\bwfh\b/i],
  ["onsite", /\bon[- ]?site\b|\bin[- ]office\b/i],
];
const HYBRID = /\bhybrid\b(?!\s*(?:cloud|apps?|mobile|infrastructure|architecture|vehicles?|model)\b)/i;
const NO_REMOTE = /\b(?:not|no|non)[- ](?:a\s+)?remote\b|\bremote\s+(?:work\s+)?(?:is\s+)?not\s+(?:available|possible|offered|an option)/i;
// In free text "remote" must describe the job itself: "remote teams" doesn't.
const REMOTE_JOB =
  /\b(?:fully|100%|completely)\s+remote\b|\bremote[- ](?:first|friendly|role|position|job|opportunity|eligible|only)\b|\b(?:role|position|job|this)\s+is\s+(?:fully\s+)?remote\b|\bwork from home\b|\bwfh\b|\bremote\s*\([^)]{1,30}\)|^\s*remote\b(?!\s+teams?)/im;
const ONSITE = /\bon[- ]?site\b|\bin[- ]office\b|\bwork from (?:the |our )?office\b|\bwfo\b/i;
const LOCATION_LABEL = /\blocations?\s*:\s*([^\n]+)/i;

function extractWorkMode(jd: string): WorkMode | null {
  const label =
    jd.match(/\b(?:work(?:place)?\s*(?:type|mode|model|arrangement)|location\s*type|remote\s*status)\s*:\s*([^\n.]+)/i)?.[1] ??
    jd.match(LOCATION_LABEL)?.[1];
  const fromLabel = label && MODE_WORDS.find(([, re]) => re.test(label))?.[0];
  if (fromLabel) return fromLabel;
  if (HYBRID.test(jd)) return "hybrid";
  const noRemote = NO_REMOTE.test(jd);
  if (!noRemote && REMOTE_JOB.test(jd)) return "remote";
  return noRemote || ONSITE.test(jd) ? "onsite" : null;
}

function extractLocation(jd: string): string | null {
  const raw =
    jd.match(LOCATION_LABEL)?.[1] ?? jd.match(/\b[Bb]ased (?:in|out of)\s+([A-Z][^.\n;]{1,60})/)?.[1];
  if (!raw) return null;
  const cleaned = raw
    // "Austin, TX — hybrid, 3 days in office" / "Austin | Remote": the place comes first.
    .split(/\s[—–-]\s|[|(·]/)[0]
    .replace(/\b(?:remote|hybrid|on[- ]?site|in[- ]office|in[- ]person)\b/gi, " ")
    .replace(/\b\d{5}(?:-\d{4})?\b/g, " ") // ZIP codes
    .replace(/\s+/g, " ")
    .replace(/^\s*in\s+/i, "")
    .replace(/^[\s,;:/-]+|[\s,;:/-]+$|\s+(?:or|and)$/gi, "")
    .trim();
  return cleaned ? cleaned.slice(0, 80) : null;
}

/* ---------------- public API ---------------- */

export function extractRequirements(text: string): JobRequirements {
  const jd = text.slice(0, 12_000); // same cap as /api/optimize; keeps the regexes cheap
  const years = extractYears(jd);
  return {
    yearsMin: years?.min ?? null,
    yearsMax: years?.max ?? null,
    seniority: extractSeniority(jd),
    salary: extractSalary(jd),
    workMode: extractWorkMode(jd),
    location: extractLocation(jd),
  };
}

// A country alone ("Location: United States") says nothing about commuting.
const COUNTRIES = new Set([
  "united states", "usa", "us", "u.s.", "united kingdom", "uk", "india", "canada",
  "germany", "france", "spain", "italy", "netherlands", "ireland", "australia",
  "new zealand", "singapore", "united arab emirates", "uae", "sweden", "switzerland",
  "poland", "portugal", "brazil", "mexico", "japan", "europe", "emea", "apac", "latam",
  "anywhere", "worldwide", "global",
]);

export interface RequirementsComparison {
  years: { have: number | null; status: "meets" | "short" | "unknown" };
  location: { have: string | null; status: "ok" | "differs" | "unknown" };
}

export function compareRequirements(
  req: JobRequirements,
  resume: Resume,
  now = new Date().getFullYear(),
): RequirementsComparison {
  const dated = resume.experience.some((e) => /\b(19|20)\d{2}\b/.test(e.startDate));
  const have = dated ? experienceYears(resume, now) : null;
  const years: RequirementsComparison["years"] = {
    have,
    status: req.yearsMin === null || have === null ? "unknown" : have >= req.yearsMin ? "meets" : "short",
  };

  const home = resume.contact.location.trim() || null;
  let status: RequirementsComparison["location"]["status"] = "unknown";
  if (req.workMode === "remote") status = "ok"; // no move needed
  else if (req.location && home) {
    const cities = req.location
      .split(/[;/|]|\bor\b|\band\b/i)
      .map((s) => s.split(",")[0].trim().toLowerCase())
      .filter((c) => c.length > 1 && !COUNTRIES.has(c))
      // Whole words only ("la" must not match "Dallas"), Unicode-aware ("Malmö").
      .map(
        (c) =>
          new RegExp(`(?<![\\p{L}\\p{N}])${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu"),
      );
    if (cities.length) status = cities.some((re) => re.test(home)) ? "ok" : "differs";
  }
  return { years, location: { have: home, status } };
}
