import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  FileDown,
  Gauge,
  PencilRuler,
  Ruler,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Signature graphic: the product's fit engine, drawn as a blueprint —  */
/* a measured resume page with annotations, boundary, and score.        */
/* ------------------------------------------------------------------ */

function Line({ w, bold = false }: { w: string; bold?: boolean }) {
  return (
    <div
      className={`h-1.5 rounded-full ${bold ? "bg-slate-700" : "bg-slate-300"}`}
      style={{ width: w }}
    />
  );
}

function MeasuredResume() {
  return (
    <div className="relative mx-auto w-full max-w-[400px] select-none" aria-hidden>
      {/* glow */}
      <div className="absolute -inset-8 rounded-[40px] bg-indigo-500/20 blur-3xl" />

      {/* the page */}
      <div className="relative rotate-[-1.5deg] rounded-lg bg-white p-6 shadow-2xl shadow-indigo-950/50 sm:p-7">
        {/* score chip */}
        <div className="absolute -right-5 -top-5 flex h-16 w-16 items-center justify-center rounded-full border-4 border-emerald-400 bg-white shadow-lg">
          <div className="text-center leading-none">
            <div className="font-mono text-lg font-bold text-slate-900">87</div>
            <div className="text-[8px] font-medium uppercase tracking-wide text-slate-500">
              match
            </div>
          </div>
        </div>

        {/* contact block */}
        <div className="flex flex-col items-center gap-1.5 pb-4">
          <div className="h-2.5 w-28 rounded-full bg-slate-800" />
          <div className="h-1.5 w-44 rounded-full bg-slate-300" />
        </div>

        {/* summary section */}
        <div className="space-y-1.5 border-t border-slate-200 pt-3">
          <Line w="34%" bold />
          <Line w="100%" />
          <Line w="88%" />
        </div>

        {/* experience section with measurement annotation */}
        <div className="relative mt-4 space-y-1.5 border-t border-slate-200 pt-3">
          <Line w="40%" bold />
          <Line w="95%" />
          <div className="flex items-center gap-2">
            <Line w="70%" />
            <span className="whitespace-nowrap rounded bg-sky-100 px-1 py-0.5 font-mono text-[8px] font-semibold text-sky-700">
              relevance 0.9
            </span>
          </div>
          <Line w="82%" />
          {/* margin measurement */}
          <div className="absolute -left-6 bottom-0 top-3 hidden w-px border-l border-dashed border-sky-400 sm:block">
            <span className="absolute -left-3 top-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap font-mono text-[8px] text-sky-500">
              0.5in
            </span>
          </div>
        </div>

        {/* skills */}
        <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-3">
          <Line w="24%" bold />
          <div className="flex gap-1.5">
            {["w-10", "w-14", "w-8", "w-12"].map((w, i) => (
              <div key={i} className={`h-3 ${w} rounded-full bg-indigo-100`} />
            ))}
          </div>
        </div>

        {/* one-page boundary */}
        <div className="relative mt-5 border-t-2 border-dashed border-rose-400">
          <span className="absolute right-0 top-1 font-mono text-[9px] font-semibold text-rose-500">
            page 1 ends here
          </span>
        </div>

        {/* fits badge */}
        <div className="mt-5 flex justify-center pb-1">
          <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
            ✓ Fits on 1 page
          </span>
        </div>
      </div>

      {/* font annotation */}
      <div className="absolute -right-2 bottom-16 hidden rotate-2 rounded-md border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 font-mono text-[10px] text-sky-300 shadow-xl backdrop-blur sm:block">
        body 11pt → 10.5pt
      </div>

      {/* recruiter verdict pill */}
      <div className="absolute -left-3 top-14 flex rotate-[-3deg] items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-700 shadow-xl sm:-left-6">
        <UserCheck className="h-3.5 w-3.5" />
        Recruiter: Strong match
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

const FEATURES = [
  {
    icon: UserCheck,
    title: "AI Recruiter Review",
    body: "A hiring manager's read of your resume for this job: a verdict, a first impression, a section-by-section critique, and scores across ~10 dimensions — every recommendation explained.",
  },
  {
    icon: Gauge,
    title: "ATS match score",
    body: "A 0–100 score blending a deterministic keyword model with a recruiter-style AI review — plus the skill and keyword gaps you can act on.",
  },
  {
    icon: Sparkles,
    title: "Transparent rewrites",
    body: "Only weak sections get rewritten — side by side with the original and a plain-English reason for every change.",
  },
  {
    icon: Ruler,
    title: "One-page fit engine",
    body: "Real font metrics measure your rendered page, then spacing, margins, and low-relevance bullets adjust until it fits.",
  },
  {
    icon: PencilRuler,
    title: "Live editor",
    body: "Click any line to edit it on a preview that is provably identical to the exported file. Drag to reorder anything.",
  },
  {
    icon: FileDown,
    title: "ATS-safe exports",
    body: "Clean single-column PDF and DOCX with standard headings — what the preview shows is exactly what downloads.",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Upload & paste",
    body: "Drop in your resume (PDF or DOCX) and paste the job description you're targeting.",
  },
  {
    num: "02",
    title: "Get your recruiter review",
    body: "A hiring manager's verdict, dimension-by-dimension scores, and a section-by-section critique — plus your ATS score and honest rewrites.",
  },
  {
    num: "03",
    title: "Edit & export",
    body: "Fine-tune on a live one-page preview, grab the tailored cover letter, and download PDF or DOCX.",
  },
];

export default function LandingPage() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(52% 60% at 78% 18%, rgba(99,102,241,0.28) 0%, transparent 70%), radial-gradient(40% 45% at 12% 88%, rgba(56,189,248,0.12) 0%, transparent 70%)",
          }}
        />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-20 pt-28 sm:px-6 lg:grid-cols-2 lg:gap-8 lg:pb-28 lg:pt-36">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Free · No signup · Never stored
            </p>
            <h1 className="text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Would a recruiter shortlist you? Find out before you apply.
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-slate-300 sm:text-lg">
              Paste a job description and get an <span className="text-white">AI Recruiter Review</span> —
              a hiring manager&apos;s honest verdict, scored across every
              dimension, with the strengths, concerns, and fixes spelled out.
              Then an ATS score, transparent rewrites, and a guaranteed
              one-page export — never inventing your experience.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="h-12 px-7 text-base">
                <Link href="/upload">
                  Optimize my resume
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 border-white/20 bg-transparent px-7 text-base text-white hover:bg-white/10 hover:text-white"
              >
                <a href="#how-it-works">How it works</a>
              </Button>
            </div>
          </div>
          <MeasuredResume />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-slate-50 py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            What you get
          </p>
          <h2 className="mt-2 max-w-2xl text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Everything between “here’s my resume” and “here’s the offer.”
          </h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="group rounded-xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <f.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-semibold text-foreground">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            How it works
          </p>
          <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Three steps, a few minutes.
          </h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.num} className="relative">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-primary">
                    {s.num}
                  </span>
                  {i < STEPS.length - 1 && (
                    <span
                      className="hidden h-px flex-1 bg-border md:block"
                      aria-hidden
                    />
                  )}
                </div>
                <h3 className="mt-3 text-lg font-semibold text-foreground">
                  {s.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {s.body}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-14 rounded-xl border bg-slate-50 px-6 py-5 text-sm leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Honesty guardrail:</span>{" "}
            the AI never invents employers, titles, dates, or numbers. Where a
            metric would help, it fills in a clearly flagged estimate for you to
            confirm — and everything it changes comes with the reason why.
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-ink py-20 text-white sm:py-24">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-4 text-center sm:px-6">
          <h2 className="max-w-2xl text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            Land more interviews with a resume that fits.
          </h2>
          <p className="mt-4 max-w-xl text-pretty text-slate-300">
            Takes about a minute per application. Free, open source, and your
            resume never leaves the request.
          </p>
          <Button asChild size="lg" className="mt-8 h-12 px-7 text-base">
            <Link href="/upload">
              Get started
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
