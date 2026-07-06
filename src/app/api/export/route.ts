import { NextResponse } from "next/server";
import { z } from "zod";
import { resumeToDocx } from "@/lib/export/docx";
import { resumeToPdf } from "@/lib/export/pdf";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { ResumeSchema } from "@/lib/schema";

export const runtime = "nodejs";

const BodySchema = z.object({
  format: z.enum(["pdf", "docx"]),
  resume: ResumeSchema,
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
    const isPdf = body.format === "pdf";
    const bytes = isPdf
      ? await resumeToPdf(body.resume)
      : await resumeToDocx(body.resume);

    const name = body.resume.contact.name.replace(/[^\w-]+/g, "_") || "resume";
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": isPdf
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${name}_optimized.${body.format}"`,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Export failed. Please try again." },
      { status: 500 },
    );
  }
}
