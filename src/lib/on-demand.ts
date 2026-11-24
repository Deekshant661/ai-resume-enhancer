import type { z } from "zod";
import type { Resume } from "@/lib/schema";

/** Client side of onDemandLlmRoute: POST the run's resume + JD, validate the result. */
export async function fetchOnDemand<S extends z.ZodType>(
  url: string,
  schema: S,
  body: { resume: Resume; jobDescription: string },
  runToken: string | null,
): Promise<z.infer<S>> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...(runToken ? { "x-run-token": runToken } : {}) },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as { result?: unknown; error?: string } | null;
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return schema.parse(data?.result);
}
