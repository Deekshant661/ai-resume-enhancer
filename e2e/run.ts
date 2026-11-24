// End-to-end run in a real browser: generates a real PDF and DOCX resume,
// starts `next start` with LLM_PROVIDER=mock on a free port (needs a prior
// `npm run build`; or set E2E_BASE_URL to use a running server), drives the
// whole flow with playwright-cli (e2e/flow.js) at desktop/light and
// mobile/dark, then re-opens the exported files with the app's own parsers.
//
//   npx tsx e2e/run.ts        (requires the global @playwright/cli)
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { Document, Packer, Paragraph } from "docx";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { extractResumeText } from "../src/lib/parse";
import { parseProject } from "../src/lib/project";

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "e2e", ".out");

const resumeLines = (start: string) => [
  "Jane Doe | Austin, TX | jane.doe@example.com | (512) 555-0134",
  "Summary",
  "Frontend engineer who builds fast, accessible React applications",
  "Experience",
  `Frontend Engineer, Acme Corp | ${start} - Present`,
  "- Built a React and TypeScript design system used by 6 product teams",
  "- Cut page load time 35% by moving rendering to Next.js",
  "- Added CI/CD checks on AWS that caught regressions before release",
  "Education",
  "B.S. Computer Science, University of Texas at Austin, 2018",
  "Skills: React, TypeScript, JavaScript, Next.js, Node.js, AWS, CI/CD, Jest",
];

const JD = `Senior Frontend Engineer
Acme Corp · Austin, TX (Hybrid)
About the job
We're a Series B fintech that raised $40M. You'll build our React and TypeScript web app.
- 5+ years of professional experience building web applications
- Strong experience with React, TypeScript, Next.js and Node.js
- Experience with AWS, CI/CD and automated testing (Jest, Playwright)
Nice to have: 2+ years of experience leading a team
Compensation: $150,000 - $185,000 per year + equity
Location: Austin, TX — hybrid, 3 days a week in office`;

async function makePdf(file: string, start: string) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  resumeLines(start).forEach((line, i) =>
    page.drawText(line, { x: 50, y: 740 - i * 18, size: 11, font }),
  );
  fs.writeFileSync(file, await doc.save());
}

async function makeDocx(file: string, start: string) {
  const doc = new Document({
    sections: [{ children: resumeLines(start).map((t) => new Paragraph(t)) }],
  });
  fs.writeFileSync(file, await Packer.toBuffer(doc));
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer().listen(0, () => {
      const { port } = srv.address() as net.AddressInfo;
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

async function startServer(): Promise<{ base: string; proc?: ChildProcess }> {
  if (process.env.E2E_BASE_URL) return { base: process.env.E2E_BASE_URL };
  const port = await freePort();
  const proc = spawn(
    process.execPath,
    [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "--port", String(port)],
    { cwd: ROOT, env: { ...process.env, LLM_PROVIDER: "mock" }, stdio: "ignore" },
  );
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) return { base, proc };
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  proc.kill();
  throw new Error("server did not start (did you run `npm run build`?)");
}

const cli = (session: string, ...args: string[]) =>
  execFileSync("playwright-cli", [`-s=${session}`, ...args], {
    cwd: ROOT,
    encoding: "utf8",
    shell: process.platform === "win32",
    maxBuffer: 16 * 1024 * 1024,
  });

interface Scenario {
  name: string;
  file: string;
  width: number;
  height: number;
  dark: boolean;
  record?: boolean;
  paper: "letter" | "a4";
  expectRequirements: string[];
}

// A live Greenhouse posting for the import step (picked now, since postings close).
// Empty when offline: the flow then checks only the refusal path.
let liveJob: { importUrl?: string; importTitle?: string } = {};
async function pickLiveJob() {
  try {
    const res = await fetch("https://boards-api.greenhouse.io/v1/boards/gitlab/jobs", { signal: AbortSignal.timeout(10_000) });
    const { jobs } = (await res.json()) as { jobs: { absolute_url: string; title: string }[] };
    liveJob = { importUrl: jobs[0].absolute_url, importTitle: jobs[0].title.replace(/\s+/g, " ").trim() };
  } catch {
    console.log("offline: skipping the live job import step");
  }
}

async function runScenario(base: string, s: Scenario): Promise<string[]> {
  const session = `e2e-${s.name}`;
  const flow = fs
    .readFileSync(path.join(ROOT, "e2e", "flow.js"), "utf8")
    .replace("__CONFIG__", () => JSON.stringify({ ...s, base, out: OUT.replace(/\\/g, "/"), jd: JD, ...liveJob, badProject: path.join(OUT, "not-a-project.json").replace(/\\/g, "/") }));
  const flowFile = path.join(OUT, `${s.name}-flow.js`);
  fs.writeFileSync(flowFile, flow);

  const problems: string[] = [];
  try {
    cli(session, "open", "about:blank");
    cli(session, "resize", String(s.width), String(s.height));
    if (s.record) cli(session, "video-start", path.join(OUT, `${s.name}.webm`), `--size=${s.width}x${s.height}`);
    const out = cli(session, "run-code", `--filename=${flowFile}`);
    const json = out.match(/"\{\\?"failures[\s\S]*?\}"/)?.[0] ?? out.match(/\{"failures"[\s\S]*?\]\}/)?.[0];
    if (!json) throw new Error(`flow failed:\n${out.slice(0, 3000)}`);
    const parsed = JSON.parse(json.startsWith('"') ? JSON.parse(json) : json) as {
      failures: string[];
      errors: string[];
    };
    problems.push(...parsed.failures, ...parsed.errors.map((e) => `console error: ${e}`));
  } catch (e) {
    const err = e as { stdout?: string; message?: string };
    problems.push((err.stdout || err.message || String(e)).slice(0, 3000));
  } finally {
    if (s.record) try { cli(session, "video-stop"); } catch {}
    try { cli(session, "close"); } catch {}
  }

  // Re-open both exports with the app's own extractors.
  for (const [ext, mime] of [
    ["pdf", "application/pdf"],
    ["docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  ] as const) {
    const file = path.join(OUT, `${s.name}-export.${ext}`);
    if (!fs.existsSync(file)) { problems.push(`no ${ext} export saved`); continue; }
    const text = await extractResumeText({ buffer: fs.readFileSync(file), mime, filename: file });
    if (!text.includes("Jane Doe")) problems.push(`${ext} export lacks the candidate name`);
    if (/\[[^\]]*\]/.test(text)) problems.push(`${ext} export contains a raw [placeholder]`);
    if (ext === "pdf") {
      const doc = await PDFDocument.load(fs.readFileSync(file));
      const pages = doc.getPageCount();
      if (pages !== 1) problems.push(`pdf export is ${pages} pages, expected 1`);
      const { width, height } = doc.getPage(0).getSize();
      const want = s.paper === "a4" ? [595, 842] : [612, 792];
      if (Math.round(width) !== want[0] || Math.round(height) !== want[1])
        problems.push(`pdf export is ${width}x${height}pt, expected ${s.paper}`);
    }
  }
  // The saved project must open cleanly and never contain the run token.
  const projFile = path.join(OUT, `${s.name}-project.json`);
  if (!fs.existsSync(projFile)) problems.push("no project file saved");
  else {
    const text = fs.readFileSync(projFile, "utf8");
    const opened = parseProject(text);
    if (!opened.ok) problems.push(`saved project does not open: ${opened.error}`);
    if (/runToken/.test(text)) problems.push("saved project contains the run token");
  }
  return problems;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) fs.rmSync(path.join(OUT, f), { recursive: true, force: true });
  const year = new Date().getFullYear();
  const pdf = path.join(OUT, "resume.pdf");
  const docx = path.join(OUT, "resume.docx");
  await makePdf(pdf, `Jan ${year - 4}`);
  await makeDocx(docx, `Mar ${year - 7}`);
  fs.writeFileSync(path.join(OUT, "not-a-project.json"), JSON.stringify({ hello: "world" }));

  const common = ["5+ years", "Senior", "$150,000 – $185,000 per year", "Hybrid", "Austin, TX", "Same area"];
  const scenarios: Scenario[] = [
    {
      name: "pdf-desktop-light", file: pdf, width: 1280, height: 900, dark: false,
      record: process.env.E2E_RECORD === "1", // captioned video: E2E_RECORD=1
      paper: "a4",
      expectRequirements: [...common, "4 years from your dates", "Short by 1 year"],
    },
    {
      name: "docx-mobile-dark", file: docx, width: 390, height: 844, dark: true, paper: "letter",
      expectRequirements: [...common, "7 years from your dates", "Meets it"],
    },
  ];

  await pickLiveJob();
  const { base, proc } = await startServer();
  let failed = false;
  try {
    for (const s of scenarios) {
      const problems = await runScenario(base, { ...s, file: s.file.replace(/\\/g, "/") });
      console.log(problems.length ? `FAIL ${s.name}:\n  - ${problems.join("\n  - ")}` : `ok ${s.name}`);
      failed ||= problems.length > 0;
    }
  } finally {
    proc?.kill();
  }
  console.log(failed ? "E2E FAILED" : `E2E PASSED (screenshots in ${OUT})`);
  process.exit(failed ? 1 : 0);
}

void main();
