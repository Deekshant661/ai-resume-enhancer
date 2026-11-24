import { NextResponse } from "next/server";
import { z } from "zod";
import { fitToOnePage, PAPERS } from "@/lib/layout/fit";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { BulletMetaSchema, ResumeSchema } from "@/lib/schema";

export const runtime = "nodejs";

const BodySchema = z.object({
  resume: ResumeSchema,
  bulletMeta: z.array(BulletMetaSchema).default([]),
  sectionOrder: z.array(z.string()).optional(),
  paper: z.enum(PAPERS).default("letter"),
  /** true: return the fitted (trimmed/condensed) resume for the editor. */
  apply: z.boolean().default(false),
});

// Called on (debounced) edits, so the bucket is generous.
export async function POST(req: Request) {
  const limit = rateLimit("fit", clientIp(req), {
    capacity: 30,
    refillPerMinute: 30,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many fit checks. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let body: z.infer<typeof BodySchema>;
  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid fit payload." }, { status: 400 });
    }
    body = parsed.data;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const fit = await fitToOnePage(body.resume, body.bulletMeta, body.sectionOrder, body.paper);
    return NextResponse.json({
      fitReport: {
        fitsOnePage: fit.fitsOnePage,
        adjustmentsApplied: fit.adjustmentsApplied,
        itemsTrimmed: fit.itemsTrimmed,
      },
      ...(body.apply ? { resume: fit.resume } : {}),
    });
  } catch {
    return NextResponse.json({ error: "Fit check failed." }, { status: 500 });
  }
}
