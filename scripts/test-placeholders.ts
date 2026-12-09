// Verifies placeholder handling: raw tokens ([X%], [NUMBER], …) are detected,
// replaced with REALISTIC context-aware estimates, tracked as suggestions,
// and never reach an exported file — while export is never blocked.
import {
  fillPlaceholdersInResume,
  fillPlaceholdersInText,
  findPlaceholders,
  findPlaceholderTokens,
  textHasEstimate,
} from "../src/lib/placeholders";
import { extractResumeText } from "../src/lib/parse";
import type { Resume } from "../src/lib/schema";

function makeResume(bullet: string): Resume {
  return {
    contact: {
      name: "Jane Doe",
      email: "jane@example.com",
      phone: "",
      location: "",
      linkedin: "",
      website: "",
    },
    summary: "Engineer with 8 years of experience.",
    experience: [
      {
        company: "Acme Corp",
        title: "Senior Engineer",
        location: "SF",
        startDate: "2019",
        endDate: "Present",
        bullets: ["Shipped the design system.", bullet],
      },
    ],
    education: [],
    skills: ["TypeScript"],
    projects: [],
    certifications: [],
    achievements: [],
  };
}

const pctOf = (s: string): number => parseInt(s, 10);

async function main() {
  /* 1. Detection still works (drives UI highlighting). */
  for (const t of ["[X%]", "[X]", "[N users]", "[NUMBER]", "[#]", "[]"]) {
    if (findPlaceholderTokens(`grew results by ${t} overall`).length !== 1)
      throw new Error(`should detect: ${t}`);
  }
  if (findPlaceholderTokens("grew results by [40%] overall").length !== 0)
    throw new Error("real number [40%] must not be flagged");
  console.log("detection OK");

  /* 2. Realistic, context-aware fills. */
  const reduce = fillPlaceholdersInText(
    "Cut deployment time by [X%] across the platform.",
  );
  if (!/by \d+% across/.test(reduce.text)) throw new Error("percent not filled: " + reduce.text);
  const reducePct = pctOf(reduce.estimates[0].value);
  if (reducePct < 10 || reducePct > 60)
    throw new Error(`efficiency gain should read plausibly, got ${reduce.estimates[0].value}`);

  const users = fillPlaceholdersInText("Onboarded [N users] to the new portal.");
  if (!/Onboarded \d+ users to/.test(users.text))
    throw new Error("count with unit not filled: " + users.text);

  const team = fillPlaceholdersInText("Led a team of [N] engineers.");
  const teamN = pctOf(team.estimates[0].value);
  if (teamN < 2 || teamN > 20) throw new Error(`team size implausible: ${team.estimates[0].value}`);

  const generic = fillPlaceholdersInText("Delivered [NUMBER] integrations.");
  if (/\[|\]/.test(generic.text)) throw new Error("raw token left: " + generic.text);
  console.log(
    "fills OK:",
    JSON.stringify([reduce.estimates[0].value, users.estimates[0].value, team.estimates[0].value, generic.estimates[0].value]),
  );

  // Deterministic: same input → same output.
  if (fillPlaceholdersInText("Cut costs by [X%].").text !== fillPlaceholdersInText("Cut costs by [X%].").text)
    throw new Error("fill must be deterministic");

  /* 3. Resume-level fill: clean output, estimates tracked with locations,
        snippet matching supports the "replaced ✓" UI state. */
  const dirty = makeResume("Improved API throughput by [X%] for key clients.");
  const { resume: filled, estimates } = fillPlaceholdersInResume(dirty);
  if (findPlaceholders(filled).length !== 0) throw new Error("filled resume still has tokens");
  if (estimates.length !== 1 || !estimates[0].location.includes("Acme Corp"))
    throw new Error("estimate location missing");
  const bulletText = filled.experience[0].bullets[1];
  if (!textHasEstimate(bulletText, estimates))
    throw new Error("snippet should match the filled bullet");
  const userEdited = bulletText.replace(estimates[0].value, "37%");
  if (textHasEstimate(userEdited, estimates))
    throw new Error("editing the number should clear the estimate flag");
  console.log("resume fill + snippet lifecycle OK (edit clears the flag)");

  /* 4. Export is NEVER blocked and outputs clean text (live server check). */
  try {
    const res = await fetch(`${process.env.TEST_BASE_URL ?? "http://localhost:3000"}/api/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: "pdf", resume: dirty }),
    });
    if (res.status !== 200)
      throw new Error(`export with placeholders must succeed, got ${res.status}`);
    const pdf = Buffer.from(await res.arrayBuffer());
    const text = await extractResumeText({
      buffer: pdf,
      mime: "application/pdf",
      filename: "x.pdf",
    });
    if (/\[[^\]]*\]/.test(text)) throw new Error("exported PDF contains a raw token");
    if (!/throughput by \d+%/.test(text))
      throw new Error("exported PDF missing the filled estimate: " + text.slice(0, 200));
    console.log("export unblocked; PDF text is clean with a realistic figure");
  } catch (e) {
    if (e instanceof TypeError) {
      if (process.env.REQUIRE_LIVE) throw new Error("REQUIRE_LIVE set but no server reachable");
      console.log("(dev server not running — skipped live export check)");
    } else {
      throw e;
    }
  }

  console.log("ALL PLACEHOLDER TESTS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
