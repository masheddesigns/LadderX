import type { ResumeDocument } from "../types";

export interface AtsCheckItem {
  label: string;
  passed: boolean;
  detail: string;
}

export interface AtsEvaluation {
  overallScore: number; // 0-100
  grade: "Excellent" | "Strong" | "Needs Work";
  checks: AtsCheckItem[];
  jdMatchScore: number | null; // 0-100 if JD provided
  matchedKeywords: string[];
  missingKeywords: string[];
}

const ACTION_VERBS = new Set([
  "accelerated",
  "architected",
  "built",
  "collaborated",
  "conducted",
  "converted",
  "created",
  "delivered",
  "designed",
  "developed",
  "directed",
  "established",
  "improved",
  "launched",
  "led",
  "managed",
  "mapped",
  "modernized",
  "optimized",
  "owned",
  "partnered",
  "prototyped",
  "published",
  "redesigned",
  "reduced",
  "scaled",
  "shipped",
  "simplified",
  "streamlined",
  "translated",
  "validated",
]);

const STOP_WORDS = new Set([
  "about",
  "above",
  "across",
  "after",
  "all",
  "along",
  "always",
  "among",
  "and",
  "any",
  "are",
  "around",
  "based",
  "build",
  "building",
  "but",
  "can",
  "comfortable",
  "company",
  "create",
  "creating",
  "cross",
  "design",
  "designed",
  "designer",
  "designing",
  "education",
  "every",
  "experience",
  "features",
  "focus",
  "focused",
  "for",
  "from",
  "functional",
  "great",
  "have",
  "high",
  "how",
  "including",
  "into",
  "join",
  "knowledge",
  "large",
  "lead",
  "leads",
  "looking",
  "make",
  "more",
  "most",
  "must",
  "need",
  "nice",
  "not",
  "other",
  "our",
  "over",
  "people",
  "product",
  "products",
  "related",
  "required",
  "responsibilities",
  "role",
  "share",
  "should",
  "skills",
  "software",
  "strong",
  "team",
  "teams",
  "that",
  "the",
  "their",
  "them",
  "they",
  "this",
  "through",
  "time",
  "tools",
  "user",
  "users",
  "using",
  "what",
  "when",
  "where",
  "which",
  "while",
  "will",
  "with",
  "work",
  "working",
  "years",
  "you",
  "your",
]);

function getFullResumeText(resume: ResumeDocument): string {
  return [
    resume.headline,
    resume.summary,
    ...resume.skills.map((s) => `${s.label} ${s.items}`),
    ...resume.experience.flatMap((e) => [
      e.company,
      e.role,
      e.subtitle,
      ...e.bullets,
    ]),
    ...resume.projects.map((p) => `${p.name} ${p.description}`),
    ...resume.education.map((e) => `${e.degree} ${e.school}`),
    ...resume.certifications,
  ]
    .join(" ")
    .toLowerCase();
}

export function evaluateAtsScore(
  resume: ResumeDocument,
  jdText = ""
): AtsEvaluation {
  const checks: AtsCheckItem[] = [];
  let score = 0;

  // 1. Contact & Links (20 pts)
  const hasEmail = Boolean(resume.email.trim());
  const hasPhone = Boolean(resume.phone.trim());
  const hasProfileLink = Boolean(
    resume.linkedinUrl.trim() ||
      resume.portfolioUrl.trim() ||
      resume.githubUrl.trim()
  );
  const contactPts =
    (hasEmail ? 8 : 0) + (hasPhone ? 6 : 0) + (hasProfileLink ? 6 : 0);
  score += contactPts;
  checks.push({
    label: "Contact & Links",
    passed: contactPts >= 14,
    detail:
      contactPts === 20
        ? "Email, phone, and profile links present"
        : "Add email, phone, and at least one LinkedIn/Portfolio link",
  });

  // 2. Summary (15 pts)
  const summaryWords = resume.summary.trim().split(/\s+/).filter(Boolean).length;
  const summaryOk = summaryWords >= 20 && summaryWords <= 110;
  score += summaryOk ? 15 : summaryWords > 0 ? 8 : 0;
  checks.push({
    label: "Summary Length",
    passed: summaryOk,
    detail:
      summaryWords === 0
        ? "Missing summary section"
        : summaryOk
          ? `${summaryWords} words (ideal 20–110 words)`
          : `${summaryWords} words (aim for 20–110 words)`,
  });

  // 3. Experience & Quantified Impact (30 pts)
  const bullets = resume.experience.flatMap((e) =>
    e.bullets.filter((b) => b.trim())
  );
  const metricBullets = bullets.filter((b) =>
    /\d+[%+kKmMxX★*]?|\b\d{2,}\b/.test(b)
  );
  const actionBullets = bullets.filter((b) => {
    const words = b.toLowerCase().split(/\s+/);
    return words.some((w) => ACTION_VERBS.has(w.replace(/[^a-z]/g, "")));
  });
  const expPts =
    (bullets.length >= 3 ? 10 : bullets.length > 0 ? 5 : 0) +
    (metricBullets.length >= 2 ? 10 : metricBullets.length === 1 ? 5 : 0) +
    (actionBullets.length >= 3 ? 10 : actionBullets.length > 0 ? 5 : 0);
  score += expPts;
  checks.push({
    label: "Impact & Metrics",
    passed: metricBullets.length >= 2 && actionBullets.length >= 3,
    detail: `${metricBullets.length} quantified bullets · ${actionBullets.length} action-verb bullets`,
  });

  // 4. Core Skills & Education (20 pts)
  const validSkills = resume.skills.filter((s) => s.items.trim()).length;
  const validEdu = resume.education.filter(
    (e) => e.degree.trim() || e.school.trim()
  ).length;
  const structPts = (validSkills >= 1 ? 12 : 0) + (validEdu >= 1 ? 8 : 0);
  score += structPts;
  checks.push({
    label: "Skills & Education",
    passed: structPts === 20,
    detail: `${validSkills} ${validSkills === 1 ? "skill group" : "skill groups"} · ${validEdu} ${validEdu === 1 ? "education entry" : "education entries"}`,
  });

  // 5. ATS Parsing Safety (15 pts)
  const isSingleColumn = resume.template !== "sidebar";
  score += isSingleColumn ? 15 : 8;
  checks.push({
    label: "ATS Layout Safety",
    passed: isSingleColumn,
    detail: isSingleColumn
      ? "Single-column ATS-safe layout"
      : "Two-Column Sidebar looks great for humans, but Classic/OpenResume parses safer in strict ATS",
  });

  // Optional JD Match
  let jdMatchScore: number | null = null;
  let matchedKeywords: string[] = [];
  let missingKeywords: string[] = [];

  if (jdText.trim()) {
    const tokens = jdText
      .toLowerCase()
      .replace(/[^a-z0-9+/#.\s-]/g, " ")
      .split(/\s+/)
      .map((w) => w.replace(/^[.,;:!?()[\]"'+-]+|[.,;:!?()[\]"'+-]+$/g, ""))
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
    const counts = new Map<string, number>();
    for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);
    const jdKeywords = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([w]) => w)
      .slice(0, 25);

    const resumeText = getFullResumeText(resume);
    matchedKeywords = jdKeywords.filter((kw) => resumeText.includes(kw));
    missingKeywords = jdKeywords.filter((kw) => !resumeText.includes(kw));
    jdMatchScore =
      jdKeywords.length > 0
        ? Math.min(
            100,
            Math.round((matchedKeywords.length / jdKeywords.length) * 100)
          )
        : 0;
  }

  const grade: AtsEvaluation["grade"] =
    score >= 85 ? "Excellent" : score >= 65 ? "Strong" : "Needs Work";

  return {
    overallScore: Math.min(100, score),
    grade,
    checks,
    jdMatchScore,
    matchedKeywords: matchedKeywords.slice(0, 14),
    missingKeywords: missingKeywords.slice(0, 10),
  };
}

export function generateCoverLetter(
  resume: ResumeDocument,
  jdText: string
): string {
  const firstLine = (jdText.split(/\r?\n/).find((l) => l.trim()) || "").trim();
  const roleTarget =
    firstLine && firstLine.length <= 65 && !firstLine.endsWith(".")
      ? `the ${firstLine} role`
      : "this open role";
  const topBullet = resume.experience[0]?.bullets[0]
    ? resume.experience[0].bullets[0].replace(/^[^·]+·\s*/, "")
    : "";

  return `Dear Hiring Team,

I am writing to express my interest in ${roleTarget}. ${resume.summary}

${
  topBullet
    ? `In my recent role as ${resume.experience[0]?.role || "a practitioner"} at ${resume.experience[0]?.company || "my previous company"}, ${topBullet.charAt(0).toLowerCase() + topBullet.slice(1)}`
    : ""
}

I would welcome the opportunity to discuss how my background aligns with your team's goals. Thank you for your time and consideration.

Sincerely,
${resume.fullName || "Your Name"}${resume.email ? `\n${resume.email}` : ""}${resume.portfolioUrl ? `\n${resume.portfolioUrl}` : ""}`.trim();
}
