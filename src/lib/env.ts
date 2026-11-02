// Server env validation. Never returns secret values, only whether they're set.
import { z } from "zod";

const EnvSchema = z
  .object({
    LLM_PROVIDER: z.enum(["groq", "gemini", "mock"]).default("groq"),
    GROQ_API_KEY: z.string().optional(),
    GEMINI_API_KEY: z.string().optional(),
    GROQ_MODEL: z.string().optional(),
    GEMINI_MODEL: z.string().optional(),
    HEALTH_TOKEN: z.string().min(16).optional().or(z.literal("")),
    UPSTASH_REDIS_REST_URL: z.string().url().optional().or(z.literal("")),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
    TURNSTILE_SECRET_KEY: z.string().optional(),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
    ENABLE_HISTORY: z.enum(["true", "false"]).optional(),
    SUPABASE_URL: z.string().url().optional().or(z.literal("")),
    SUPABASE_ANON_KEY: z.string().optional(),
  })
  .superRefine((e, ctx) => {
    if (e.LLM_PROVIDER !== "mock" && !e.GROQ_API_KEY && !e.GEMINI_API_KEY) {
      ctx.addIssue({
        code: "custom",
        message: "No LLM key: set GROQ_API_KEY or GEMINI_API_KEY (or LLM_PROVIDER=mock)",
      });
    }
    if (!!e.UPSTASH_REDIS_REST_URL !== !!e.UPSTASH_REDIS_REST_TOKEN) {
      ctx.addIssue({
        code: "custom",
        message: "Set both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN (or neither)",
      });
    }
    if (!!e.TURNSTILE_SECRET_KEY !== !!e.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
      ctx.addIssue({
        code: "custom",
        message: "Set both TURNSTILE_SECRET_KEY and NEXT_PUBLIC_TURNSTILE_SITE_KEY (or neither): one alone locks users out or protects nothing",
      });
    }
    if (e.ENABLE_HISTORY === "true" && (!e.SUPABASE_URL || !e.SUPABASE_ANON_KEY)) {
      ctx.addIssue({
        code: "custom",
        message: "ENABLE_HISTORY=true needs SUPABASE_URL and SUPABASE_ANON_KEY",
      });
    }
  });

export interface EnvReport {
  ok: boolean;
  provider: string;
  groqKeySet: boolean;
  geminiKeySet: boolean;
  problems: string[];
}

export function getEnvReport(env: NodeJS.ProcessEnv = process.env): EnvReport {
  const parsed = EnvSchema.safeParse(env);
  const problems = parsed.success
    ? []
    : parsed.error.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ` : "") + i.message);
  return {
    ok: parsed.success,
    provider: (env.LLM_PROVIDER ?? "groq").toLowerCase(),
    groqKeySet: !!env.GROQ_API_KEY,
    geminiKeySet: !!env.GEMINI_API_KEY,
    problems,
  };
}
