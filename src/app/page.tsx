import Link from "next/link";
import { Button } from "@/components/ui/button";

/* A labelled specimen of the output. Synthetic: no real person, no real scores. */
const SAMPLE_PLATFORMS = [
  ["Workday", 72],
  ["Taleo", 61],
  ["SuccessFactors", 68],
  ["iCIMS", 74],
  ["Greenhouse", 77],
  ["Lever", 79],
] as const;

function Specimen() {
  return (
    <figure className="mx-auto w-full max-w-[420px] lg:mx-0 lg:ml-auto">
      <div
        className="border border-foreground/80 bg-white p-4 text-neutral-900 dark:bg-neutral-200 sm:p-6 lg:aspect-[210/297]"
      >
        <div className="flex h-full flex-col">
          <p className="text-xl font-semibold leading-tight">
            Moderate match
          </p>
          <p className="mt-2 text-[13px] leading-snug text-neutral-700">
            Strong on AWS projects, thin on production ownership. Add one
            measured outcome to the first role.
          </p>

          <table className="mt-5 w-full border-t border-neutral-900 text-[13px]">
            <caption className="sr-only">Sample ATS platform scores</caption>
            <tbody>
              {SAMPLE_PLATFORMS.map(([name, score]) => (
                <tr key={name} className="border-b border-neutral-300">
                  <th scope="row" className="py-1.5 text-left font-normal">
                    {name}
                  </th>
                  <td className="num py-1.5 text-right font-semibold">
                    {score}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-5 text-[13px] font-semibold">Gaps found</p>
          <ul className="mt-1 border-t border-neutral-900 text-[13px]">
            {["Terraform", "Infrastructure as code", "Docker"].map((g) => (
              <li key={g} className="border-b border-neutral-300 py-1.5">
                {g}
              </li>
            ))}
          </ul>

          <div className="mt-auto flex items-end justify-between border-t border-neutral-900 pt-3 text-xs">
            <span className="num">A4 · 210 × 297 mm</span>
            <span className="font-semibold">Fits 1 page</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-muted-foreground">
        Sample layout with made-up numbers, not a real resume.
      </figcaption>
    </figure>
  );
}

const PROOF = [
  {
    title: "It never invents experience",
    body: "Every change is shown next to the original with the reason. A number the AI adds is flagged as an estimate for you to confirm, and claims your dates cannot support, like years of experience, are removed.",
  },
  {
    title: "A recruiter's verdict, not only a keyword score",
    body: "You get a shortlist verdict with strengths and concerns, plus a score for how Workday, Taleo, SuccessFactors, iCIMS, Greenhouse and Lever would each read your resume.",
  },
  {
    title: "The preview is the file",
    body: "One layout engine draws both the preview and the PDF or DOCX, so what you see is what downloads. It fits one page by adjusting spacing and low-relevance bullets, never your contact details or latest role.",
  },
] as const;

const STEPS = [
  ["Add", "Drop a PDF or DOCX, or paste text, then paste the job description."],
  ["Read", "Get the verdict, the scores, the gaps and the suggested rewrites."],
  ["Fix", "Accept or reject each change, edit on the live page, export."],
] as const;

export default function LandingPage() {
  return (
    <main>
      <section className="border-b border-foreground/80">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:py-24">
          <div className="lg:col-span-7">
            <h1 className="text-balance text-[2.5rem] font-semibold leading-[1.02] sm:text-6xl lg:text-[4.5rem]">
              Would a recruiter shortlist you for this job?
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed">
              Paste a job description and your resume. Get an honest verdict,
              how six ATS platforms would score you, and exactly what to fix,
              without anything made up.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button asChild size="lg">
                <Link href="/upload">Check my resume</Link>
              </Button>
              <a
                href="#proof"
                className="text-[15px] underline decoration-foreground/40 underline-offset-4 hover:decoration-mark"
              >
                See what it checks
              </a>
            </div>
            <p className="mt-6 max-w-xl text-sm text-muted-foreground">
              Free, no account. Your file is read in your browser; only the
              extracted text goes to the AI step, and nothing is stored.
            </p>
          </div>
          <div className="lg:col-span-5">
            <Specimen />
          </div>
        </div>
      </section>

      <section id="proof" className="border-b border-border">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <h2 className="py-10 text-3xl font-semibold sm:text-4xl">
            Three things a generic AI resume tool can&apos;t say together
          </h2>
          <dl className="border-t border-foreground/80">
            {PROOF.map((p) => (
              <div
                key={p.title}
                className="grid gap-2 border-b border-border py-8 last:border-b-0 lg:grid-cols-12 lg:gap-10"
              >
                <dt className="text-xl font-semibold lg:col-span-5">
                  {p.title}
                </dt>
                <dd className="max-w-2xl leading-relaxed text-muted-foreground lg:col-span-7">
                  {p.body}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-3xl font-semibold sm:text-4xl">How it works</h2>
          <ol className="mt-8 grid gap-8 border-t border-foreground/80 pt-6 md:grid-cols-3">
            {STEPS.map(([title, body]) => (
              <li key={title}>
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="mt-2 max-w-sm leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="limits" className="border-b border-border">
        <div className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-10">
          <h2 className="text-3xl font-semibold lg:col-span-5">
            What the scores are not
          </h2>
          <p className="max-w-2xl leading-relaxed text-muted-foreground lg:col-span-7">
            The platform scores are approximations built from public
            documentation, not the vendors&apos; real algorithms. No score here
            predicts a real hiring decision. Treat them as a checklist of what
            to improve, and confirm every estimated number before you send.
          </p>
        </div>
      </section>

      <section>
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-5 px-4 py-14 sm:px-6 sm:py-20">
          <h2 className="max-w-2xl text-3xl font-semibold sm:text-5xl">
            Know before you apply.
          </h2>
          <Button asChild size="lg">
            <Link href="/upload">Check my resume</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
