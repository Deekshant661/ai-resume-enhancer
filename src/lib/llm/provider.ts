// LLM provider abstraction. All calls are server-side only; keys never
// reach the client and prompt/response content is never logged.

export interface CompleteOptions {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
  /** Called before sleeping on a retryable failure (e.g. a 429 rate-limit wait). */
  onWait?: (ms: number) => void;
}

export interface LLMProvider {
  readonly name: string;
  complete(opts: CompleteOptions): Promise<string>;
}

export class LLMError extends Error {
  constructor(
    message: string,
    public readonly retryable: boolean = false,
    /** Provider-suggested wait before retrying (from Retry-After / error body). */
    public readonly retryAfterMs?: number,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "LLMError";
  }
}

const RETRIES_PER_PROVIDER = 3;
const BASE_BACKOFF_MS = 2000;
const MAX_BACKOFF_MS = 30_000;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Extract how long the provider wants us to wait: the Retry-After header,
 * or "try again in 7.66s" (Groq) / retryDelay (Gemini) in the error body.
 */
function suggestedRetryMs(res: Response, body: string): number | undefined {
  const candidates: number[] = [];
  const header = res.headers.get("retry-after");
  if (header && !Number.isNaN(Number(header)))
    candidates.push(Number(header) * 1000);
  const inBody = body.match(/try again in ([\d.]+)\s*s/i);
  if (inBody) candidates.push(parseFloat(inBody[1]) * 1000);
  const gemini = body.match(/"retryDelay"\s*:\s*"([\d.]+)s"/i);
  if (gemini) candidates.push(parseFloat(gemini[1]) * 1000);
  if (candidates.length === 0) return undefined;
  return Math.max(...candidates);
}

/* ------------------------------------------------------------------ */
/* Groq (OpenAI-compatible chat completions, free tier)                */
/* ------------------------------------------------------------------ */

/** Configured Groq model (also checked by /api/health?deep=1). */
export const groqModel = () => process.env.GROQ_MODEL ?? "openai/gpt-oss-20b";

export class GroqProvider implements LLMProvider {
  readonly name = "groq";

  constructor(
    private readonly apiKey: string,
    private readonly model = groqModel(),
  ) {}

  async complete(opts: CompleteOptions): Promise<string> {
    const res = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: opts.temperature ?? 0.2,
          max_tokens: opts.maxTokens ?? 4096,
          // Every prompt asks for a JSON object; JSON mode makes Groq reject
          // malformed output server-side (gpt-oss-20b otherwise drops a
          // bracket every so often, and retries repeat the same slip).
          response_format: { type: "json_object" },
          // gpt-oss models spend max_tokens on hidden reasoning first; keep it
          // short so the JSON answer isn't truncated.
          ...(this.model.startsWith("openai/gpt-oss")
            ? { reasoning_effort: "low" }
            : {}),
          messages: [
            { role: "system", content: opts.system },
            { role: "user", content: opts.user },
          ],
        }),
      },
    );

    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      const body = await res.text().catch(() => "");
      // Surface the provider's reason (e.g. model_not_found) so config errors
      // like a retired model aren't a mystery 404.
      let detail = "";
      try {
        detail = (JSON.parse(body) as { error?: { message?: string } }).error
          ?.message ?? "";
      } catch {
        /* non-JSON body */
      }
      throw new LLMError(
        `Groq request failed (${res.status})${detail ? `: ${detail.slice(0, 160)}` : ""}`,
        retryable,
        suggestedRetryMs(res, body),
        res.status,
      );
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new LLMError("Groq returned an empty response", true);
    return content;
  }
}

/* ------------------------------------------------------------------ */
/* Google Gemini (free tier)                                           */
/* ------------------------------------------------------------------ */

export class GeminiProvider implements LLMProvider {
  readonly name = "gemini";

  constructor(
    private readonly apiKey: string,
    private readonly model = process.env.GEMINI_MODEL ?? "gemini-2.0-flash",
  ) {}

  async complete(opts: CompleteOptions): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: "user", parts: [{ text: opts.user }] }],
        generationConfig: {
          temperature: opts.temperature ?? 0.2,
          maxOutputTokens: opts.maxTokens ?? 4096,
        },
      }),
    });

    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      const body = await res.text().catch(() => "");
      throw new LLMError(
        `Gemini request failed (${res.status})`,
        retryable,
        suggestedRetryMs(res, body),
        res.status,
      );
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const content = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("");
    if (!content)
      throw new LLMError("Gemini returned an empty response", true);
    return content;
  }
}

/* ------------------------------------------------------------------ */
/* Provider chain with retry/backoff + failover                        */
/* ------------------------------------------------------------------ */

async function buildChain(): Promise<LLMProvider[]> {
  const primaryEnv = (process.env.LLM_PROVIDER ?? "groq").toLowerCase();
  if (primaryEnv === "mock") {
    const { MockLLMProvider } = await import("./mock");
    return [new MockLLMProvider()];
  }

  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const groq: LLMProvider | null = groqKey ? new GroqProvider(groqKey) : null;
  const gemini: LLMProvider | null = geminiKey
    ? new GeminiProvider(geminiKey)
    : null;

  const chain = (
    primaryEnv === "gemini" ? [gemini, groq] : [groq, gemini]
  ).filter((p): p is LLMProvider => p !== null);

  if (chain.length === 0) {
    throw new LLMError(
      "No LLM provider configured. Set GROQ_API_KEY or GEMINI_API_KEY.",
    );
  }
  return chain;
}

/**
 * Single entry point: try the primary provider with retry/backoff, then
 * fail over to the fallback provider.
 */
export async function complete(
  opts: CompleteOptions,
  providers?: LLMProvider[],
): Promise<string> {
  const chain = providers ?? (await buildChain());
  let lastError: unknown;

  for (const provider of chain) {
    for (let attempt = 0; attempt < RETRIES_PER_PROVIDER; attempt++) {
      try {
        return await provider.complete(opts);
      } catch (err) {
        lastError = err;
        const retryable =
          err instanceof LLMError ? err.retryable : true; // network errors
        if (!retryable) break; // move to next provider
        if (attempt < RETRIES_PER_PROVIDER - 1) {
          const suggested =
            err instanceof LLMError ? (err.retryAfterMs ?? 0) : 0;
          const backoff = Math.min(
            Math.max(suggested + 250, BASE_BACKOFF_MS * 2 ** attempt),
            MAX_BACKOFF_MS,
          );
          opts.onWait?.(backoff);
          await sleep(backoff);
        }
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new LLMError("All LLM providers failed");
}
