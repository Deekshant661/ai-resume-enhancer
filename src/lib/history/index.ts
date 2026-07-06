// Optional optimization history stored in Supabase (free tier), behind the
// ENABLE_HISTORY feature flag. The app works fully with the flag off.
// Privacy: only scores/counts are stored — never resume or JD content.
import type { OptimizationResult } from "@/lib/schema";

export interface HistoryEntry {
  id: string;
  created_at: string;
  job_title: string;
  company: string;
  overall_score: number;
  sub_scores: OptimizationResult["subScores"];
  gap_count: number;
  change_count: number;
}

export function isHistoryEnabled(): boolean {
  return (
    process.env.ENABLE_HISTORY === "true" &&
    Boolean(process.env.SUPABASE_URL) &&
    Boolean(process.env.SUPABASE_ANON_KEY)
  );
}

function headers(): Record<string, string> {
  const key = process.env.SUPABASE_ANON_KEY ?? "";
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

function restUrl(): string {
  return `${process.env.SUPABASE_URL}/rest/v1/optimization_history`;
}

/** Fire-and-forget save; failures never break the optimize flow. */
export async function saveOptimization(entry: {
  jobTitle: string;
  company: string;
  result: OptimizationResult;
}): Promise<void> {
  if (!isHistoryEnabled()) return;
  try {
    await fetch(restUrl(), {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        job_title: entry.jobTitle.slice(0, 200),
        company: entry.company.slice(0, 200),
        overall_score: entry.result.overallScore,
        sub_scores: entry.result.subScores,
        gap_count: entry.result.gaps.length,
        change_count: entry.result.changes.length,
      }),
    });
  } catch {
    // History is best-effort; never surface storage errors to the user.
  }
}

export async function listOptimizations(limit = 20): Promise<HistoryEntry[]> {
  if (!isHistoryEnabled()) return [];
  const res = await fetch(
    `${restUrl()}?select=*&order=created_at.desc&limit=${limit}`,
    { headers: headers(), cache: "no-store" },
  );
  if (!res.ok) return [];
  return (await res.json()) as HistoryEntry[];
}
