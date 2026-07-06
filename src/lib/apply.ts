import type { OptimizationResult, Resume } from "@/lib/schema";

function replaceText(current: string, before: string, after: string): string {
  if (!before) return current;
  if (current === before) return after;
  if (current.includes(before)) return current.replace(before, after);
  return current;
}

function applyReorder<T>(list: T[], from: number, to: number): T[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= list.length ||
    to >= list.length
  ) {
    return list;
  }
  const next = [...list];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/**
 * Produce the optimized resume: tailored summary swapped in, accepted
 * changes applied to matching text, and reorder suggestions applied.
 * `acceptedChangeIndexes` limits which changes apply (default: all).
 */
export function applyOptimizations(
  resume: Resume,
  result: OptimizationResult,
  acceptedChangeIndexes?: number[],
): Resume {
  const accepted = new Set(
    acceptedChangeIndexes ?? result.changes.map((_, i) => i),
  );

  let next: Resume = JSON.parse(JSON.stringify(resume)) as Resume;

  if (result.tailoredSummary) next.summary = result.tailoredSummary;

  result.changes.forEach((change, i) => {
    if (!accepted.has(i)) return;

    next.summary = replaceText(next.summary, change.before, change.after);
    next.experience = next.experience.map((exp) => ({
      ...exp,
      bullets: exp.bullets.map((b) =>
        replaceText(b, change.before, change.after),
      ),
    }));
    next.projects = next.projects.map((proj) => ({
      ...proj,
      description: replaceText(proj.description, change.before, change.after),
      bullets: proj.bullets.map((b) =>
        replaceText(b, change.before, change.after),
      ),
    }));

    if (change.section.toLowerCase().startsWith("skills")) {
      const after = change.after
        .split(/[,|•;]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (after.length > 1) next.skills = after;
    }
  });

  for (const r of result.reorderSuggestions) {
    const item = r.item.toLowerCase();
    if (item.includes("project")) {
      next = { ...next, projects: applyReorder(next.projects, r.from, r.to) };
    } else {
      next = {
        ...next,
        experience: applyReorder(next.experience, r.from, r.to),
      };
    }
  }

  return next;
}
