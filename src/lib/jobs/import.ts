// Import a job posting from a public ATS job-board API (Greenhouse, Lever,
// Ashby) by its link. SSRF-safe by construction: the pasted URL is only
// PARSED; the request goes to a fixed API host built from the board slug and
// job id, never to the pasted URL itself.
import { z } from "zod";

export type JobSource = "greenhouse" | "lever" | "ashby";
export interface JobRef { source: JobSource; board: string; id: string; eu?: boolean }
export interface ImportedJob { source: JobSource; title: string; company: string; location: string; text: string }

export class JobImportError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

const SLUG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NUM = /^\d{1,20}$/;

/** Recognise a job link; null for anything else (including look-alike hosts). */
export function parseJobUrl(input: string): JobRef | null {
  let u: URL;
  try { u = new URL(input.trim()); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase();
  const [board, kind, id, extra] = u.pathname.split("/").filter(Boolean);
  if (!board || !SLUG.test(board)) return null;

  if (["boards.greenhouse.io", "job-boards.greenhouse.io", "job-boards.eu.greenhouse.io"].includes(host)) {
    if (kind === "jobs" && id && NUM.test(id)) return { source: "greenhouse", board, id };
    const gh = u.searchParams.get("gh_jid"); // boards.greenhouse.io/embed/job_app?for=x&token=1
    const forBoard = u.searchParams.get("for");
    if (gh && NUM.test(gh) && forBoard && SLUG.test(forBoard)) return { source: "greenhouse", board: forBoard, id: gh };
    return null;
  }
  if (host === "jobs.lever.co" || host === "jobs.eu.lever.co") {
    // jobs.lever.co/{company}/{uuid}[/apply]
    if (kind && UUID.test(kind) && (!id || id === "apply")) return { source: "lever", board, id: kind.toLowerCase(), eu: host.includes(".eu.") };
    return null;
  }
  if (host === "jobs.ashbyhq.com") {
    if (kind && UUID.test(kind) && (!id || id === "application") && !extra) return { source: "ashby", board, id: kind.toLowerCase() };
    return null;
  }
  return null;
}

export function apiUrl(ref: JobRef): string {
  const b = encodeURIComponent(ref.board);
  const id = encodeURIComponent(ref.id);
  switch (ref.source) {
    case "greenhouse": return `https://boards-api.greenhouse.io/v1/boards/${b}/jobs/${id}`;
    case "lever": return `https://api.${ref.eu ? "eu." : ""}lever.co/v0/postings/${b}/${id}`;
    case "ashby": return `https://api.ashbyhq.com/posting-api/job-board/${b}?includeCompensation=true`;
  }
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", bull: "•" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });

/** Collapse runs of spaces and blank lines. */
const tidy = (s: string) =>
  s.replace(/\r\n?/g, "\n").replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();

/** HTML to readable plain text: block tags become line breaks, list items "- ". Output is text only. */
export function htmlToText(html: string): string {
  return tidy(
    decode(
      html
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
        .replace(/<li[^>]*>/gi, "\n- ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/?(p|div|ul|ol|h[1-6]|section|tr|table)[^>]*>/gi, "\n")
        .replace(/<[^>]+>/g, ""),
    ),
  );
}

const str = z.string().max(200_000);
const GreenhouseJob = z.object({
  title: str, content: str, company_name: str.nullish(),
  location: z.object({ name: str.nullish() }).nullish(),
});
const LeverJob = z.object({
  text: str,
  descriptionPlain: str.nullish(),
  additionalPlain: str.nullish(),
  lists: z.array(z.object({ text: str, content: str })).max(50).nullish(),
  categories: z.object({ location: str.nullish(), commitment: str.nullish() }).nullish(),
  workplaceType: str.nullish(),
});
const AshbyBoard = z.object({
  jobs: z.array(z.object({
    id: str, title: str, location: str.nullish(), descriptionPlain: str.nullish(), descriptionHtml: str.nullish(),
    workplaceType: str.nullish(), employmentType: str.nullish(),
    compensation: z.object({ compensationTierSummary: str.nullish() }).nullish(),
  })).max(5000),
});

const titleCase = (slug: string) => slug.replace(/[-_.]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const WORKPLACE: Record<string, string> = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site", OnSite: "On-site", Remote: "Remote", Hybrid: "Hybrid" };

/** Turn an API payload into an ImportedJob. Exported for tests. */
export function normalize(ref: JobRef, data: unknown): ImportedJob {
  const bad = () => new JobImportError("The job board sent back something unexpected. Paste the description instead.", 502);
  if (ref.source === "greenhouse") {
    const j = GreenhouseJob.safeParse(data);
    if (!j.success) throw bad();
    return { source: ref.source, title: j.data.title, company: j.data.company_name || titleCase(ref.board), location: j.data.location?.name ?? "", text: htmlToText(decode(j.data.content)) };
  }
  if (ref.source === "lever") {
    const j = LeverJob.safeParse(data);
    if (!j.success) throw bad();
    const lists = (j.data.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`);
    const mode = j.data.workplaceType && WORKPLACE[j.data.workplaceType];
    const location = [j.data.categories?.location, mode].filter(Boolean).join(" · ");
    return { source: ref.source, title: j.data.text, company: titleCase(ref.board), location, text: [j.data.descriptionPlain, ...lists, j.data.additionalPlain].filter(Boolean).join("\n\n").trim() };
  }
  const board = AshbyBoard.safeParse(data);
  if (!board.success) throw bad();
  const job = board.data.jobs.find((x) => x.id.toLowerCase() === ref.id);
  if (!job) throw new JobImportError("That job isn't listed any more. It may have closed.", 404);
  const mode = job.workplaceType && WORKPLACE[job.workplaceType];
  const pay = job.compensation?.compensationTierSummary;
  const body = job.descriptionPlain?.trim() || htmlToText(job.descriptionHtml ?? "");
  return {
    source: ref.source, title: job.title, company: titleCase(ref.board),
    location: [job.location, mode].filter(Boolean).join(" · "),
    text: pay ? `${body}\n\nCompensation: ${pay}` : body,
  };
}

/** Text placed in the job-description box: title line first, as the requirements check expects. */
export function jobToDescription(j: ImportedJob): string {
  // Labelled lines, so the requirements check reads location and work mode.
  const head = [j.title, j.company && `Company: ${j.company}`, j.location && `Location: ${j.location}`].filter(Boolean).join("\n");
  return `${head}\n\n${j.text}`.slice(0, 50_000);
}

const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;

export async function importJob(ref: JobRef, fetchImpl: typeof fetch = fetch): Promise<ImportedJob> {
  let res: Response;
  try {
    res = await fetchImpl(apiUrl(ref), {
      headers: { accept: "application/json" },
      redirect: "error", // the fixed API host must answer itself
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
  } catch {
    throw new JobImportError("Couldn't reach the job board. Try again, or paste the description.", 502);
  }
  if (res.status === 404) throw new JobImportError("That job wasn't found. It may have closed, or the link is wrong.", 404);
  if (!res.ok) throw new JobImportError("The job board didn't answer. Try again, or paste the description.", 502);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_RESPONSE_BYTES) throw new JobImportError("That job posting is too large to import.", 502);
  const raw = await res.text();
  if (raw.length > MAX_RESPONSE_BYTES) throw new JobImportError("That job posting is too large to import.", 502);
  let data: unknown;
  try { data = JSON.parse(raw); } catch { throw new JobImportError("The job board sent back something unexpected. Paste the description instead.", 502); }
  const parsed = normalize(ref, data);
  const job = { ...parsed, title: tidy(parsed.title), location: tidy(parsed.location), text: tidy(parsed.text) };
  if (!job.text) throw new JobImportError("That posting has no description to import.", 422);
  return job;
}
