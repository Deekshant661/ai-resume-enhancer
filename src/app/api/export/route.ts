import { NextResponse } from "next/server";
import { z } from "zod";
import { resumeToDocx } from "@/lib/export/docx";
import { resumeToPdf } from "@/lib/export/pdf";
import { BASELINE_STYLE, fitToOnePage, PAPERS } from "@/lib/layout/fit";
import { fillPlaceholdersInResume } from "@/lib/placeholders";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { BulletMetaSchema, ResumeSchema } from "@/lib/schema";

export const runtime = "nodejs";

const BodySchema = z.object({
  format: z.enum(["pdf", "docx"]),
  resume: ResumeSchema,
  forceOnePage: z.boolean().default(false),
  bulletMeta: z.array(BulletMetaSchema).default([]),
  sectionOrder: z.array(z.string()).optional(),
  paper: z.enum(PAPERS).default("letter"),
});

export async function POST(req: Request) {
  const limit = rateLimit("export", clientIp(req), {
    capacity: 10,
    refillPerMinute: 10,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many export requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let body: z.infer<typeof BodySchema>;
  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid export payload." },
        { status: 400 },
      );
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    // Never ship raw placeholder tokens ([X%], [NUMBER], …): any that are
    // still present get a realistic estimated value. Exported files contain
    // clean text only — and export is never blocked.
    let resume = fillPlaceholdersInResume(body.resume).resume;
    let style = { ...BASELINE_STYLE, paper: body.paper };
    let fitsOnePage: boolean | null = null;

    if (body.forceOnePage) {
      const fit = await fitToOnePage(resume, body.bulletMeta, body.sectionOrder, body.paper);
      resume = fit.resume;
      style = fit.style;
      fitsOnePage = fit.fitsOnePage;
    }

    const isPdf = body.format === "pdf";
    const bytes = isPdf
      ? await resumeToPdf(resume, style, body.sectionOrder)
      : await resumeToDocx(resume, style, body.sectionOrder);

    const name =
      body.resume.contact.name.trim().split(/\s+/).filter(Boolean).join("_").replace(/[^\w-]+/g, "") ||
      "Resume";
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": isPdf
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${name}_Resume.${body.format}"`,
        ...(fitsOnePage === null ? {} : { "X-Fits-One-Page": String(fitsOnePage) }),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Export failed. Please try again." },
      { status: 500 },
    );
  }
}
