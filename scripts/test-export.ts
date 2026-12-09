// Verifies exported PDF/DOCX open correctly and contain optimized content:
// generates an optimized resume, exports both formats, then re-extracts the
// text with the app's own parsers and checks the optimized strings are there.
import { applyOptimizations } from "../src/lib/apply";
import { resumeToDocx } from "../src/lib/export/docx";
import { resumeToPdf } from "../src/lib/export/pdf";
import { extractResumeText } from "../src/lib/parse";
import type { OptimizationResult, Resume } from "../src/lib/schema";

const resume: Resume = {
  contact: {
    name: "Jane Doe",
    email: "jane.doe@example.com",
    phone: "555-123-4567",
    location: "San Francisco, CA",
    linkedin: "linkedin.com/in/janedoe",
    website: "",
  },
  summary: "Software engineer with experience in web development.",
  experience: [
    {
      company: "Acme Corp",
      title: "Senior Software Engineer",
      location: "San Francisco",
      startDate: "2019",
      endDate: "Present",
      bullets: [
        "Led a team of engineers.",
        "Worked on performance improvements across the stack.",
      ],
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
  skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "AWS"],
  projects: [],
  certifications: [{ name: "AWS Solutions Architect", issuer: "AWS", date: "2022" }],
  achievements: ["Won a hackathon"],
};

const result: OptimizationResult = {
  overallScore: 82,
  subScores: {
    keywordMatch: 80,
    skillsCoverage: 85,
    formatting: 90,
    quantification: 60,
  },
  gaps: [],
  changes: [
    {
      section: "experience: Acme Corp (bullet 1)",
      before: "Led a team of engineers.",
      after: "Led a cross-functional team of 5 engineers shipping React features.",
      rationale: "Adds scale and JD-aligned keywords.",
    },
  ],
  reorderSuggestions: [],
  tailoredSummary:
    "Senior engineer specializing in React and TypeScript, tailored summary marker QZX123.",
  coverLetter: "n/a",
  bulletMeta: [],
  estimates: [],
};

async function main() {
  const optimized = applyOptimizations(resume, result);
  if (optimized.summary !== result.tailoredSummary)
    throw new Error("applyOptimizations did not swap in the tailored summary");
  if (!optimized.experience[0].bullets[0].includes("cross-functional team of 5"))
    throw new Error("applyOptimizations did not apply the bullet rewrite");
  console.log("applyOptimizations OK");

  const pdf = await resumeToPdf(optimized);
  if (pdf.subarray(0, 5).toString() !== "%PDF-")
    throw new Error("PDF magic bytes missing");
  const pdfText = await extractResumeText({
    buffer: pdf,
    mime: "application/pdf",
    filename: "out.pdf",
  });
  for (const needle of [
    "Jane Doe",
    "QZX123",
    "cross-functional team of 5",
    "AWS Solutions Architect",
    "State University",
  ]) {
    if (!pdfText.includes(needle))
      throw new Error(`PDF missing optimized content: "${needle}"`);
  }
  console.log("PDF export OK — opens and contains optimized content");

  const docx = await resumeToDocx(optimized);
  if (docx.subarray(0, 2).toString() !== "PK")
    throw new Error("DOCX zip magic bytes missing");
  const docxText = await extractResumeText({
    buffer: docx,
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    filename: "out.docx",
  });
  for (const needle of [
    "Jane Doe",
    "QZX123",
    "cross-functional team of 5",
    "TypeScript, React",
  ]) {
    if (!docxText.includes(needle))
      throw new Error(`DOCX missing optimized content: "${needle}"`);
  }
  console.log("DOCX export OK — opens and contains optimized content");
  console.log("ALL EXPORT TESTS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
