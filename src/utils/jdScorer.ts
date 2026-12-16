import type { ApplicationTier, ResumeDocument } from "../types";

export interface JdAnalysis {
  fitScore: 1 | 2 | 3 | 4 | 5;
  recommendedResumeId: string;
  recommendedResumeName: string;
  recommendedTier: ApplicationTier;
  matchedKeywords: string[];
  missingKeywords: string[];
}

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

function extractResumeText(res: ResumeDocument): string {
  const parts = [
    res.headline,
    res.summary,
    ...res.skills.map((s) => `${s.label} ${s.items}`),
    ...res.experience.flatMap((e) => [e.role, e.subtitle, ...e.bullets]),
    ...res.projects.map((p) => `${p.name} ${p.description}`),
  ];
  return parts.join(" ").toLowerCase();
}

function extractJdKeywords(jdText: string): string[] {
  const tokens = jdText
    .toLowerCase()
    .replace(/[^a-z0-9+/#.\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^[.,;:!?()[\]"'+-]+|[.,;:!?()[\]"'+-]+$/g, ""))
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  const counts = new Map<string, number>();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word)
    .slice(0, 24);
}

export function analyzeJobDescription(
  jdText: string,
  resumes: ResumeDocument[]
): JdAnalysis {
  const jdKeywords = extractJdKeywords(jdText);

  if (resumes.length === 0) {
    return {
      fitScore: jdKeywords.length >= 8 ? 3 : 2,
      recommendedResumeId: "",
      recommendedResumeName: "No resume created yet",
      recommendedTier: "Tier 1",
      matchedKeywords: [],
      missingKeywords: jdKeywords.slice(0, 8),
    };
  }

  let bestResume = resumes[0];
  let bestMatched: string[] = [];
  let bestMissing: string[] = [];

  for (const res of resumes) {
    const resText = extractResumeText(res);
    const matched = jdKeywords.filter((kw) => resText.includes(kw));
    const missing = jdKeywords.filter((kw) => !resText.includes(kw));
    if (matched.length >= bestMatched.length) {
      bestResume = res;
      bestMatched = matched;
      bestMissing = missing;
    }
  }

  const ratio =
    jdKeywords.length > 0 ? bestMatched.length / jdKeywords.length : 0;
  let fitScore: 1 | 2 | 3 | 4 | 5 = 2;
  if (ratio >= 0.55 || bestMatched.length >= 10) fitScore = 5;
  else if (ratio >= 0.35 || bestMatched.length >= 6) fitScore = 4;
  else if (ratio >= 0.2 || bestMatched.length >= 3) fitScore = 3;
  else if (bestMatched.length >= 1) fitScore = 2;
  else fitScore = 1;

  return {
    fitScore,
    recommendedResumeId: bestResume.id,
    recommendedResumeName: bestResume.name,
    recommendedTier: fitScore >= 4 ? "Tier 1" : "Tier 2",
    matchedKeywords: bestMatched.slice(0, 10),
    missingKeywords: bestMissing.slice(0, 6),
  };
}
