// ATS-friendly PDF export with pdf-lib: single column, Helvetica, no tables.
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import type { Resume } from "@/lib/schema";

const PAGE_WIDTH = 612; // US Letter
const PAGE_HEIGHT = 792;
const MARGIN = 54;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

// pdf-lib's WinAnsi encoding rejects characters outside Latin-1; normalize
// the common typographic ones so arbitrary resume text can't crash export.
function sanitize(text: string): string {
  return text
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/•/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const words = sanitize(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

class PdfWriter {
  page: PDFPage;
  y = PAGE_HEIGHT - MARGIN;

  constructor(
    private readonly doc: PDFDocument,
    private readonly font: PDFFont,
    private readonly bold: PDFFont,
  ) {
    this.page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  }

  private ensureRoom(height: number) {
    if (this.y - height < MARGIN) {
      this.page = this.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      this.y = PAGE_HEIGHT - MARGIN;
    }
  }

  text(
    content: string,
    {
      size = 10,
      bold = false,
      indent = 0,
      gapAfter = 4,
      center = false,
    } = {},
  ) {
    if (!content) return;
    const font = bold ? this.bold : this.font;
    const lines = wrapText(content, font, size, CONTENT_WIDTH - indent);
    for (const line of lines) {
      const lineHeight = size * 1.35;
      this.ensureRoom(lineHeight);
      const x = center
        ? MARGIN + (CONTENT_WIDTH - font.widthOfTextAtSize(line, size)) / 2
        : MARGIN + indent;
      this.page.drawText(line, {
        x,
        y: this.y - size,
        size,
        font,
        color: rgb(0.1, 0.1, 0.1),
      });
      this.y -= lineHeight;
    }
    this.y -= gapAfter;
  }

  heading(title: string) {
    this.ensureRoom(30);
    this.y -= 8;
    this.text(title.toUpperCase(), { size: 11, bold: true, gapAfter: 2 });
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: PAGE_WIDTH - MARGIN, y: this.y },
      thickness: 0.7,
      color: rgb(0.4, 0.4, 0.4),
    });
    this.y -= 8;
  }

  bullet(content: string) {
    this.text(`- ${content}`, { indent: 10, gapAfter: 2 });
  }
}

export async function resumeToPdf(resume: Resume): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const w = new PdfWriter(doc, font, bold);

  if (resume.contact.name) {
    w.text(resume.contact.name, { size: 18, bold: true, center: true, gapAfter: 2 });
  }
  const contactLine = [
    resume.contact.email,
    resume.contact.phone,
    resume.contact.location,
    resume.contact.linkedin,
    resume.contact.website,
  ]
    .filter(Boolean)
    .join(" | ");
  if (contactLine) w.text(contactLine, { size: 9, center: true, gapAfter: 8 });

  if (resume.summary) {
    w.heading("Professional Summary");
    w.text(resume.summary);
  }

  if (resume.skills.length) {
    w.heading("Skills");
    w.text(resume.skills.join(", "));
  }

  if (resume.experience.length) {
    w.heading("Experience");
    for (const exp of resume.experience) {
      const title = [exp.title, exp.company].filter(Boolean).join(" — ");
      const dates = [exp.startDate, exp.endDate].filter(Boolean).join(" – ");
      w.text([title, exp.location].filter(Boolean).join(", "), {
        bold: true,
        gapAfter: 1,
      });
      if (dates) w.text(dates, { size: 9, gapAfter: 3 });
      for (const b of exp.bullets) w.bullet(b);
      w.text("", { gapAfter: 4 });
    }
  }

  if (resume.projects.length) {
    w.heading("Projects");
    for (const proj of resume.projects) {
      w.text(
        [proj.name, proj.technologies.join(", ")].filter(Boolean).join(" — "),
        { bold: true, gapAfter: 1 },
      );
      if (proj.description) w.text(proj.description, { gapAfter: 2 });
      for (const b of proj.bullets) w.bullet(b);
    }
  }

  if (resume.education.length) {
    w.heading("Education");
    for (const ed of resume.education) {
      const line1 = [ed.degree, ed.field].filter(Boolean).join(", ");
      w.text([line1, ed.institution].filter(Boolean).join(" — "), {
        bold: true,
        gapAfter: 1,
      });
      const dates = [ed.startDate, ed.endDate].filter(Boolean).join(" – ");
      if (dates) w.text(dates, { size: 9, gapAfter: 3 });
      for (const d of ed.details) w.bullet(d);
    }
  }

  if (resume.certifications.length) {
    w.heading("Certifications");
    for (const cert of resume.certifications) {
      w.bullet([cert.name, cert.issuer, cert.date].filter(Boolean).join(" — "));
    }
  }

  return Buffer.from(await doc.save());
}
