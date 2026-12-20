import type { ApplicationTier, ResumeDocument } from "../types";
import { evaluateAtsScore } from "./atsScorer";

export interface JdAnalysis {
  fitScore: 1 | 2 | 3 | 4 | 5;
  recommendedResumeId: string;
  recommendedResumeName: string;
  recommendedTier: ApplicationTier;
  matchedKeywords: string[];
  missingKeywords: string[];
}

export function analyzeJobDescription(
  jdText: string,
  resumes: ResumeDocument[]
): JdAnalysis {
  if (!resumes.length) {
    return {
      fitScore: 3,
      recommendedResumeId: "",
      recommendedResumeName: "Default Resume",
      recommendedTier: "Tier 1",
      matchedKeywords: [],
      missingKeywords: [],
    };
  }

  let bestResume = resumes[0];
  let bestMatchPct = -1;
  let bestMatched: string[] = [];
  let bestMissing: string[] = [];

  for (const r of resumes) {
    const evalRes = evaluateAtsScore(r, jdText);
    const matchPct = evalRes.jdMatchScore ?? 0;
    // Slight tie-breaker toward higher overall ATS quality
    const composite = matchPct + evalRes.overallScore * 0.05;
    const bestComposite = bestMatchPct;
    if (composite > bestComposite) {
      bestMatchPct = composite;
      bestResume = r;
      bestMatched = evalRes.matchedKeywords;
      bestMissing = evalRes.missingKeywords;
    }
  }

  const rawPct = evaluateAtsScore(bestResume, jdText).jdMatchScore ?? 0;
  let fitScore: 1 | 2 | 3 | 4 | 5 = 2;
  if (rawPct >= 75) fitScore = 5;
  else if (rawPct >= 55) fitScore = 4;
  else if (rawPct >= 35) fitScore = 3;
  else if (rawPct >= 15) fitScore = 2;
  else fitScore = 1;

  const recommendedTier: ApplicationTier =
    fitScore >= 4 ? "Tier 1" : fitScore === 3 ? "Tier 2" : "Tier 3";

  return {
    fitScore,
    recommendedResumeId: bestResume.id,
    recommendedResumeName: bestResume.name,
    recommendedTier,
    matchedKeywords: bestMatched.slice(0, 10),
    missingKeywords: bestMissing.slice(0, 10),
  };
}
