import type {
  ApplicationTier,
  CaseStudyLink,
  ResumeVersion,
} from "../types";

export interface JdAnalysis {
  fitScore: 1 | 2 | 3 | 4 | 5;
  recommendedResume: ResumeVersion;
  recommendedCaseStudy: CaseStudyLink;
  recommendedTier: ApplicationTier;
  matchedSignals: string[];
  watchouts: string[];
}

const ENTERPRISE_SIGNALS = [
  "enterprise",
  "erp",
  "workflow",
  "workflows",
  "operator",
  "approval",
  "override",
  "handback",
  "b2b",
  "saas",
  "design system",
  "design systems",
  "component library",
  "compliance",
  "verification",
  "prototype",
  "prototyping",
  "react",
  "flutter",
  "ai",
  "agent",
  "uncertainty",
  "complex",
];

const CONSUMER_SIGNALS = [
  "edtech",
  "education",
  "tutor",
  "tutoring",
  "learning",
  "student",
  "consumer",
  "mobile",
  "ios",
  "android",
  "onboarding",
  "retention",
  "conversion",
  "booking",
  "payment",
  "classroom",
  "a/b",
  "experimentation",
  "b2c",
];

export function analyzeJobDescription(jdText: string): JdAnalysis {
  const text = jdText.toLowerCase();

  const matchedA = ENTERPRISE_SIGNALS.filter((kw) => text.includes(kw));
  const matchedB = CONSUMER_SIGNALS.filter((kw) => text.includes(kw));

  const recommendedResume: ResumeVersion =
    matchedB.length > matchedA.length ? "Version B" : "Version A";

  let recommendedCaseStudy: CaseStudyLink = "Prompt ERP";
  if (recommendedResume === "Version B") {
    recommendedCaseStudy = "RoseApp";
  } else if (
    text.includes("verification") ||
    text.includes("governance") ||
    text.includes("directory") ||
    text.includes("ngo")
  ) {
    recommendedCaseStudy = "GuideStar India";
  }

  const totalUnique = new Set([...matchedA, ...matchedB]).size;
  let fitScore: 1 | 2 | 3 | 4 | 5 = 2;
  if (totalUnique >= 9) fitScore = 5;
  else if (totalUnique >= 6) fitScore = 4;
  else if (totalUnique >= 3) fitScore = 3;
  else if (totalUnique >= 1) fitScore = 2;
  else fitScore = 1;

  const watchouts: string[] = [];
  if (/\b(6\+|7\+|8\+|10\+)\s*years/i.test(jdText)) {
    watchouts.push("Lists 6+ years experience (lead with scale & systems impact)");
  }
  if (text.includes("utc+8") || text.includes("china")) {
    watchouts.push("Confirm UTC+8 timezone overlap in your note");
  }
  if (text.includes("a/b") || text.includes("experimentation")) {
    watchouts.push("Highlight metrics & iteration outcomes (RoseApp 10K+ / 4.6★)");
  }
  if (text.includes("code") || text.includes("prototype")) {
    watchouts.push("Mention React/Flutter prototyping & Claude Code workflow");
  }

  return {
    fitScore,
    recommendedResume,
    recommendedCaseStudy,
    recommendedTier: fitScore >= 4 ? "Tier 1" : "Tier 2",
    matchedSignals: [...new Set([...matchedA, ...matchedB])].slice(0, 10),
    watchouts,
  };
}
