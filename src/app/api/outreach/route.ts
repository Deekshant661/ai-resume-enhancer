import { llmOutreach } from "@/lib/llm";
import { onDemandLlmRoute } from "@/lib/llm/http";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = onDemandLlmRoute(
  "outreach",
  (resume, jd) => llmOutreach(resume, jd),
  "Couldn't write the outreach message. Please try again in a moment.",
);
