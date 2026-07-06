import { NextResponse } from "next/server";
import { z } from "zod";
import { extractResumeText, MAX_FILE_BYTES, ParseError } from "@/lib/parse";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const TextBodySchema = z.object({
  text: z.string().min(1).max(100_000),
});

export async function POST(req: Request) {
  const limit = rateLimit("parse", clientIp(req), {
    capacity: 10,
    refillPerMinute: 10,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  try {
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Missing file upload." },
          { status: 400 },
        );
      }
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: "File is too large (max 5MB)." },
          { status: 413 },
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const rawText = await extractResumeText({
        buffer,
        mime: file.type,
        filename: file.name,
      });
      return NextResponse.json({ rawText });
    }

    const parsed = TextBodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide resume text (1–100,000 characters)." },
        { status: 400 },
      );
    }
    return NextResponse.json({ rawText: parsed.data.text.trim() });
  } catch (err) {
    if (err instanceof ParseError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to parse the uploaded file." },
      { status: 500 },
    );
  }
}
