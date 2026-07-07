// Verifies unresolved placeholders ([X%], [NUMBER], …) are detected in the
// resume model and caught before export.
import {
  findPlaceholders,
  findPlaceholderTokens,
  isPlaceholderContent,
} from "../src/lib/placeholders";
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
  };
}

async function main() {
  /* 1. Token-level detection. */
  const positive = ["[X%]", "[X]", "[x]", "[N]", "[N users]", "[NUMBER]", "[TEAM SIZE]", "[METRIC]", "[#]", "[]", "[XX%]"];
  for (const t of positive) {
    if (findPlaceholderTokens(`improved results by ${t} this year`).length !== 1)
      throw new Error(`should detect placeholder: ${t}`);
  }
  const negative = ["[40%]", "[2019]", "(X%)", "[Java certified]", "no brackets at all"];
  for (const t of negative) {
    if (findPlaceholderTokens(`context ${t} context`).length !== 0)
      throw new Error(`false positive on: ${t}`);
  }
  if (isPlaceholderContent("40%")) throw new Error("real number flagged");
  console.log("token detection OK (11 placeholder shapes, 5 non-placeholders)");

  /* 2. Model-level scan finds location + token. */
  const dirty = makeResume("Led a team of 5, improving deploy speed by [X%].");
  const hits = findPlaceholders(dirty);
  if (hits.length !== 1) throw new Error(`expected 1 hit, got ${hits.length}`);
  if (hits[0].token !== "[X%]") throw new Error("wrong token");
  if (!hits[0].location.includes("Acme Corp") || !hits[0].location.includes("bullet 2"))
    throw new Error(`location not descriptive: ${hits[0].location}`);
  if (hits[0].path !== "experience.0.bullets.1") throw new Error("wrong path");
  console.log("model scan OK:", hits[0].token, "at", hits[0].location);

  const clean = makeResume("Led a team of 5, improving deploy speed by 42%.");
  if (findPlaceholders(clean).length !== 0)
    throw new Error("clean resume should have no hits");
  console.log("clean resume passes");

  /* 3. Pre-export guard: /api/export returns 422 and names the fields
        (requires dev server on :3000). */
  try {
    const res = await fetch("http://localhost:3000/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: "pdf", resume: dirty }),
    });
    if (res.status !== 422) throw new Error(`expected 422, got ${res.status}`);
    const data = (await res.json()) as {
      error: string;
      placeholders: { location: string; token: string }[];
    };
    if (!data.placeholders?.length || data.placeholders[0].token !== "[X%]")
      throw new Error("422 body should name the placeholder");
    console.log("export blocked with 422:", JSON.stringify(data.placeholders));

    const okRes = await fetch("http://localhost:3000/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: "pdf", resume: clean }),
    });
    if (okRes.status !== 200) throw new Error(`clean export failed: ${okRes.status}`);
    console.log("clean resume exports fine (200)");
  } catch (e) {
    if (e instanceof TypeError) {
      console.log("(dev server not running — skipped live /api/export check)");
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
