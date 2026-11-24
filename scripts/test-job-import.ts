// Verifies: job import link parsing (only exact Greenhouse/Lever/Ashby hosts;
// look-alike and internal hosts rejected), the fixed API URL (SSRF-safe),
// payload normalisation + HTML-to-text, error mapping, and the live route's
// validation. A real import against the public APIs runs when the network is
// reachable (set REQUIRE_NETWORK=1 to make that mandatory).
import {
  apiUrl, htmlToText, importJob, JobImportError, jobToDescription, normalize, parseJobUrl,
} from "../src/lib/jobs/import";
import { extractRequirements } from "../src/lib/jd/requirements";

let n = 0;
function assert(c: unknown, m: string): asserts c {
  n++;
  if (!c) { console.error("FAIL:", m); process.exit(1); }
}

// 1. Link parsing.
const GH = "https://job-boards.greenhouse.io/gitlab/jobs/8638232002";
const LV = "https://jobs.lever.co/palantir/6ed76ce8-4156-4b60-b120-403538bd66cd";
const AS = "https://jobs.ashbyhq.com/ramp/34413f8d-26bf-4bbc-8ade-eb309a0e2245";
assert(JSON.stringify(parseJobUrl(GH)) === '{"source":"greenhouse","board":"gitlab","id":"8638232002"}', "greenhouse link");
assert(parseJobUrl("https://boards.greenhouse.io/gitlab/jobs/123?gh_src=x")?.id === "123", "legacy greenhouse host + query");
assert(parseJobUrl("https://boards.greenhouse.io/embed/job_app?for=acme&token=1&gh_jid=55")?.board === "acme", "greenhouse embed link");
assert(parseJobUrl(LV)?.source === "lever" && parseJobUrl(`${LV}/apply`)?.id === "6ed76ce8-4156-4b60-b120-403538bd66cd", "lever link + /apply");
assert(parseJobUrl("https://jobs.eu.lever.co/acme/6ed76ce8-4156-4b60-b120-403538bd66cd")?.eu === true, "lever EU");
assert(parseJobUrl(AS)?.source === "ashby" && parseJobUrl(`${AS}/application`)?.board === "ramp", "ashby link + /application");
for (const bad of [
  "https://evil.com/gitlab/jobs/1",
  "https://boards.greenhouse.io.evil.com/gitlab/jobs/1",
  "https://evilgreenhouse.io/gitlab/jobs/1",
  "https://jobs.lever.co.attacker.net/x/6ed76ce8-4156-4b60-b120-403538bd66cd",
  "http://169.254.169.254/latest/meta-data",
  "http://localhost:3000/api/health",
  "file:///etc/passwd",
  "javascript:alert(1)",
  "https://job-boards.greenhouse.io/gitlab/jobs/abc",
  "https://jobs.lever.co/palantir/not-a-uuid",
  "https://jobs.ashbyhq.com/ramp",
  "https://user:pw@jobs.lever.co@evil.com/x/6ed76ce8-4156-4b60-b120-403538bd66cd",
  "not a url",
  "",
]) assert(parseJobUrl(bad) === null, `rejects ${bad}`);

// 2. API URL is always a fixed host.
for (const u of [GH, LV, AS, "https://jobs.eu.lever.co/acme/6ed76ce8-4156-4b60-b120-403538bd66cd"]) {
  const host = new URL(apiUrl(parseJobUrl(u)!)).host;
  assert(["boards-api.greenhouse.io", "api.lever.co", "api.eu.lever.co", "api.ashbyhq.com"].includes(host), `fixed api host: ${host}`);
}

// 3. HTML to text.
const html = "<div><h2>About</h2><p>We&rsquo;re hiring &amp; growing.</p><ul><li>React</li><li>Go &lt;3</li></ul><script>alert(1)</script><p>Pay: $150,000&nbsp;-&nbsp;$185,000</p></div>";
const txt = htmlToText(html);
assert(txt === "About\n\nWe’re hiring & growing.\n\n- React\n- Go <3\n\nPay: $150,000 - $185,000", `html to text: ${JSON.stringify(txt)}`);
assert(!htmlToText("<img src=x onerror=alert(1)>hi").includes("<img"), "tags stripped");

// 4. Normalisation per source.
const gh = normalize(parseJobUrl(GH)!, {
  title: "Senior Frontend Engineer", company_name: "GitLab", location: { name: "Remote, United States" },
  content: "&lt;p&gt;5+ years of experience with React &amp;amp; TypeScript.&lt;/p&gt;",
});
assert(gh.title === "Senior Frontend Engineer" && gh.company === "GitLab" && gh.text === "5+ years of experience with React & TypeScript.", `greenhouse: ${JSON.stringify(gh)}`);
const lv = normalize(parseJobUrl(LV)!, {
  text: "Backend Engineer", descriptionPlain: "Build APIs.", additionalPlain: "Equal opportunity.",
  lists: [{ text: "Requirements", content: "<li>Go</li><li>Kafka</li>" }],
  categories: { location: "Austin, TX", commitment: "Full-time" }, workplaceType: "hybrid",
});
assert(lv.company === "Palantir" && lv.location === "Austin, TX · Hybrid" && lv.text === "Build APIs.\n\nRequirements\n- Go\n- Kafka\n\nEqual opportunity.", `lever: ${JSON.stringify(lv)}`);
const asRef = parseJobUrl(AS)!;
const ashbyBoard = { jobs: [
  { id: "other", title: "Other" },
  { id: asRef.id.toUpperCase(), title: "Data Engineer", location: "New York, NY", workplaceType: "Remote", descriptionPlain: "Spark and Airflow.", compensation: { compensationTierSummary: "$200K – $250K" } },
] };
const as = normalize(asRef, ashbyBoard);
assert(as.title === "Data Engineer" && as.location === "New York, NY · Remote" && as.text.endsWith("Compensation: $200K – $250K"), `ashby: ${JSON.stringify(as)}`);
try { normalize(asRef, { jobs: [] }); assert(false, "ashby missing job should throw"); }
catch (e) { assert(e instanceof JobImportError && e.status === 404, "ashby missing job -> 404"); }
try { normalize(parseJobUrl(GH)!, { title: 5 }); assert(false, "bad payload should throw"); }
catch (e) { assert(e instanceof JobImportError && e.status === 502, "bad payload -> 502"); }

// 5. The description feeds the requirements check (title line first).
const desc = jobToDescription({ ...gh, text: "5+ years of experience with React.\nCompensation: $150,000 - $185,000 per year" });
assert(desc.startsWith("Senior Frontend Engineer\nCompany: GitLab\nLocation: Remote, United States\n\n"), `description head: ${desc.slice(0, 80)}`);
const req = extractRequirements(desc);
assert(req.yearsMin === 5 && req.seniority === "Senior" && req.workMode === "remote", `requirements from import: ${JSON.stringify(req)}`);
const hy = extractRequirements(jobToDescription({ ...lv, title: "Backend Engineer" }));
assert(hy.workMode === "hybrid" && hy.location === "Austin, TX", `lever location/mode read: ${JSON.stringify(hy)}`);

async function main() {
// 6. importJob with a fake fetch: fixed URL, no redirects, error mapping.
const fake = (status: number, body: unknown, seen?: { url?: string; init?: RequestInit }): typeof fetch =>
  (async (url: string, init?: RequestInit) => {
    if (seen) { seen.url = url; seen.init = init; }
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
const seen: { url?: string; init?: RequestInit } = {};
const ok = await importJob(parseJobUrl(GH)!, fake(200, { title: "T", content: "&lt;p&gt;Body&lt;/p&gt;" }, seen));
assert(ok.text === "Body" && seen.url === "https://boards-api.greenhouse.io/v1/boards/gitlab/jobs/8638232002" && seen.init?.redirect === "error", "fetches the fixed URL with redirects refused");
const expectErr = async (f: typeof fetch, status: number, why: string) => {
  try { await importJob(parseJobUrl(GH)!, f); assert(false, `${why}: should throw`); }
  catch (e) { assert(e instanceof JobImportError && e.status === status, `${why}: ${e}`); }
};
await expectErr(fake(404, "Not Found"), 404, "upstream 404");
await expectErr(fake(500, "x"), 502, "upstream 500");
await expectErr(fake(200, "<html>not json"), 502, "non-JSON body");
await expectErr(fake(200, { title: "T", content: "" }), 422, "empty description");
await expectErr((async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch, 502, "network error");
await expectErr(fake(200, "x".repeat(5 * 1024 * 1024 + 1)), 502, "oversized body");

// 7. Live route: validation and rejection paths (no external call needed).
const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
try {
  const post = (body: unknown) => fetch(`${base}/api/import-job`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const r1 = await post({ url: "http://169.254.169.254/latest/meta-data" });
  assert(r1.status === 400 && /Greenhouse, Lever and Ashby/.test((await r1.json()).error), "route rejects non-ATS link");
  assert((await post({})).status === 400, "route rejects missing url");
  assert((await post({ url: "x".repeat(2001) })).status === 400, "route rejects oversized url");
  console.log("live route OK");
} catch (e) {
  if (process.env.REQUIRE_LIVE) throw e;
  console.log("live route skipped (no server)");
}

// 8. Real import from the public APIs, when the network is reachable.
try {
  const list = (await (await fetch("https://boards-api.greenhouse.io/v1/boards/gitlab/jobs", { signal: AbortSignal.timeout(10_000) })).json()) as { jobs: { absolute_url: string }[] };
  const real = await importJob(parseJobUrl(list.jobs[0].absolute_url)!);
  assert(real.title && real.text.length > 200 && !/<[a-z]/i.test(real.text), `real greenhouse import: ${real.title}`);
  console.log(`real import OK: "${real.title}" (${real.text.length} chars)`);
} catch (e) {
  if (process.env.REQUIRE_NETWORK) throw e;
  console.log("real import skipped (no network)");
}

console.log(`ALL JOB IMPORT TESTS PASSED (${n} assertions)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
