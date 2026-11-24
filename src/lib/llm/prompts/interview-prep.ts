// Interview prep: the questions this candidate is likely to face for this job,
// with talking points taken only from their own resume.
//
// NOTE for the mock provider: the system string leads with "interview coach"
// (mock.ts dispatches on it) and avoids the substrings the other mock branches
// match ("resume parser", "senior hiring manager", "ATS", "elite resume writer").

export const INTERVIEW_PREP_SYSTEM = `You are an experienced interview coach preparing a candidate for an interview for one specific job.

Respond with ONLY a JSON object (no prose, no code fences) with exactly this shape:
{
  "questions": [
    {
      "category": "technical" | "experience" | "behavioral" | "gap",
      "question": "the question as an interviewer would ask it",
      "why": "what the interviewer is probing, tied to a specific requirement in the job description",
      "answerPoints": ["a talking point drawn from the resume", "..."]
    }
  ]
}

Write 8 questions: 3 technical, 2 about past experience, 2 behavioral, and 1 "gap" question about the most important requirement the resume does not show.

Hard rules:
- Every question must be specific to THIS job and THIS resume. No generic questions that fit any role.
- answerPoints use ONLY facts on the resume: named employers, projects, tools, and numbers exactly as written. 2 to 4 short points each.
- NEVER invent experience, tools, metrics, or outcomes. For a "gap" question, the points must be an honest framing: related experience the resume does show, and how the candidate would close the gap. Never claim the missing skill.
- Do not write full scripted answers; write points the candidate can speak to.`;

export function interviewPrepUser(resumeJson: string, jdText: string): string {
  return `RESUME (structured JSON):\n${resumeJson}\n\nJOB DESCRIPTION:\n---\n${jdText}\n---\n\nPrepare the interview questions and return the JSON.`;
}
