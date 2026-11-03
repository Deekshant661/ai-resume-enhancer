import type { OptimizationResult, Resume } from "@/lib/schema";
import type { OptimizeProgress } from "@/store/app-store";

type StreamEvent =
  | { t: "stage"; stage: NonNullable<OptimizeProgress["stage"]> }
  | { t: "wait"; seconds: number }
  | { t: "result"; resume: Resume; result: OptimizationResult; runToken?: string | null }
  | { t: "error"; status?: number; error: string };

/**
 * Reads the /api/optimize NDJSON stream, forwarding progress events, and
 * resolves with the final result. Throws the server's error message.
 */
export async function readOptimizeStream(
  body: ReadableStream<Uint8Array>,
  onProgress: (p: Partial<OptimizeProgress>) => void,
): Promise<{ resume: Resume; result: OptimizationResult; runToken: string | null }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let final: { resume: Resume; result: OptimizationResult; runToken: string | null } | null = null;

  const handle = (line: string) => {
    if (!line.trim()) return;
    const ev = JSON.parse(line) as StreamEvent;
    if (ev.t === "stage") onProgress({ stage: ev.stage, waitSeconds: null });
    else if (ev.t === "wait") onProgress({ waitSeconds: ev.seconds });
    else if (ev.t === "result") final = { resume: ev.resume, result: ev.result, runToken: ev.runToken ?? null };
    else if (ev.t === "error") throw new Error(ev.error);
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      handle(buffer.slice(0, nl));
      buffer = buffer.slice(nl + 1);
    }
  }
  handle(buffer);
  if (!final) throw new Error("The connection ended before the analysis finished. Try again.");
  return final;
}
