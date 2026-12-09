// Turn pdf.js text items back into lines. Joining every item with a space put a
// whole resume on ONE line, so the LLM could not tell where one job ended and the
// next began (a second role or internship was silently merged away). pdf.js marks
// line ends with `hasEOL`; a jump in the baseline (transform[5]) also starts a line.

interface TextLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

export function itemsToLines(items: readonly unknown[]): string {
  let out = "";
  let lastY: number | undefined;
  for (const raw of items) {
    const it = raw as TextLike;
    if (typeof it.str !== "string") continue;
    const y = it.transform?.[5];
    if (lastY !== undefined && y !== undefined && Math.abs(y - lastY) > 2 && !out.endsWith("\n")) out += "\n";
    else if (out && !out.endsWith("\n") && !out.endsWith(" ") && it.str && !it.str.startsWith(" ")) out += " ";
    out += it.str;
    if (it.hasEOL) out += "\n";
    if (y !== undefined) lastY = y;
  }
  return out
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}
