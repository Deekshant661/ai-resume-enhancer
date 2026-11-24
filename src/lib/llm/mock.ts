// Deterministic mock provider (LLM_PROVIDER=mock): lets the full app run
// end-to-end with zero API keys. Produces plausible, clearly-heuristic output
// derived from the actual input text — useful for demos and local testing.
import { jobKeywords } from "@/lib/ats/keywords";
import { tokenize } from "@/lib/ats/score";
import type { InterviewPrep, Outreach, Resume } from "@/lib/schema";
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
  // First "Jan 2020 – Present"-style range, and a "City, ST" part of the header.
  const dates = text.match(
    /\b((?:[A-Z][a-z]{2,8}\.? )?(?:19|20)\d{2})\s*[-–—]\s*((?:[A-Z][a-z]{2,8}\.? )?(?:19|20)\d{2}|Present|Current)\b/,
  );
  const location =
    lines
      .slice(0, 3)
      .join(" | ")
      .split(/[|•·]/)
      .map((s) => s.trim())
      .find((s) => /^[A-Z][A-Za-z .]+, [A-Z][A-Za-z ]+$/.test(s)) ?? "";
  const bullets = lines
    .filter((l) => /^[-•*]/.test(l.trim()))
    .map((l) => l.replace(/^[-•*]\s*/, "").trim());

  return {
    contact: {
      name: lines[0]?.replace(/[—|].*$/, "").trim() ?? "",
      email,
      phone,
      location,
      linkedin: text.match(/linkedin\.com\/\S+/i)?.[0] ?? "",
      website: "",
    },
    summary:
      extractSection(lines, /^(summary|profile|objective)/i)[0] ??
      lines.slice(1, 3).join(" ").slice(0, 200),
    experience: [
      {
        // Dates live in startDate/endDate; don't repeat them in the header.
        company:
          extractSection(lines, /^(experience|employment|work history)/i)[0]
            ?.replace(dates?.[0] ?? "\u0000", "")
            .replace(/[\s|,–—-]+$/, "") || "See resume text",
        title: "",
        location: "",
        startDate: dates?.[1] ?? "",
        endDate: dates?.[2] ?? "",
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

function mockRecruiterReview(user: string) {
  const jd = user.match(/JOB DESCRIPTION:\n---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const resumeJson =
    user.match(/RESUME \(structured JSON\):\n([\s\S]*?)\n\nJOB/)?.[1] ?? "{}";
  let resume: Resume | null = null;
  try {
    resume = JSON.parse(resumeJson) as Resume;
  } catch {
    resume = null;
  }

  // Reuse the same keyword-overlap heuristic the score mock uses, so the
  // recruiter numbers move in the same direction as the ATS numbers.
  const resumeTokens = new Set(tokenize(resumeJson));
  const jdTokens = [...new Set(tokenize(jd))];
  const matched = jdTokens.filter((t) => resumeTokens.has(t)).length;
  const pct = jdTokens.length
    ? Math.round((matched / jdTokens.length) * 100)
    : 50;

  const clamp = (n: number) => Math.min(95, Math.max(20, Math.round(n)));
  const verdict =
    pct >= 65 ? "strong" : pct >= 45 ? "good" : pct >= 25 ? "moderate" : "weak";
  const projectCount = resume?.projects?.length ?? 0;
  const roleTitle = jd.split("\n")[0]?.trim().slice(0, 60) || "this role";
  const topSkill = resume?.skills?.[0] ?? "your core stack";

  return {
    verdict,
    verdictRationale: `Based on keyword and skill overlap with ${roleTitle}, this resume reads as a ${verdict} match. (Mock review — set GROQ_API_KEY or GEMINI_API_KEY for a real recruiter read.)`,
    firstImpression: `At a glance this looks like a ${topSkill}-focused candidate. The strongest signal is skill alignment; the summary and impact statements are where a recruiter's eye would linger. (mock)`,
    recruiterNote: `I would treat this as a ${verdict} candidate for ${roleTitle}. The relevant skills are present, but several bullets could show sharper measurable impact before I'd confidently move it forward. (mock note)`,
    scores: [
      {
        dimension: "Technical Match",
        score: clamp(pct + 5),
        explanation: `Roughly ${pct}% of the job's key terms appear in the resume. (mock)`,
        improve: "Mirror the JD's exact technology names where you have real experience.",
      },
      {
        dimension: "Experience Match",
        score: clamp(pct),
        explanation: "Experience direction is broadly aligned with the role. (mock)",
        improve: "Lead each role with the responsibilities closest to this job.",
      },
      {
        dimension: "Project Quality",
        score: clamp(projectCount ? 60 + projectCount * 5 : 45),
        explanation: `Detected ${projectCount} project(s). (mock)`,
        improve: "Surface the most relevant project first and quantify its outcome.",
      },
      {
        dimension: "Recruiter Confidence",
        score: clamp(pct),
        explanation: "Confidence tracks the overall match strength. (mock)",
        improve: "Tighten the summary so the positioning is unmistakable.",
      },
      {
        dimension: "Communication & Clarity",
        score: 72,
        explanation: "Structure is readable; wording could be crisper. (mock)",
        improve: "Cut filler words and start bullets with strong action verbs.",
      },
      {
        dimension: "Overall Resume Quality",
        score: clamp((pct + 72) / 2),
        explanation: "Holistic read blends match strength and presentation. (mock)",
        improve: "Address the concerns in each section below.",
      },
    ],
    sections: [
      {
        key: "technical" as const,
        title: "Technical match",
        summary: `The resume shows relevant tools, with about ${pct}% keyword overlap against the posting. (mock)`,
        strengths: [`${topSkill} is clearly present`],
        concerns: ["Some JD technologies may be missing or under-emphasized"],
        recommendations: [
          {
            what: "Add the JD's named technologies you genuinely know to your skills line",
            why: "Recruiters scan for exact tool names first",
            jdSignal: roleTitle,
          },
        ],
      },
      {
        key: "impact" as const,
        title: "Impact & metrics",
        summary: "Several bullets describe responsibilities without a measurable result. (mock)",
        strengths: ["Clear ownership is evident"],
        concerns: ["Weak/generic bullets dilute strong work"],
        recommendations: [
          {
            what: "Rewrite the weakest bullets to include scale or outcome",
            why: "Quantified impact reads as more senior and credible",
            jdSignal: "",
          },
        ],
      },
      {
        key: "story" as const,
        title: "Resume story",
        summary: `The resume positions the candidate reasonably for ${roleTitle}, though focus could be sharper. (mock)`,
        strengths: ["A coherent through-line is present"],
        concerns: ["Mixing unrelated domains can blur the target role"],
        recommendations: [
          {
            what: "Reorder experience and projects to foreground role-relevant work",
            why: "A focused narrative helps a recruiter place you quickly",
            jdSignal: roleTitle,
          },
        ],
      },
    ],
  };
}

/** Resume + JD from the shared "RESUME (structured JSON) / JOB DESCRIPTION" user format. */
function resumeAndJd(user: string): { resume: Resume; jd: string } {
  return {
    jd: user.match(/JOB DESCRIPTION:\n---\n([\s\S]*?)\n---/)?.[1] ?? "",
    resume: JSON.parse(user.match(/RESUME \(structured JSON\):\n([\s\S]*?)\n\nJOB/)?.[1] ?? "{}") as Resume,
  };
}

function mockOutreach(user: string): Outreach {
  const { resume, jd } = resumeAndJd(user);
  const role = jd.split("\n").find((l) => l.trim())?.trim() ?? "this role";
  const job = resume.experience?.[0];
  const skills = jobKeywords(resume, jd).matched.slice(0, 3).join(", ");
  const at = [job?.title, job?.company].filter(Boolean).join(" at ") || "an engineer";
  const proof = job?.bullets?.[0] ?? "";
  return {
    linkedinNote: `Hi, I'm applying for the ${role} role. I'm ${at}, working with ${skills}. Would be glad to connect. (mock)`,
    emailSubject: `${role}: ${resume.contact?.name ?? "application"} (mock)`,
    emailBody: `Hi,\n\nI'm applying for the ${role} role. I'm currently ${at}, where I work with ${skills}.${proof ? ` Most recently: ${proof}.` : ""}\n\nWould you be open to a short chat, or could you point me to the right person?\n\nThanks,\n${resume.contact?.name ?? ""}\n(mock)`,
  };
}

function mockInterviewPrep(user: string): InterviewPrep {
  const { resume, jd } = resumeAndJd(user);
  const { matched, missing } = jobKeywords(resume, jd);
  const role = jd.split("\n").find((l) => l.trim())?.trim() ?? "this role";
  const job = resume.experience?.[0];
  const bullet = job?.bullets?.[0] ?? "";
  const skill = (i: number) => matched[i] ?? resume.skills?.[i] ?? "your core stack";
  const tech = (s: string) => ({
    category: "technical" as const,
    question: `Walk me through how you have used ${s} in production. (mock)`,
    why: `The posting for ${role} lists ${s}.`,
    answerPoints: [bullet, `${s} is on your resume`].filter(Boolean),
  });
  return {
    questions: [
      tech(skill(0)),
      tech(skill(1)),
      tech(skill(2)),
      {
        category: "experience",
        question: `What was your biggest contribution at ${job?.company ?? "your last role"}? (mock)`,
        why: "Checks that your experience maps to the role's responsibilities.",
        answerPoints: (job?.bullets ?? []).slice(0, 3),
      },
      {
        category: "experience",
        question: `Why are you a fit for ${role}? (mock)`,
        why: "Tests whether you can connect your background to this job.",
        answerPoints: [`${job?.title ?? "Your role"} at ${job?.company ?? "your employer"}`, `Skills: ${matched.slice(0, 4).join(", ")}`],
      },
      {
        category: "behavioral",
        question: "Tell me about a time you disagreed with a technical decision. (mock)",
        why: "Probes collaboration and judgment.",
        answerPoints: ["Situation, the options, what you did, and the outcome"],
      },
      {
        category: "behavioral",
        question: "Describe a project that did not go to plan. (mock)",
        why: "Probes ownership and learning.",
        answerPoints: ["Pick a real example from the resume and be specific about what you changed"],
      },
      {
        category: "gap",
        question: missing.length ? `The role asks for ${missing[0]}. What is your experience with it? (mock)` : "Which part of this role would be newest to you? (mock)",
        why: "The posting asks for something the resume does not show.",
        answerPoints: ["Say honestly that it is new to you", `Point to related work: ${skill(0)}`, "Explain how you would ramp up"],
      },
    ],
  };
}

export class MockLLMProvider implements LLMProvider {
  readonly name = "mock";

  async complete(opts: CompleteOptions): Promise<string> {
    if (opts.system.includes("resume parser"))
      return JSON.stringify(mockParseResume(opts.user));
    // Check the recruiter review BEFORE the "ATS" branch — its prompt mentions
    // ATS but must not be routed to the score mock.
    if (opts.system.includes("outreach writer"))
      return JSON.stringify(mockOutreach(opts.user));
    if (opts.system.includes("interview coach"))
      return JSON.stringify(mockInterviewPrep(opts.user));
    if (opts.system.includes("senior hiring manager"))
      return JSON.stringify(mockRecruiterReview(opts.user));
    if (opts.system.includes("ATS"))
      return JSON.stringify(mockScoreAndGaps(opts.user));
    if (opts.system.includes("elite resume writer"))
      return JSON.stringify(mockRewrite(opts.user));
    return JSON.stringify(mockCoverLetter(opts.user));
  }
}
