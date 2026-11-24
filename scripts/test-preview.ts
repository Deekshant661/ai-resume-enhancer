// Verifies the WYSIWYG preview cannot drift from the export: both consume
// buildLayout(), so the preview's lines must equal the PDF's drawn lines.
import JSZip from "jszip"; // transitive dep of docx/mammoth; reads the DOCX page size
import { PDFDocument } from "pdf-lib";
import { resumeToDocx } from "../src/lib/export/docx";
import { resumeToPdf } from "../src/lib/export/pdf";
import {
  BASELINE_STYLE,
  buildLayout,
  fitToOnePage,
  loadFonts,
  PAPER,
  PAPERS,
  usableHeightPt,
} from "../src/lib/layout/fit";
import { extractResumeText } from "../src/lib/parse";
import type { Resume } from "../src/lib/schema";

const resume: Resume = {
  contact: {
    name: "Jane Doe",
    email: "jane.doe@example.com",
    phone: "555-123-4567",
    location: "San Francisco, CA",
    linkedin: "linkedin.com/in/janedoe",
    website: "",
  },
  summary:
    "Senior engineer with 8 years of experience building web platforms, leading teams, and improving throughput by 25% year over year.",
  experience: [
    {
      company: "Acme Corp",
      title: "Senior Software Engineer",
      location: "SF",
      startDate: "2019",
      endDate: "Present",
      bullets: [
        "Led a cross-functional team of 5 engineers shipping React features used by 500 customers.",
        "Cut deployment time 30% by rebuilding the CI pipeline with parallel test shards.",
      ],
    },
    {
      company: "Beta Inc",
      title: "Software Engineer",
      location: "Oakland",
      startDate: "2016",
      endDate: "2019",
      bullets: ["Built REST APIs in Node.js handling 10K requests per minute."],
    },
  ],
  education: [
    {
      institution: "State University",
      degree: "B.S.",
      field: "Computer Science",
      startDate: "2011",
      endDate: "2015",
      details: [],
    },
  ],
  skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "AWS", "Docker"],
  projects: [],
  certifications: [],
};

const SECTION_ORDER = ["summary", "experience", "education", "skills", "projects", "certifications"];

async function main() {
  const fonts = await loadFonts();

  /* 1. The preview's data source (buildLayout) equals the PDF's drawn lines,
        line for line, for both baseline and fitted styles. */
  const A4 = { ...BASELINE_STYLE, paper: "a4" as const };
  for (const [label, style] of [
    ["baseline", BASELINE_STYLE],
    ["fitted", (await fitToOnePage(resume, [], SECTION_ORDER)).style],
    ["a4 baseline", A4],
    ["a4 fitted", (await fitToOnePage(resume, [], SECTION_ORDER, "a4")).style],
  ] as const) {
    const layout = buildLayout(resume, style, fonts, SECTION_ORDER);
    const previewLines = layout.items
      .filter((i) => i.kind === "text")
      .map((i) => i.text.trim())
      .filter(Boolean);

    const pdf = await resumeToPdf(resume, style, SECTION_ORDER);
    const pdfText = await extractResumeText({
      buffer: pdf,
      mime: "application/pdf",
      filename: "x.pdf",
    });
    const normalize = (s: string) => s.replace(/\s+/g, " ").trim();
    const joinedPreview = normalize(previewLines.join(" "));
    const joinedPdf = normalize(pdfText);
    if (joinedPreview !== joinedPdf) {
      console.error("PREVIEW:", joinedPreview.slice(0, 300));
      console.error("PDF:    ", joinedPdf.slice(0, 300));
      throw new Error(`${label}: preview text != exported PDF text`);
    }
    console.log(`${label}: preview lines == exported PDF text (${previewLines.length} lines)`);
  }

  /* 2. Source tags cover every editable line (preview editing depends on them). */
  const layout = buildLayout(resume, BASELINE_STYLE, fonts, SECTION_ORDER);
  const untagged = layout.items.filter((i) => i.kind === "text" && !i.source);
  if (untagged.length > 0)
    throw new Error(`untagged layout lines: ${untagged.map((i) => i.text).join(" | ")}`);
  const bulletTags = layout.items.filter((i) => /experience\.\d+\.bullets\.\d+/.test(i.source ?? ""));
  if (bulletTags.length < 3) throw new Error("bullet source tags missing");
  console.log("all layout lines carry source tags for in-place editing");

  /* 3. The page-boundary math the preview draws matches the fit engine's
        verdict: fits ⇔ measured height ≤ usable height ⇔ PDF is 1 page. */
  for (const paper of PAPERS) {
    const fit = await fitToOnePage(resume, [], SECTION_ORDER, paper);
    const measured = buildLayout(fit.resume, fit.style, fonts, SECTION_ORDER).totalHeightPt;
    const overflowsInPreview = measured > usableHeightPt(fit.style);
    const doc = await PDFDocument.load(await resumeToPdf(fit.resume, fit.style, SECTION_ORDER));
    const pages = doc.getPageCount();
    if (fit.style.paper !== paper) throw new Error(`${paper}: fit cascade changed the paper`);
    if (fit.fitsOnePage !== !overflowsInPreview)
      throw new Error(`${paper}: badge and preview boundary disagree`);
    if (fit.fitsOnePage !== (pages === 1))
      throw new Error(`${paper}: badge and actual PDF page count disagree`);
    const { width, height } = doc.getPage(0).getSize();
    if (Math.abs(width - PAPER[paper].widthPt) > 0.01 || Math.abs(height - PAPER[paper].heightPt) > 0.01)
      throw new Error(`${paper}: PDF page is ${width}x${height}`);
    console.log(`${paper}: fit badge == preview boundary == PDF page count (${pages} page, ${width.toFixed(0)}x${height.toFixed(0)}pt)`);
  }

  /* 4. DOCX declares the same page size (twips) for both papers. */
  for (const paper of PAPERS) {
    const docx = await resumeToDocx(resume, { ...BASELINE_STYLE, paper }, SECTION_ORDER);
    const xml = await (await JSZip.loadAsync(docx)).file("word/document.xml")!.async("string");
    const size = xml.match(/<w:pgSz [^>]*w:w="(\d+)"[^>]*w:h="(\d+)"/);
    const want = [PAPER[paper].widthPt, PAPER[paper].heightPt].map((pt) => Math.round(pt * 20));
    if (!size || +size[1] !== want[0] || +size[2] !== want[1])
      throw new Error(`${paper}: DOCX page size ${size?.slice(1)} != ${want}`);
    console.log(`${paper}: DOCX page size ${want.join("x")} twips`);
  }

  console.log("ALL PREVIEW TESTS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
