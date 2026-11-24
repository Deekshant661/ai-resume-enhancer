import { llmInterviewPrep } from "@/lib/llm";
import { onDemandLlmRoute } from "@/lib/llm/http";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = onDemandLlmRoute(
  "interview-prep",
  (resume, jd) => llmInterviewPrep(resume, jd),
  "Interview prep failed. Please try again in a moment.",
);
