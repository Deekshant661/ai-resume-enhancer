// ATS-friendly PDF export. Drawing walks the exact same layout plan the
// one-page fit engine measures (src/lib/layout/fit.ts), so "measured to fit"
// and "renders on one page" are the same thing by construction.
import { PDFDocument, rgb } from "pdf-lib";
import type { Resume } from "@/lib/schema";
import {
  BASELINE_STYLE,
  buildLayout,
  contentWidthPt,
  loadFonts,
  PAPER,
  type FitStyle,
} from "@/lib/layout/fit";

export async function resumeToPdf(
  resume: Resume,
  style: FitStyle = BASELINE_STYLE,
  sectionOrder?: string[],
): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const fonts = await loadFonts(doc);
  const { items } = buildLayout(resume, style, fonts, sectionOrder);

  const margin = style.marginIn * 72;
  const width = contentWidthPt(style);

  const { widthPt, heightPt } = PAPER[style.paper];
  let page = doc.addPage([widthPt, heightPt]);
  let y = heightPt - margin;

  for (const item of items) {
    if (y - item.heightPt < margin) {
      page = doc.addPage([widthPt, heightPt]);
      y = heightPt - margin;
    }

    if (item.kind === "rule") {
      page.drawLine({
        start: { x: margin, y },
        end: { x: widthPt - margin, y },
        thickness: 0.7,
        color: rgb(0.4, 0.4, 0.4),
      });
    } else {
      const font = item.bold ? fonts.bold : fonts.regular;
      const x = item.center
        ? margin + (width - font.widthOfTextAtSize(item.text, item.sizePt)) / 2
        : margin + item.indentPt;
      page.drawText(item.text, {
        x,
        y: y - item.sizePt,
        size: item.sizePt,
        font,
        color: rgb(0.1, 0.1, 0.1),
      });
    }
    y -= item.heightPt + item.gapAfterPt;
  }

  return Buffer.from(await doc.save());
}
