// Hyperlinks in a PDF are annotations, not text: "LinkedIn | GitHub" extracts
// as just those words and the URLs are lost. Collect them so the resume parser
// can fill the real LinkedIn/website URLs.
interface PdfDocLike {
  numPages: number;
  getPage(n: number): Promise<{
    getAnnotations(): Promise<{ subtype?: string; url?: string }[]>;
  }>;
}

export async function extractLinkText(doc: PdfDocLike): Promise<string> {
  const urls = new Set<string>();
  for (let i = 1; i <= doc.numPages; i++) {
    const annots = await (await doc.getPage(i)).getAnnotations();
    for (const a of annots) {
      if (a.subtype === "Link" && a.url && /^https?:\/\//i.test(a.url)) {
        urls.add(a.url);
      }
    }
  }
  return urls.size ? `\n\nLinks: ${[...urls].join(" ")}` : "";
}

/**
 * One page's text with its line breaks: pdf.js marks the last item of each
 * line with `hasEOL`. Joining every item with spaces (as we used to) turned a
 * whole page into one line, so headings and bullets blurred together.
 */
export function pageText(items: readonly object[]): string {
  return items
    .map((it) =>
      "str" in it ? `${(it as { str: string }).str}${"hasEOL" in it && it.hasEOL ? "\n" : " "}` : "",
    )
    .join("")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .trim();
}
