import type { JobApplication, ResumeDocument } from "../types";
import { evaluateAtsScore } from "./atsScorer";

export interface CareerGrowthAction {
  id: string;
  title: string;
  impact: string;
  detail: string;
  targetTab: "resumes" | "table" | "board" | "watchlist";
  ctaLabel: string;
}

export interface CareerLadderInsight {
  stageIndex: number; // 0..3
  stageLabel: string;
  nextMilestone: string;
  readinessScore: number;
  bestAtsScore: number | null;
  experienceBullets: number;
  quantifiedBullets: number;
  topRoles: string[];
  topSkillGaps: string[];
  matchedStrengths: string[];
  actions: CareerGrowthAction[];
}

const STOP_WORDS = new Set([
  "about", "above", "across", "after", "again", "against", "along", "already",
  "also", "always", "among", "and", "another", "any", "are", "around", "because",
  "been", "before", "being", "below", "between", "both", "build", "building",
  "company", "could", "create", "creating", "cross", "current", "data", "day",
  "days", "deliver", "design", "develop", "developing", "each", "end", "ensure",
  "every", "experience", "fast", "features", "for", "from", "full", "good",
  "great", "have", "having", "help", "high", "hiring", "ideal", "including",
  "into", "job", "join", "just", "key", "knowledge", "lead", "leading", "learn",
  "like", "looking", "make", "making", "more", "most", "much", "must", "need",
  "new", "next", "nice", "not", "now", "one", "only", "other", "our", "out",
  "over", "own", "part", "people", "plus", "position", "product", "products",
  "project", "projects", "provide", "quality", "related", "required", "role",
  "same", "scale", "see", "should", "skills", "some", "strong", "such", "support",
  "team", "teams", "than", "that", "the", "their", "them", "then", "there",
  "these", "they", "this", "those", "through", "time", "tools", "under", "using",
  "very", "want", "well", "what", "when", "where", "which", "while", "who",
  "will", "with", "within", "without", "work", "working", "world", "would",
  "years", "you", "your",
]);

function tokenizeKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.#/\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^[-.]+|[-.]+$/g, ""))
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

export function buildCareerLadderInsight(
  resumes: ResumeDocument[],
  applications: JobApplication[]
): CareerLadderInsight {
  const atsEvals = resumes.map((r) => ({
    resume: r,
    eval: evaluateAtsScore(r, ""),
  }));
  atsEvals.sort((a, b) => b.eval.overallScore - a.eval.overallScore);

  const primary = atsEvals[0] ?? null;
  const bestAtsScore = primary ? primary.eval.overallScore : null;

  const allBullets = resumes.flatMap((r) =>
    r.experience.flatMap((e) => e.bullets)
  );
  const quantifiedBullets = allBullets.filter((b) =>
    /(\d+%|\$\d+|\d+\+|\d+x|\d+k|\d+m)/i.test(b)
  ).length;

  const resumeCorpus = resumes
    .map((r) =>
      [
        r.headline,
        r.summary,
        ...r.skills.map((s) => `${s.label} ${s.items}`),
        ...r.experience.flatMap((e) => [e.role, e.subtitle, ...e.bullets]),
        ...r.projects.map((p) => `${p.name} ${p.description}`),
      ].join(" ")
    )
    .join(" ");
  const resumeTokens = new Set(tokenizeKeywords(resumeCorpus));

  const jdFreq = new Map<string, number>();
  for (const app of applications) {
    if (!app.jdNotes.trim()) continue;
    const uniqueInJd = new Set(tokenizeKeywords(app.jdNotes));
    for (const tok of uniqueInJd) {
      jdFreq.set(tok, (jdFreq.get(tok) ?? 0) + 1);
    }
  }

  const sortedJdKeywords = [...jdFreq.entries()]
    .filter(([, count]) => count >= (applications.filter((a) => a.jdNotes.trim()).length > 1 ? 2 : 1))
    .sort((a, b) => b[1] - a[1]);

  const topSkillGaps = sortedJdKeywords
    .filter(([kw]) => !resumeTokens.has(kw))
    .slice(0, 6)
    .map(([kw]) => kw);

  const matchedStrengths = sortedJdKeywords
    .filter(([kw]) => resumeTokens.has(kw))
    .slice(0, 6)
    .map(([kw]) => kw);

  const roleCounts = new Map<string, number>();
  for (const app of applications) {
    const pos = app.position.trim();
    if (pos && pos.toLowerCase() !== "role") {
      roleCounts.set(pos, (roleCounts.get(pos) ?? 0) + 1);
    }
  }
  const topRoles = [...roleCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([role]) => role);

  const interviews = applications.filter((a) =>
    ["Screen", "Portfolio Review", "Final", "Offer"].includes(a.status)
  ).length;
  const offers = applications.filter((a) => a.status === "Offer").length;
  const referrals = applications.filter((a) => a.source === "Referral").length;
  const tier1Count = applications.filter((a) => a.tier === "Tier 1").length;

  let readinessScore = 0;
  if (bestAtsScore !== null) {
    readinessScore += Math.round(bestAtsScore * 0.55);
  }
  readinessScore += Math.min(20, allBullets.length * 2);
  readinessScore += Math.min(15, quantifiedBullets * 3);
  readinessScore += Math.min(10, interviews * 4 + offers * 10);
  readinessScore = Math.max(0, Math.min(100, readinessScore));

  let stageIndex = 0;
  let stageLabel = "Stage 1 · Foundation";
  let nextMilestone = "Reach 80+ ATS score and log 5 targeted roles";
  if (offers > 0 || (readinessScore >= 82 && interviews >= 2)) {
    stageIndex = 3;
    stageLabel = "Stage 4 · Offer & Income Growth";
    nextMilestone = "Compare offers, negotiate total comp, and target senior scope";
  } else if (interviews > 0 || (bestAtsScore !== null && bestAtsScore >= 80 && tier1Count >= 3)) {
    stageIndex = 2;
    stageLabel = "Stage 3 · High-Leverage Specialist";
    nextMilestone = "Convert active screens to finals via tailored outreach & referrals";
  } else if (resumes.length > 0 && (bestAtsScore ?? 0) >= 60) {
    stageIndex = 1;
    stageLabel = "Stage 2 · Interview-Ready";
    nextMilestone = "Close JD keyword gaps & push ATS score above 80/100";
  }

  const actions: CareerGrowthAction[] = [];

  if (resumes.length === 0) {
    actions.push({
      id: "create-resume",
      title: "Import or build your baseline ATS resume",
      impact: "ATS Readiness",
      detail:
        "Upload your PDF/DOCX resume so LadderX can score ATS readiness and uncover salary-boosting skill gaps.",
      targetTab: "resumes",
      ctaLabel: "Open Resumes",
    });
  } else if (bestAtsScore !== null && bestAtsScore < 85) {
    actions.push({
      id: "boost-ats",
      title: `Raise ATS score from ${bestAtsScore}/100 to 85+`,
      impact: "Interview Boost",
      detail:
        quantifiedBullets < 3
          ? "Add measurable numbers (%, $, latency, users, revenue) to your experience bullets—quantified impact drives higher callbacks and comp bands."
          : "Tighten bullet openers with strong action verbs and ensure portfolio/GitHub/LinkedIn links are visible.",
      targetTab: "resumes",
      ctaLabel: "Improve Resume",
    });
  }

  if (topSkillGaps.length > 0) {
    actions.push({
      id: "close-skill-gaps",
      title: `Bridge high-demand JD gaps: ${topSkillGaps.slice(0, 3).join(", ")}`,
      impact: "High Income Impact",
      detail:
        "These keywords appear repeatedly in your saved job descriptions but are missing from your resume. Add real projects or experience using them to qualify for higher-tier roles.",
      targetTab: "resumes",
      ctaLabel: "Update Skills",
    });
  }

  if (applications.length > 0 && referrals === 0) {
    actions.push({
      id: "referral-leverage",
      title: "Add Referrals & Direct Outreach for Tier 1 roles",
      impact: "High Income Impact",
      detail:
        "Referrals and direct hiring-manager outreach convert at 3–5× higher rates than cold portal applies and unlock stronger negotiation leverage.",
      targetTab: "table",
      ctaLabel: "Review Applications",
    });
  } else if (applications.length < 5) {
    actions.push({
      id: "build-pipeline",
      title: "Log 5+ target roles with Job Descriptions",
      impact: "Career Momentum",
      detail:
        "Use Quick Import (paste text or screenshot) on new applications so Career Ladder can benchmark your skills against real market demand.",
      targetTab: "table",
      ctaLabel: "Add Applications",
    });
  }

  if (actions.length < 3) {
    actions.push({
      id: "target-watchlist",
      title: "Track top-paying companies on your Watchlist",
      impact: "Career Momentum",
      detail:
        "Check direct company career pages weekly to apply early before roles saturate on job boards.",
      targetTab: "watchlist",
      ctaLabel: "Open Targets",
    });
  }

  return {
    stageIndex,
    stageLabel,
    nextMilestone,
    readinessScore,
    bestAtsScore,
    experienceBullets: allBullets.length,
    quantifiedBullets,
    topRoles,
    topSkillGaps,
    matchedStrengths,
    actions: actions.slice(0, 3),
  };
}
