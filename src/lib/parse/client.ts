// Browser-side resume text extraction. The uploaded file is read in the user's
// browser and NEVER sent to our server; only the extracted text goes on to the
// LLM step. Heavy libs are dynamically imported so they stay out of the
// first-load bundle. Idea adapted from ats-screener (MIT, Sunny Patel).
import { extractLinkText } from "./links";

const MAX_BYTES = 5 * 1024 * 1024;
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const tidy = (s: string) => s.replace(/[ \t]+/g, " ").trim();

async function pdfText(buf: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // Copied into /public by the predev/prebuild script so it always matches the
  // installed pdfjs version (webpack cannot bundle the .mjs worker via new URL).
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(buf) });
  const doc = await task.promise;
  try {
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      pages.push(
        content.items.map((it) => ("str" in it ? it.str : "")).join(" "),
      );
    }
    return tidy(pages.join("\n\n")) + (await extractLinkText(doc));
  } finally {
    await task.destroy();
  }
}

async function docxText(buf: ArrayBuffer): Promise<string> {
  const mammoth = (await import("mammoth/mammoth.browser")).default;
  const { value } = await mammoth.extractRawText({ arrayBuffer: buf });
  return tidy(value);
}

/** Extract text from a PDF/DOCX entirely in the browser. Throws a user-facing Error. */
export async function extractTextInBrowser(file: File): Promise<string> {
  if (file.size === 0) throw new Error("Uploaded file is empty.");
  if (file.size > MAX_BYTES) throw new Error("File is too large (max 5MB).");

  const name = file.name.toLowerCase();
  const kind =
    file.type === "application/pdf" || name.endsWith(".pdf")
      ? "pdf"
      : file.type === DOCX_MIME || name.endsWith(".docx")
        ? "docx"
        : null;
  if (!kind) throw new Error("Unsupported file type. Upload a PDF or DOCX file.");

  let text: string;
  try {
    const buf = await file.arrayBuffer();
    text = kind === "pdf" ? await pdfText(buf) : await docxText(buf);
  } catch {
    throw new Error(
      `Could not read the ${kind.toUpperCase()} file. It may be corrupted or password-protected.`,
    );
  }
  if (!text) {
    throw new Error(
      "No text could be extracted. If this is a scanned PDF, paste the text instead.",
    );
  }
  return text;
}
