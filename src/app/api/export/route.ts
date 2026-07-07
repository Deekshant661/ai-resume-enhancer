import { NextResponse } from "next/server";
import { z } from "zod";
import { resumeToDocx } from "@/lib/export/docx";
import { resumeToPdf } from "@/lib/export/pdf";
import { BASELINE_STYLE, fitToOnePage } from "@/lib/layout/fit";
import { findPlaceholders } from "@/lib/placeholders";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { BulletMetaSchema, ResumeSchema } from "@/lib/schema";

export const runtime = "nodejs";

const BodySchema = z.object({
  format: z.enum(["pdf", "docx"]),
  resume: ResumeSchema,
  forceOnePage: z.boolean().default(false),
  bulletMeta: z.array(BulletMetaSchema).default([]),
  sectionOrder: z.array(z.string()).optional(),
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

  // Never ship raw placeholders ([X%], [NUMBER], …) in an exported resume.
  const placeholders = findPlaceholders(body.resume);
  if (placeholders.length > 0) {
    return NextResponse.json(
      {
        error:
          "Resume contains unresolved placeholders — fill in real values before exporting.",
        placeholders: placeholders.map((p) => ({
          location: p.location,
          token: p.token,
        })),
      },
      { status: 422 },
    );
  }

  try {
    let resume = body.resume;
    let style = BASELINE_STYLE;
    let fitsOnePage: boolean | null = null;

    if (body.forceOnePage) {
      const fit = await fitToOnePage(body.resume, body.bulletMeta, body.sectionOrder);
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
