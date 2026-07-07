// Deterministic mock provider (LLM_PROVIDER=mock): lets the full app run
// end-to-end with zero API keys. Produces plausible, clearly-heuristic output
// derived from the actual input text — useful for demos and local testing.
import { tokenize } from "@/lib/ats/score";
import type { Resume } from "@/lib/schema";
import type { CompleteOptions, LLMProvider } from "./provider";

function extractSection(lines: string[], header: RegExp): string[] {
  const start = lines.findIndex((l) => header.test(l.trim()));
  if (start === -1) return [];
  const out: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/^[A-Z][A-Za-z ]{2,30}:?$/.test(line) && line.length < 32) break;
    if (line) out.push(line);
  }
  return out;
}

function mockParseResume(raw: string): Resume {
  const text = raw.replace(/^Parse this resume[\s\S]*?---\n/, "").replace(/\n---[\s\S]*$/, "");
  const lines = text.split("\n").filter((l) => l.trim());
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? "";
  const phone = text.match(/(\+?\d[\d ()-]{7,}\d)/)?.[0] ?? "";
  const skillsLine = lines.find((l) => /^skills\b/i.test(l.trim()));
  const skills = skillsLine
    ? skillsLine
        .replace(/^skills:?\s*/i, "")
        .split(/[,|•;]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const bullets = lines
    .filter((l) => /^[-•*]/.test(l.trim()))
    .map((l) => l.replace(/^[-•*]\s*/, "").trim());

  return {
    contact: {
      name: lines[0]?.replace(/[—|].*$/, "").trim() ?? "",
      email,
      phone,
      location: "",
      linkedin: text.match(/linkedin\.com\/\S+/i)?.[0] ?? "",
      website: "",
    },
    summary:
      extractSection(lines, /^(summary|profile|objective)/i)[0] ??
      lines.slice(1, 3).join(" ").slice(0, 200),
    experience: [
      {
        company:
          extractSection(lines, /^(experience|employment|work history)/i)[0] ??
          "See resume text",
        title: "",
        location: "",
        startDate: "",
        endDate: "",
        bullets: bullets.length ? bullets : lines.slice(0, 3),
      },
    ],
    education: [],
    skills,
    projects: [],
    certifications: [],
  };
}

function mockScoreAndGaps(user: string) {
  const jd = user.match(/JOB DESCRIPTION:\n---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const resumeJson = user.match(/RESUME \(structured JSON\):\n([\s\S]*?)\n\nJOB/)?.[1] ?? "{}";
  const resumeTokens = new Set(tokenize(resumeJson));
  const jdTokens = [...new Set(tokenize(jd))];
  const missing = jdTokens.filter((t) => !resumeTokens.has(t) && t.length >= 4);
  const matched = jdTokens.length - missing.length;
  const pct = jdTokens.length
    ? Math.round((matched / jdTokens.length) * 100)
    : 50;

  return {
    semanticScore: Math.min(95, Math.max(20, pct + 10)),
    subScores: {
      keywordMatch: pct,
      skillsCoverage: Math.min(100, pct + 5),
      formatting: 80,
      quantification: 50,
    },
    gaps: missing.slice(0, 6).map((name, i) => ({
      type: "keyword" as const,
      name,
      importance: i < 2 ? ("high" as const) : ("medium" as const),
      suggestion: `The job description emphasizes "${name}" — surface it if you have genuine experience. (mock analysis)`,
    })),
  };
}

function condense(bullet: string): string {
  const words = bullet
    .replace(/\((.*?)\)/g, "")
    .split(/\s+/)
    .filter((w) => !/^(the|a|an|very|successfully|effectively|various|multiple)$/i.test(w));
  return words.slice(0, 10).join(" ").replace(/[,;:]$/, "");
}

function mockBulletMeta(resume: Resume | null, jd: string, changedBullet?: { before: string; after: string }) {
  if (!resume) return [];
  const jdTokens = new Set(tokenize(jd));
  const bullets = [
    ...resume.experience.flatMap((e) => e.bullets),
    ...resume.projects.flatMap((p) => p.bullets),
  ];
  return bullets.map((original) => {
    const text =
      changedBullet && original === changedBullet.before
        ? changedBullet.after
        : original;
    const tokens = tokenize(text);
    const overlap = tokens.filter((t) => jdTokens.has(t)).length;
    const relevanceScore = tokens.length
      ? Math.min(0.95, Math.round((overlap / tokens.length) * 100) / 100 + 0.15)
      : 0.3;
    return { text, relevanceScore, condensedVersion: condense(text) };
  });
}

function mockRewrite(user: string) {
  const resumeJson = user.match(/RESUME \(structured JSON\):\n([\s\S]*?)\n\nJOB/)?.[1] ?? "{}";
  const jd = user.match(/JOB DESCRIPTION:\n---\n([\s\S]*?)\n---/)?.[1] ?? "";
  let resume: Resume | null = null;
  try {
    resume = JSON.parse(resumeJson) as Resume;
  } catch {
    resume = null;
  }
  const firstBullet = resume?.experience?.[0]?.bullets?.[0] ?? "";
  const skills = resume?.skills?.slice(0, 3).join(", ") || "core skills";
  const changedBullet = firstBullet
    ? {
        before: firstBullet,
        after: `${firstBullet.replace(/\.$/, "")}, improving results by [X%].`,
      }
    : undefined;

  return {
    bulletMeta: mockBulletMeta(resume, jd, changedBullet),
    changes: changedBullet
      ? [
          {
            section: "experience (bullet 1)",
            before: changedBullet.before,
            after: changedBullet.after,
            rationale:
              "Adds a quantified-impact placeholder ([X%]) for you to confirm with a real figure. (mock suggestion)",
          },
        ]
      : [],
    reorderSuggestions: [],
    tailoredSummary: `Professional with hands-on experience in ${skills}, aligned to this role's requirements. (mock summary — connect an LLM key for a real one)`,
  };
}

function mockCoverLetter(user: string) {
  const jd = user.match(/JOB DESCRIPTION:\n---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const firstLine = jd.split("\n")[0]?.slice(0, 80) ?? "the role";
  return {
    coverLetter: `Dear Hiring Team,\n\nI am excited to apply for ${firstLine}. My background aligns with the core requirements of the position, and I would welcome the chance to contribute from day one.\n\nIn previous roles I have delivered measurable results in the areas this position emphasizes. I focus on clear communication, dependable execution, and continuous improvement.\n\nI would appreciate the opportunity to discuss how my experience maps to your needs.\n\n(Mock letter — set GROQ_API_KEY or GEMINI_API_KEY for a real, personalized cover letter.)\n\nSincerely,\nYour Candidate`,
  };
}

export class MockLLMProvider implements LLMProvider {
  readonly name = "mock";

  async complete(opts: CompleteOptions): Promise<string> {
    if (opts.system.includes("resume parser"))
      return JSON.stringify(mockParseResume(opts.user));
    if (opts.system.includes("ATS"))
      return JSON.stringify(mockScoreAndGaps(opts.user));
    if (opts.system.includes("elite resume writer"))
      return JSON.stringify(mockRewrite(opts.user));
    return JSON.stringify(mockCoverLetter(opts.user));
  }
}
