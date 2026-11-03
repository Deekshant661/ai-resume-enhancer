import type { ZodType } from "zod";
import { complete, type CompleteOptions, type LLMProvider } from "./provider";

/** Strip markdown code fences and grab the outermost JSON object/array. */
export function extractJson(raw: string): string {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();

  // Trim any prose before/after the JSON payload.
  const start = text.search(/[[{]/);
  if (start > 0) text = text.slice(start);
  const lastBrace = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  if (lastBrace !== -1) text = text.slice(0, lastBrace + 1);
  return text;
}

/**
 * Call the LLM and parse its output against a Zod schema.
 * On invalid JSON/schema, retries once with the validation error appended.
 */
export async function completeJson<T>(
  schema: ZodType<T>,
  opts: CompleteOptions,
  providers?: LLMProvider[],
): Promise<T> {
  let feedback = "";
  let lastIssue = "reply was not parseable JSON";

  for (let attempt = 0; attempt < 3; attempt++) {
    const raw = await complete(
      feedback
        ? { ...opts, user: `${opts.user}\n\n${feedback}` }
        : opts,
      providers,
    );

    let candidate: unknown;
    try {
      candidate = JSON.parse(extractJson(raw));
    } catch {
      lastIssue = "reply was not parseable JSON";
      feedback =
        "IMPORTANT: Your previous reply was not valid JSON. Respond with ONLY a valid JSON object matching the required schema — no prose, no code fences.";
      continue;
    }

    const parsed = schema.safeParse(candidate);
    if (parsed.success) return parsed.data;

    // Paths + messages only (never values), so it's safe to surface.
    lastIssue = parsed.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    feedback = `IMPORTANT: Your previous JSON did not match the required schema. Fix these issues and respond with ONLY the corrected JSON: ${parsed.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ")}`;
  }

  throw new Error(`LLM returned invalid JSON after retries (${lastIssue})`);
}
