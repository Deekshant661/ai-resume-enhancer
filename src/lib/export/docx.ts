// ATS-friendly DOCX export: single column, standard font, no tables.
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import type { Resume } from "@/lib/schema";

const FONT = "Calibri";

function heading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 80 },
    children: [
      new TextRun({ text: text.toUpperCase(), bold: true, font: FONT, size: 24 }),
    ],
  });
}

function body(text: string, opts: { bold?: boolean; bullet?: boolean } = {}) {
  return new Paragraph({
    spacing: { after: 60 },
    bullet: opts.bullet ? { level: 0 } : undefined,
    children: [new TextRun({ text, bold: opts.bold, font: FONT, size: 22 })],
  });
}

export async function resumeToDocx(resume: Resume): Promise<Buffer> {
  const children: Paragraph[] = [];

  if (resume.contact.name) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({ text: resume.contact.name, bold: true, font: FONT, size: 36 }),
        ],
      }),
    );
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
  if (contactLine) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 160 },
        children: [new TextRun({ text: contactLine, font: FONT, size: 20 })],
      }),
    );
  }

  if (resume.summary) {
    children.push(heading("Professional Summary"), body(resume.summary));
  }

  if (resume.skills.length) {
    children.push(heading("Skills"), body(resume.skills.join(", ")));
  }

  if (resume.experience.length) {
    children.push(heading("Experience"));
    for (const exp of resume.experience) {
      const title = [exp.title, exp.company].filter(Boolean).join(" — ");
      const dates = [exp.startDate, exp.endDate].filter(Boolean).join(" – ");
      children.push(
        body([title, exp.location].filter(Boolean).join(", "), { bold: true }),
      );
      if (dates) children.push(body(dates));
      for (const b of exp.bullets) children.push(body(b, { bullet: true }));
    }
  }

  if (resume.projects.length) {
    children.push(heading("Projects"));
    for (const proj of resume.projects) {
      children.push(
        body(
          [proj.name, proj.technologies.join(", ")].filter(Boolean).join(" — "),
          { bold: true },
        ),
      );
      if (proj.description) children.push(body(proj.description));
      for (const b of proj.bullets) children.push(body(b, { bullet: true }));
    }
  }

  if (resume.education.length) {
    children.push(heading("Education"));
    for (const ed of resume.education) {
      const line1 = [ed.degree, ed.field].filter(Boolean).join(", ");
      const dates = [ed.startDate, ed.endDate].filter(Boolean).join(" – ");
      children.push(body([line1, ed.institution].filter(Boolean).join(" — "), { bold: true }));
      if (dates) children.push(body(dates));
      for (const d of ed.details) children.push(body(d, { bullet: true }));
    }
  }

  if (resume.certifications.length) {
    children.push(heading("Certifications"));
    for (const cert of resume.certifications) {
      children.push(
        body(
          [cert.name, cert.issuer, cert.date].filter(Boolean).join(" — "),
          { bullet: true },
        ),
      );
    }
  }

  const doc = new Document({
    styles: { default: { document: { run: { font: FONT } } } },
    sections: [{ children }],
  });
  return Packer.toBuffer(doc);
}
