import { NextResponse } from "next/server";
import { z } from "zod";
import { importJob, JobImportError, jobToDescription, parseJobUrl } from "@/lib/jobs/import";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const BodySchema = z.object({ url: z.string().min(1).max(2000) });

/** Fetch a public Greenhouse/Lever/Ashby posting by link. No LLM call; nothing is stored or logged. */
export async function POST(req: Request) {
  const limit = rateLimit("import-job", clientIp(req), { capacity: 10, refillPerMinute: 10 });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many imports. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Paste a job link." }, { status: 400 });

  const ref = parseJobUrl(body.data.url);
  if (!ref) {
    return NextResponse.json(
      { error: "Only Greenhouse, Lever and Ashby job links can be imported. For other sites, paste the description." },
      { status: 400 },
    );
  }

  try {
    const job = await importJob(ref);
    return NextResponse.json({ source: job.source, title: job.title, company: job.company, text: jobToDescription(job) });
  } catch (e) {
    if (e instanceof JobImportError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Import failed. Paste the description instead." }, { status: 500 });
  }
}
