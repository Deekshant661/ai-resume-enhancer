import { PDFDocument, StandardFonts } from "pdf-lib";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { extractResumeText, ParseError } from "../src/lib/parse";

const SAMPLE = [
  "Jane Doe — Senior Software Engineer",
  "jane.doe@example.com | San Francisco, CA",
  "Experience: Acme Corp (2019-2024) — Led a team of 5 engineers building React and Node.js services.",
  "Skills: TypeScript, React, Node.js, PostgreSQL, AWS",
];

async function makePdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  SAMPLE.forEach((line, i) => {
    page.drawText(line, { x: 50, y: 750 - i * 20, size: 11, font });
  });
  return Buffer.from(await doc.save());
}

async function makeDocx(): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        children: SAMPLE.map(
          (line) => new Paragraph({ children: [new TextRun(line)] }),
        ),
      },
    ],
  });
  return Packer.toBuffer(doc);
}

async function main() {
  const pdfBuf = await makePdf();
  const pdfText = await extractResumeText({
    buffer: pdfBuf,
    mime: "application/pdf",
    filename: "sample.pdf",
  });
  if (!pdfText.includes("Jane Doe") || !pdfText.includes("TypeScript"))
    throw new Error("PDF extraction missing expected content: " + pdfText.slice(0, 200));
  console.log("PDF OK:", pdfText.length, "chars");

  const docxBuf = await makeDocx();
  const docxText = await extractResumeText({
    buffer: docxBuf,
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    filename: "sample.docx",
  });
  if (!docxText.includes("Jane Doe") || !docxText.includes("PostgreSQL"))
    throw new Error("DOCX extraction missing expected content");
  console.log("DOCX OK:", docxText.length, "chars");

  // negative cases
  let threw = false;
  try {
    await extractResumeText({ buffer: pdfBuf, mime: "text/plain", filename: "x.txt" });
  } catch (e) {
    threw = e instanceof ParseError;
  }
  if (!threw) throw new Error("Expected ParseError for unsupported type");
  console.log("Unsupported-type rejection OK");

  threw = false;
  try {
    await extractResumeText({
      buffer: Buffer.alloc(6 * 1024 * 1024),
      mime: "application/pdf",
      filename: "big.pdf",
    });
  } catch (e) {
    threw = e instanceof ParseError && (e as ParseError).status === 413;
  }
  if (!threw) throw new Error("Expected 413 for oversized file");
  console.log("Size-cap rejection OK");
  // Hyperlink annotations (LinkedIn/GitHub labels) must surface as URLs.
  const { extractLinkText } = await import("../src/lib/parse/links");
  const links = await extractLinkText({
    numPages: 1,
    getPage: async () => ({
      getAnnotations: async () => [
        { subtype: "Link", url: "https://www.linkedin.com/in/jane/" },
        { subtype: "Link", url: "https://www.linkedin.com/in/jane/" }, // dup
        { subtype: "Link", url: "javascript:alert(1)" }, // non-http dropped
        { subtype: "Widget", url: "https://x.test" }, // not a link
      ],
    }),
  });
  if (links.trim() !== "Links: https://www.linkedin.com/in/jane/")
    throw new Error(`Link extraction wrong: ${JSON.stringify(links)}`);
  if ((await extractLinkText({ numPages: 0, getPage: async () => { throw 0; } })) !== "")
    throw new Error("No links should yield empty string");
  console.log("Link annotation extraction OK");
  console.log("ALL PARSE TESTS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Regression: pdf.js items must keep their line breaks (one-line text hid a 2nd job from the LLM).
import { itemsToLines } from "../src/lib/parse/pdf-lines";
{
  const items = [
    { str: "Acme Corp", transform: [1, 0, 0, 1, 50, 700], hasEOL: true },
    { str: "• Built X", transform: [1, 0, 0, 1, 50, 688], hasEOL: true },
    { str: "Beta Inc", transform: [1, 0, 0, 1, 50, 670] },
    { str: "Remote", transform: [1, 0, 0, 1, 400, 670], hasEOL: true },
    { str: "Intern", transform: [1, 0, 0, 1, 50, 658] },
  ];
  const t = itemsToLines(items);
  if (t !== "Acme Corp\n• Built X\nBeta Inc Remote\nIntern") throw new Error("itemsToLines: " + JSON.stringify(t));
  console.log("ok itemsToLines keeps line breaks");
}
