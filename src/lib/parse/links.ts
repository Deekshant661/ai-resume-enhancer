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
