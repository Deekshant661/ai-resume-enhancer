// Phase 11 verification: edited-resume export round-trips, section reorder,
// add/delete reflected in both exporters, fit respects section order.
import { PDFDocument } from "pdf-lib";
import { resumeToDocx } from "../src/lib/export/docx";
import { resumeToPdf } from "../src/lib/export/pdf";
import {
  BASELINE_STYLE,
  DEFAULT_SECTION_ORDER,
  fitToOnePage,
  normalizeSectionOrder,
} from "../src/lib/layout/fit";
import { extractResumeText } from "../src/lib/parse";
import type { Resume } from "../src/lib/schema";

const base: Resume = {
  contact: {
    name: "Jane Doe",
    email: "jane.doe@example.com",
    phone: "555-123-4567",
    location: "San Francisco, CA",
    linkedin: "",
    website: "",
  },
  summary: "Engineer with 8 years of experience in web platforms.",
  experience: [
    {
      company: "Acme Corp",
      title: "Senior Software Engineer",
      location: "SF",
      startDate: "2019",
      endDate: "Present",
      bullets: ["Led a team of 5 engineers.", "Cut load time 40%."],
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
  skills: ["TypeScript", "React", "Node.js"],
  projects: [
    {
      name: "MARKER_PROJECT_ZED",
      description: "An open source scheduling tool.",
      technologies: ["Go"],
      bullets: ["Shipped v1 to 200 users."],
      url: "",
    },
  ],
  certifications: [],
  achievements: [],
};

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

async function pdfText(buf: Buffer): Promise<string> {
  return extractResumeText({ buffer: buf, mime: "application/pdf", filename: "x.pdf" });
}
async function docxText(buf: Buffer): Promise<string> {
  return extractResumeText({
    buffer: buf,
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    filename: "x.docx",
  });
}

async function main() {
  /* 1. Simulate user edits: change a field, add a bullet, add a skill,
        delete a bullet, add an education detail entry. */
  const edited = clone(base);
  edited.experience[0].title = "Staff Engineer EDITED_TITLE_QQ7";
  edited.experience[0].bullets.push("Mentored 3 junior engineers ADDED_BULLET_QQ8.");
  edited.experience[0].bullets = edited.experience[0].bullets.filter(
    (b) => b !== "Cut load time 40%.",
  );
  edited.skills.push("Kubernetes_ADDED_QQ9");
  edited.certifications.push({ name: "CKA ADDED_CERT_QQ10", issuer: "CNCF", date: "2024" });

  for (const [label, buf] of [
    ["PDF", await resumeToPdf(edited)],
    ["DOCX", await resumeToDocx(edited)],
  ] as const) {
    const text = label === "PDF" ? await pdfText(buf) : await docxText(buf);
    for (const needle of [
      "EDITED_TITLE_QQ7",
      "ADDED_BULLET_QQ8",
      "Kubernetes_ADDED_QQ9",
      "ADDED_CERT_QQ10",
    ]) {
      if (!text.includes(needle)) throw new Error(`${label} missing edit: ${needle}`);
    }
    if (text.includes("Cut load time 40%"))
      throw new Error(`${label} still contains the deleted bullet`);
  }
  console.log("edits round-trip through PDF and DOCX (edit/add/delete reflected)");

  /* 2. Section reorder: Projects above Experience, reflected in BOTH exports. */
  const order = ["summary", "projects", "experience", "education", "certifications", "skills"];
  const pdfReordered = await pdfText(await resumeToPdf(edited, BASELINE_STYLE, order));
  if (!(pdfReordered.indexOf("MARKER_PROJECT_ZED") < pdfReordered.indexOf("EDITED_TITLE_QQ7")))
    throw new Error("PDF: Projects should render before Experience");
  const pdfDefault = await pdfText(await resumeToPdf(edited));
  if (!(pdfDefault.indexOf("EDITED_TITLE_QQ7") < pdfDefault.indexOf("MARKER_PROJECT_ZED")))
    throw new Error("PDF default order should keep Experience before Projects");
  const docxReordered = await docxText(await resumeToDocx(edited, BASELINE_STYLE, order));
  if (!(docxReordered.indexOf("MARKER_PROJECT_ZED") < docxReordered.indexOf("EDITED_TITLE_QQ7")))
    throw new Error("DOCX: Projects should render before Experience");
  console.log("section reorder reflected in PDF and DOCX exports");

  /* 3. Section delete (skills cleared) removes it from export. */
  const noSkills = clone(edited);
  noSkills.skills = [];
  const noSkillsText = await pdfText(await resumeToPdf(noSkills));
  if (/\bSKILLS\b/.test(noSkillsText)) throw new Error("deleted section still exported");
  console.log("deleted section absent from export");

  /* 4. Fit engine accepts sectionOrder and still guarantees one page. */
  const fit = await fitToOnePage(edited, [], order);
  if (!fit.fitsOnePage) throw new Error("short edited resume should fit");
  const pages = (
    await PDFDocument.load(await resumeToPdf(fit.resume, fit.style, order))
  ).getPageCount();
  if (pages !== 1) throw new Error(`expected 1 page, got ${pages}`);
  console.log("fitToOnePage honors sectionOrder; renders 1 page");

  /* 5. normalizeSectionOrder: dedupes, drops junk, appends missing. */
  const normalized = normalizeSectionOrder(["skills", "skills", "bogus", "summary"]);
  if (normalized[0] !== "skills" || normalized[1] !== "summary")
    throw new Error("normalize should keep given order for valid keys");
  if (normalized.length !== DEFAULT_SECTION_ORDER.length)
    throw new Error("normalize should append missing sections");
  console.log("normalizeSectionOrder OK");

  console.log("ALL EDITOR TESTS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
