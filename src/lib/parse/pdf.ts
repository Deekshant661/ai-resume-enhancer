// Server-side PDF text extraction with pdfjs-dist (legacy build, no worker).
// The polyfill import MUST come first: it defines the browser globals the
// legacy build references (DOMMatrix/Path2D/ImageData) before pdfjs evaluates.
import "./pdf-polyfill";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { extractLinkText } from "./links";

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });
  const doc = await loadingTask.promise;

  try {
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const line = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
      pages.push(line);
    }
    return (pages.join("\n\n").replace(/[ \t]+/g, " ").trim() + (await extractLinkText(doc))).trim();
  } finally {
    await loadingTask.destroy();
  }
}
