// Phase 10 verification: one-page auto-fit engine.
import { PDFDocument } from "pdf-lib";
import { resumeToDocx } from "../src/lib/export/docx";
import { resumeToPdf } from "../src/lib/export/pdf";
import {
  BASELINE_STYLE,
  fitToOnePage,
  loadFonts,
  measureHeightPt,
  usableHeightPt,
} from "../src/lib/layout/fit";
import type { BulletMeta, Resume } from "../src/lib/schema";

const contact = {
  name: "Jane Doe",
  email: "jane.doe@example.com",
  phone: "555-123-4567",
  location: "San Francisco, CA",
  linkedin: "linkedin.com/in/janedoe",
  website: "",
};

function bullets(prefix: string, n: number, words = 24): string[] {
  return Array.from({ length: n }, (_, i) => {
    const filler = Array.from(
      { length: words },
      (_, w) => `word${(i * words + w) % 17}`,
    ).join(" ");
    return `${prefix} ${i + 1}: delivered measurable outcomes across the platform by ${filler}.`;
  });
}

function makeLongResume(): { resume: Resume; meta: BulletMeta[] } {
  const resume: Resume = {
    contact,
    summary:
      "Seasoned engineer with a very long professional summary that spans several lines and describes many years of accomplishments across backend systems, frontend interfaces, infrastructure, mentoring, and cross-functional leadership. References available on request.",
    experience: [
      {
        company: "Acme Corp",
        title: "Senior Software Engineer",
        location: "San Francisco",
        startDate: "2021",
        endDate: "Present",
        bullets: bullets("Led critical initiative", 5),
      },
      {
        company: "Beta Inc",
        title: "Software Engineer",
        location: "Oakland",
        startDate: "2018",
        endDate: "2021",
        bullets: bullets("Built feature", 5),
      },
      {
        company: "Gamma LLC",
        title: "Junior Developer",
        location: "San Jose",
        startDate: "2015",
        endDate: "2018",
        bullets: bullets("Maintained system", 5),
      },
      {
        company: "Delta Startup",
        title: "Intern",
        location: "Palo Alto",
        startDate: "2014",
        endDate: "2015",
        bullets: bullets("Assisted with task", 4),
      },
    ],
    education: [
      {
        institution: "State University",
        degree: "B.S.",
        field: "Computer Science",
        startDate: "2010",
        endDate: "2014",
        details: ["Graduated with honors and completed a senior capstone project."],
      },
    ],
    skills: [
      "TypeScript", "JavaScript", "React", "Node.js", "NestJS", "PostgreSQL",
      "Redis", "Docker", "Kubernetes", "AWS", "GraphQL", "REST", "Jest",
      "CI/CD", "Terraform", "Python", "Go", "RabbitMQ", "Kafka", "MongoDB",
    ],
    projects: [
      {
        name: "Side Project",
        description: "An open source tool with a fairly long description of what it does and why.",
        technologies: ["Rust", "WASM"],
        bullets: bullets("Implemented module", 3),
        url: "",
      },
    ],
    certifications: [
      { name: "AWS Solutions Architect", issuer: "AWS", date: "2022" },
    ],
  };

  const meta: BulletMeta[] = [];
  const addMeta = (texts: string[], base: number) =>
    texts.forEach((text, i) =>
      meta.push({
        text,
        // First bullet of each group is most relevant; Acme bullet 1 is JD-critical.
        relevanceScore: Math.max(0.1, Math.min(0.95, base - i * 0.12)),
        condensedVersion: text.split(/\s+/).slice(0, 8).join(" "),
      }),
    );
  addMeta(resume.experience[0].bullets, 0.92);
  addMeta(resume.experience[1].bullets, 0.62);
  addMeta(resume.experience[2].bullets, 0.45);
  addMeta(resume.experience[3].bullets, 0.3);
  addMeta(resume.projects[0].bullets, 0.35);
  return { resume, meta };
}

function makeShortResume(): Resume {
  return {
    contact,
    summary: "Engineer with 8 years of React and TypeScript experience.",
    experience: [
      {
        company: "Acme Corp",
        title: "Senior Software Engineer",
        location: "SF",
        startDate: "2019",
        endDate: "Present",
        bullets: [
          "Led a team of 5 engineers shipping React features.",
          "Cut page load time 40% through code splitting.",
        ],
      },
    ],
    education: [
      {
        institution: "State University",
        degree: "B.S.",
        field: "CS",
        startDate: "2011",
        endDate: "2015",
        details: [],
      },
    ],
    skills: ["TypeScript", "React", "Node.js"],
    projects: [],
    certifications: [],
  };
}

async function pageCount(pdf: Buffer): Promise<number> {
  return (await PDFDocument.load(pdf)).getPageCount();
}

async function main() {
  const fonts = await loadFonts();

  /* 1. Too-long resume: cascade triggers and result fits one page. */
  const { resume: longResume, meta } = makeLongResume();
  const baselineHeight = measureHeightPt(longResume, BASELINE_STYLE, fonts);
  if (baselineHeight <= usableHeightPt(BASELINE_STYLE))
    throw new Error("test setup broken: long resume should overflow at baseline");

  const fit = await fitToOnePage(longResume, meta);
  console.log(
    `long resume: ${Math.round(baselineHeight)}pt -> ${Math.round(fit.totalHeightPt)}pt`,
    `(usable ${Math.round(fit.usableHeightPt)}pt)`,
  );
  console.log("adjustments:", fit.adjustmentsApplied.join(" | "));
  if (!fit.fitsOnePage) throw new Error("long resume should fit after cascade");
  if (fit.totalHeightPt > fit.usableHeightPt) throw new Error("height exceeds one page");
  if (fit.adjustmentsApplied.length === 0) throw new Error("cascade should have run");

  // Hard floors respected.
  if (fit.style.bodyPt < 10) throw new Error("body font below 10pt floor");
  if (fit.style.marginIn < 0.5) throw new Error("margins below 0.5in floor");

  // Never-touch guarantees: most recent role still present; its JD-critical
  // first bullet (relevance 0.92) never condensed or dropped.
  const acme = fit.resume.experience.find((e) => e.company === "Acme Corp");
  if (!acme) throw new Error("most recent role was dropped");
  if (fit.resume.experience[0].company !== "Acme Corp")
    throw new Error("most recent role no longer first");
  if (!acme.bullets.includes(longResume.experience[0].bullets[0]))
    throw new Error("JD-critical bullet was condensed or dropped");
  console.log("floors + never-touch guarantees OK");

  // The fitted resume physically renders on ONE page.
  const fittedPdf = await resumeToPdf(fit.resume, fit.style);
  const fittedPages = await pageCount(fittedPdf);
  if (fittedPages !== 1) throw new Error(`fitted PDF has ${fittedPages} pages`);
  const baselinePdf = await resumeToPdf(longResume, BASELINE_STYLE);
  if ((await pageCount(baselinePdf)) < 2)
    throw new Error("baseline render of long resume should overflow (sanity)");
  console.log("fitted PDF: 1 page (baseline was", await pageCount(baselinePdf), "pages)");

  // A4: same guarantees on the narrower, taller page; the cascade keeps the paper.
  const a4 = await fitToOnePage(longResume, meta, undefined, "a4");
  if (a4.style.paper !== "a4") throw new Error("fit cascade dropped the A4 paper");
  if (a4.fitsOnePage && (await pageCount(await resumeToPdf(a4.resume, a4.style))) !== 1)
    throw new Error("A4 fit claims one page but the PDF is longer");
  if (a4.style.bodyPt < 10 || a4.style.marginIn < 0.5) throw new Error("A4 fit crossed a floor");
  console.log(`A4 fit: fitsOnePage=${a4.fitsOnePage}, ${a4.adjustmentsApplied.length} adjustments, floors kept`);

  // DOCX renders without error at the fitted style (page fit verified via
  // the measured PDF; Calibri is narrower than the measuring font).
  const docx = await resumeToDocx(fit.resume, fit.style);
  if (docx.subarray(0, 2).toString() !== "PK") throw new Error("DOCX invalid");
  console.log("fitted DOCX generated OK");

  // Filler stripped.
  if (/references available/i.test(fit.resume.summary))
    throw new Error("'references available on request' not stripped");

  /* 2. Short resume: left untouched. */
  const short = makeShortResume();
  const shortFit = await fitToOnePage(short, []);
  if (!shortFit.fitsOnePage) throw new Error("short resume should fit");
  if (shortFit.adjustmentsApplied.length > 0 || shortFit.itemsTrimmed.length > 0)
    throw new Error("short resume should not be adjusted");
  if (JSON.stringify(shortFit.resume) !== JSON.stringify(short))
    throw new Error("short resume content was modified");
  if (JSON.stringify(shortFit.style) !== JSON.stringify(BASELINE_STYLE))
    throw new Error("short resume style should stay baseline");
  const shortPdf = await resumeToPdf(shortFit.resume, shortFit.style);
  if ((await pageCount(shortPdf)) !== 1) throw new Error("short PDF should be 1 page");
  console.log("short resume untouched, renders 1 page");

  /* 3. Impossible resume: floors hold, warning path with proposed cuts. */
  const impossible = makeLongResume().resume;
  impossible.experience = [
    {
      ...impossible.experience[0],
      bullets: bullets("Critical achievement", 40, 30),
    },
  ];
  const impossibleMeta: BulletMeta[] = impossible.experience[0].bullets.map((text) => ({
    text,
    relevanceScore: 0.95, // everything JD-critical on the only (most recent) role
    condensedVersion: "",
  }));
  const impossibleFit = await fitToOnePage(impossible, impossibleMeta);
  if (impossibleFit.fitsOnePage)
    throw new Error("impossible resume unexpectedly fit");
  if (impossibleFit.style.bodyPt < 10 || impossibleFit.style.marginIn < 0.5)
    throw new Error("floors crossed on impossible resume");
  if (!impossibleFit.itemsTrimmed.some((t) => t.startsWith("(proposed cut)")))
    throw new Error("warning path should propose cuts for user confirmation");
  if (impossibleFit.resume.experience.length !== 1)
    throw new Error("the only/most-recent role must never be dropped");
  console.log("impossible resume: floors held, warning + proposed cuts surfaced");

  console.log("ALL FIT TESTS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
