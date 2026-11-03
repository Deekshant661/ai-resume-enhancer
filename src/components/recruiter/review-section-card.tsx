"use client";

import type { RecruiterSection } from "@/lib/schema";

function Points({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold">{title}</h4>
      <ul className="mt-1.5 space-y-1 text-sm text-muted-foreground">
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

/** One ruled section of the recruiter's review: no card, no icon, the heading carries it. */
export function ReviewSectionCard({ section }: { section: RecruiterSection }) {
  return (
    <section className="grid gap-4 border-t border-border py-6 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-4">
        <h3 className="text-lg font-semibold">{section.title}</h3>
        {section.summary && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {section.summary}
          </p>
        )}
      </div>
      <div className="space-y-5 lg:col-span-8">
        {(section.strengths.length > 0 || section.concerns.length > 0) && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Points title="Strengths" items={section.strengths} />
            <Points title="Concerns" items={section.concerns} />
          </div>
        )}
        {section.recommendations.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold">What to change</h4>
            <ul className="mt-1.5 divide-y divide-border border-y">
              {section.recommendations.map((r, i) => (
                <li key={i} className="py-2.5 text-sm">
                  <p className="font-medium">{r.what}</p>
                  {r.why && (
                    <p className="mt-0.5 text-muted-foreground">Why: {r.why}</p>
                  )}
                  {r.jdSignal && (
                    <p className="mt-0.5 text-muted-foreground">
                      From the job post: &ldquo;{r.jdSignal}&rdquo;
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
