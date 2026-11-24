import { NextResponse } from "next/server";
import { LLMError } from "./provider";

/**
 * Map a failed on-demand LLM call to a user-facing response. Logs the error
 * name and message only: never the request body (resume/JD content).
 */
export function llmErrorResponse(route: string, err: unknown, fallback: string): NextResponse {
  console.error(`${route} failed:`, err instanceof Error ? `${err.name}: ${err.message}` : "unknown error");
  if (err instanceof LLMError && err.message.includes("No LLM provider")) {
    return NextResponse.json(
      {
        error:
          "No AI provider configured. Set GROQ_API_KEY or GEMINI_API_KEY on the server (or LLM_PROVIDER=mock for a keyless demo).",
      },
      { status: 503 },
    );
  }
  if (err instanceof LLMError && err.status === 429) {
    return NextResponse.json(
      { error: "The AI provider's free-tier rate limit is temporarily exhausted. Wait about a minute and try again." },
      { status: 429 },
    );
  }
  return NextResponse.json({ error: fallback }, { status: 502 });
}
