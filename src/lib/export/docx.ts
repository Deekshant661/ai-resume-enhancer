// ATS-friendly DOCX export: single column, standard font, no tables.
// Accepts the same FitStyle the one-page engine produced. Calibri at a given
// size is narrower than the Helvetica used for measurement, so a layout that
// fits the measured PDF page also fits here.
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
  convertInchesToTwip,
} from "docx";
import type { Resume } from "@/lib/schema";
import {
  BASELINE_STYLE,
  normalizeSectionOrder,
  type FitStyle,
  type SectionKey,
} from "@/lib/layout/fit";

const FONT = "Calibri";

// docx sizes are half-points; line spacing is 240ths of a line.
const half = (pt: number) => Math.round(pt * 2);
const lineOf = (spacing: number) => Math.round(240 * spacing);
// spacing before/after are in twentieths of a point.
const twip = (pt: number) => Math.round(pt * 20);

export async function resumeToDocx(
  resume: Resume,
  style: FitStyle = BASELINE_STYLE,
  sectionOrder?: string[],
): Promise<Buffer> {
  const children: Paragraph[] = [];

  const body = (
    text: string,
    opts: { bold?: boolean; bullet?: boolean; sizePt?: number; gapAfterPt?: number } = {},
  ) =>
    new Paragraph({
      spacing: {
        line: lineOf(style.lineSpacing),
        after: twip(opts.gapAfterPt ?? 1),
      },
      bullet: opts.bullet ? { level: 0 } : undefined,
      children: [
        new TextRun({
          text,
          bold: opts.bold,
          font: FONT,
          size: half(opts.sizePt ?? style.bodyPt),
        }),
      ],
    });

  const heading = (text: string) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: {
        before: twip(style.sectionGapPt),
        after: twip(2),
        line: lineOf(style.lineSpacing),
      },
      border: {
        bottom: { style: "single", size: 4, space: 2, color: "666666" },
      },
      children: [
        new TextRun({
          text: text.toUpperCase(),
          bold: true,
          font: FONT,
          size: half(style.headingPt),
          color: "1A1A1A",
        }),
      ],
    });

  // 1. Contact — in the body, not a header/footer region.
  if (resume.contact.name) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: twip(2) },
        children: [
          new TextRun({
            text: resume.contact.name,
            bold: true,
            font: FONT,
            size: half(style.namePt),
          }),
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
        spacing: { after: twip(2) },
        children: [
          new TextRun({
            text: contactLine,
            font: FONT,
            size: half(Math.max(style.bodyPt - 1.5, 9)),
          }),
        ],
      }),
    );
  }

  // Body sections, in the (user-reorderable) ATS-safe section order.
  const sections: Record<SectionKey, () => void> = {
    summary: () => {
      if (!resume.summary) return;
      children.push(heading("Professional Summary"));
      children.push(body(resume.summary, { gapAfterPt: style.paraGapPt }));
    },
    experience: () => {
      if (!resume.experience.length) return;
      children.push(heading("Work Experience"));
      for (const exp of resume.experience) {
        const dates = [exp.startDate, exp.endDate].filter(Boolean).join(" - ");
        const headerLine = [
          [exp.title, exp.company].filter(Boolean).join(", "),
          exp.location,
          dates,
        ]
          .filter(Boolean)
          .join(" | ");
        children.push(body(headerLine, { bold: true }));
        exp.bullets.forEach((b, i) =>
          children.push(
            body(b, {
              bullet: true,
              gapAfterPt: i === exp.bullets.length - 1 ? style.paraGapPt : 1,
            }),
          ),
        );
      }
    },
    projects: () => {
      if (!resume.projects.length) return;
      children.push(heading("Projects"));
      for (const proj of resume.projects) {
        children.push(
          body(
            [proj.name, proj.technologies.join(", ")].filter(Boolean).join(" | "),
            { bold: true },
          ),
        );
        if (proj.description) children.push(body(proj.description));
        proj.bullets.forEach((b, i) =>
          children.push(
            body(b, {
              bullet: true,
              gapAfterPt: i === proj.bullets.length - 1 ? style.paraGapPt : 1,
            }),
          ),
        );
      }
    },
    education: () => {
      if (!resume.education.length) return;
      children.push(heading("Education"));
      for (const ed of resume.education) {
        const dates = [ed.startDate, ed.endDate].filter(Boolean).join(" - ");
        const line = [
          [[ed.degree, ed.field].filter(Boolean).join(", "), ed.institution]
            .filter(Boolean)
            .join(" | "),
          dates,
        ]
          .filter(Boolean)
          .join(" | ");
        children.push(body(line, { bold: true, gapAfterPt: style.paraGapPt }));
        for (const d of ed.details) children.push(body(d, { bullet: true }));
      }
    },
    certifications: () => {
      if (!resume.certifications.length) return;
      children.push(heading("Certifications"));
      for (const cert of resume.certifications) {
        children.push(
          body([cert.name, cert.issuer, cert.date].filter(Boolean).join(" | "), {
            bullet: true,
          }),
        );
      }
    },
    achievements: () => {
      if (!resume.achievements.length) return;
      children.push(heading("Achievements"));
      for (const a of resume.achievements) children.push(body(a, { bullet: true }));
    },
    skills: () => {
      if (!resume.skills.length) return;
      children.push(heading("Skills"));
      children.push(body(resume.skills.join(", ")));
    },
  };
  for (const key of normalizeSectionOrder(sectionOrder)) sections[key]();

  const doc = new Document({
    styles: { default: { document: { run: { font: FONT } } } },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(style.marginIn),
              bottom: convertInchesToTwip(style.marginIn),
              left: convertInchesToTwip(style.marginIn),
              right: convertInchesToTwip(style.marginIn),
            },
          },
        },
        children,
      },
    ],
  });
  return Packer.toBuffer(doc);
}
