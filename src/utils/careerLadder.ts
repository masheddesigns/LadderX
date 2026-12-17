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

export interface CareerStageDetail {
  index: number;
  shortLabel: string;
  fullLabel: string;
  incomeTip: string;
  checklist: { label: string; done: boolean }[];
}

export interface ReadinessBreakdownItem {
  label: string;
  score: number;
  max: number;
}

export interface CareerLadderInsight {
  stageIndex: number; // 0..3
  stageLabel: string;
  nextMilestone: string;
  readinessScore: number;
  bestAtsScore: number | null;
  primaryResumeId: string | null;
  primaryResumeName: string | null;
  experienceBullets: number;
  quantifiedBullets: number;
  topRoles: string[];
  topSkillGaps: string[];
  matchedStrengths: string[];
  breakdown: ReadinessBreakdownItem[];
  stages: CareerStageDetail[];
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
  applications: JobApplication[],
  targetRole = ""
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

  const jdCountWithNotes = applications.filter((a) => a.jdNotes.trim()).length;
  const sortedJdKeywords = [...jdFreq.entries()]
    .filter(([, count]) => count >= (jdCountWithNotes > 1 ? 2 : 1))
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

  const atsPoints = bestAtsScore !== null ? Math.round(bestAtsScore * 0.55) : 0;
  const expPoints = Math.min(20, allBullets.length * 2);
  const impactPoints = Math.min(15, quantifiedBullets * 3);
  const momentumPoints = Math.min(10, interviews * 4 + offers * 10);
  const readinessScore = Math.max(
    0,
    Math.min(100, atsPoints + expPoints + impactPoints + momentumPoints)
  );

  const breakdown: ReadinessBreakdownItem[] = [
    { label: "ATS Quality", score: atsPoints, max: 55 },
    { label: "Experience Depth", score: expPoints, max: 20 },
    { label: "Quantified Impact", score: impactPoints, max: 15 },
    { label: "Interview Momentum", score: momentumPoints, max: 10 },
  ];

  let stageIndex = 0;
  let stageLabel = "Stage 1 · Foundation";
  let nextMilestone = "Reach 80+ ATS score and log 5 targeted roles";
  if (offers > 0 || (readinessScore >= 82 && interviews >= 2)) {
    stageIndex = 3;
    stageLabel = "Stage 4 · Offer & Income Growth";
    nextMilestone = targetRole.trim()
      ? `Compare offers & negotiate ${targetRole.trim()} total compensation`
      : "Compare offers, negotiate total comp, and target senior scope";
  } else if (
    interviews > 0 ||
    (bestAtsScore !== null && bestAtsScore >= 80 && tier1Count >= 3)
  ) {
    stageIndex = 2;
    stageLabel = "Stage 3 · High-Leverage Specialist";
    nextMilestone =
      "Convert active screens to finals via tailored outreach & referrals";
  } else if (resumes.length > 0 && (bestAtsScore ?? 0) >= 60) {
    stageIndex = 1;
    stageLabel = "Stage 2 · Interview-Ready";
    nextMilestone = "Close JD keyword gaps & push ATS score above 80/100";
  }

  const stages: CareerStageDetail[] = [
    {
      index: 0,
      shortLabel: "1. Foundation",
      fullLabel: "Stage 1 · Foundation",
      incomeTip: "A clean baseline resume + portfolio link prevents instant ATS rejections.",
      checklist: [
        { label: "Create or import at least 1 resume", done: resumes.length > 0 },
        { label: "Add 5+ experience bullets", done: allBullets.length >= 5 },
        { label: "Log your first 3 target applications", done: applications.length >= 3 },
      ],
    },
    {
      index: 1,
      shortLabel: "2. Interview-Ready",
      fullLabel: "Stage 2 · Interview-Ready",
      incomeTip: "Quantified results (%, $, users) qualify you for higher salary bands.",
      checklist: [
        { label: "Reach 80+ ATS score", done: (bestAtsScore ?? 0) >= 80 },
        { label: "Quantify 3+ bullets with numbers", done: quantifiedBullets >= 3 },
        { label: "Save 2+ Job Descriptions for matching", done: jdCountWithNotes >= 2 },
      ],
    },
    {
      index: 2,
      shortLabel: "3. High-Leverage",
      fullLabel: "Stage 3 · High-Leverage Specialist",
      incomeTip: "Referrals and Tier 1 tailored outreach convert 3–5× better than cold applies.",
      checklist: [
        { label: "Log 3+ Tier 1 high-fit roles", done: tier1Count >= 3 },
        { label: "Land 1+ Interview / Screen", done: interviews >= 1 },
        { label: "Use 1+ Referral or direct outreach", done: referrals >= 1 },
      ],
    },
    {
      index: 3,
      shortLabel: "4. Offer & Comp",
      fullLabel: "Stage 4 · Offer & Income Growth",
      incomeTip: "Multiple active finals give you real leverage to negotiate base + equity.",
      checklist: [
        { label: "Reach 82+ overall Readiness", done: readinessScore >= 82 },
        { label: "Convert 2+ interviews in pipeline", done: interviews >= 2 },
        { label: "Receive 1+ Offer", done: offers >= 1 },
      ],
    },
  ];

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
        "These keywords appear repeatedly in your saved job descriptions but are missing from your resume. Tap any amber chip above to add it to your resume skills.",
      targetTab: "resumes",
      ctaLabel: "Update Skills",
    });
  }

  if (applications.length > 0 && referrals === 0) {
    actions.push({
      id: "referral-leverage",
      title: targetRole.trim()
        ? `Target ${targetRole.trim()} via Referrals & Direct Outreach`
        : "Add Referrals & Direct Outreach for Tier 1 roles",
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
    primaryResumeId: primary?.resume.id ?? null,
    primaryResumeName: primary?.resume.name ?? null,
    experienceBullets: allBullets.length,
    quantifiedBullets,
    topRoles,
    topSkillGaps,
    matchedStrengths,
    breakdown,
    stages,
    actions: actions.slice(0, 3),
  };
}

export interface ResumeSectionAdvice {
  section: string;
  status: "strong" | "improve";
  suggestion: string;
}

export interface ResumeMarketCoach {
  jdCount: number;
  atsScore: number;
  missingKeywords: string[];
  sectionAdvice: ResumeSectionAdvice[];
  recognitionTips: string[];
}

export function buildResumeMarketCoach(
  resume: ResumeDocument,
  applications: JobApplication[]
): ResumeMarketCoach {
  const ats = evaluateAtsScore(resume, "");
  const resumeText = [
    resume.headline,
    resume.summary,
    ...resume.skills.map((s) => `${s.label} ${s.items}`),
    ...resume.experience.flatMap((e) => [e.role, e.subtitle, ...e.bullets]),
    ...resume.projects.map((p) => `${p.name} ${p.description}`),
  ].join(" ");
  const resumeTokens = new Set(tokenizeKeywords(resumeText));

  const jdApps = applications.filter((a) => a.jdNotes.trim().length > 20);
  const jdFreq = new Map<string, number>();
  for (const app of jdApps) {
    for (const tok of new Set(tokenizeKeywords(app.jdNotes))) {
      jdFreq.set(tok, (jdFreq.get(tok) ?? 0) + 1);
    }
  }

  const missingKeywords = [...jdFreq.entries()]
    .filter(
      ([kw, cnt]) =>
        !resumeTokens.has(kw) && cnt >= (jdApps.length > 1 ? 2 : 1)
    )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([kw]) => kw);

  const bullets = resume.experience.flatMap((e) => e.bullets);
  const quantified = bullets.filter((b) =>
    /(\d+%|\$\d+|\d+\+|\d+x|\d+k|\d+m)/i.test(b)
  ).length;
  const linksCount = [
    resume.portfolioUrl,
    resume.linkedinUrl,
    resume.githubUrl,
  ].filter((u) => u.trim()).length;

  const sectionAdvice: ResumeSectionAdvice[] = [
    {
      section: "Header & Proof Links",
      status: linksCount >= 2 ? "strong" : "improve",
      suggestion:
        linksCount >= 2
          ? "Good link coverage—keep portfolio/GitHub clickable in PDF exports."
          : "Add Portfolio, LinkedIn, and GitHub URLs so recruiters can verify your work in 1 click.",
    },
    {
      section: "Summary & Headline",
      status: resume.summary.trim().length >= 90 ? "strong" : "improve",
      suggestion:
        resume.summary.trim().length >= 90
          ? "Strong summary length—align the first sentence to the exact role title you are targeting."
          : "Write a 2–3 sentence summary highlighting years of experience, core domain, and 1 signature outcome.",
    },
    {
      section: "Work Experience Bullets",
      status: quantified >= 3 && bullets.length >= 4 ? "strong" : "improve",
      suggestion:
        quantified >= 3
          ? `${quantified} quantified bullets found—lead each with an action verb and measurable outcome.`
          : "Add numbers (%, $, latency, users, revenue) to at least 3 bullets to stand out in recruiter screens.",
    },
    {
      section: "Core Skills",
      status: missingKeywords.length <= 2 ? "strong" : "improve",
      suggestion:
        missingKeywords.length > 0
          ? `Add relevant skills appearing in your applied JDs: ${missingKeywords.slice(0, 4).join(", ")}.`
          : "Skills align well with your saved job descriptions.",
    },
    {
      section: "Projects & Recognition",
      status:
        resume.projects.some((p) => p.linkUrl.trim()) ||
        resume.certifications.length > 0
          ? "strong"
          : "improve",
      suggestion:
        resume.projects.some((p) => p.linkUrl.trim())
          ? "Live project links boost credibility—feature your highest-impact case study or repo first."
          : "Add 1–2 flagship projects with live links/repos or certifications to build public proof.",
    },
  ];

  const recognitionTips: string[] = [];
  if (!resume.portfolioUrl.trim() && !resume.githubUrl.trim()) {
    recognitionTips.push(
      "Publish a clean portfolio or GitHub README with 2–3 before/after case studies and link it in your header."
    );
  }
  if (quantified < 3) {
    recognitionTips.push(
      "Turn task descriptions into impact statements (e.g. 'Reduced onboarding drop-off by 28%' or 'Served 50K+ MAU')."
    );
  }
  if (missingKeywords.length > 0) {
    recognitionTips.push(
      `Build or document a small project showcasing ${missingKeywords.slice(0, 2).join(" & ")} and share it on LinkedIn.`
    );
  }
  recognitionTips.push(
    "Share 1 short teardown, case study, or shipped milestone weekly on LinkedIn/X and attach your live LadderX resume link."
  );

  return {
    jdCount: jdApps.length,
    atsScore: ats.overallScore,
    missingKeywords,
    sectionAdvice,
    recognitionTips: recognitionTips.slice(0, 3),
  };
}

export interface UserProfileSummary {
  name: string;
  headline: string;
  location: string;
  primaryResumeName: string;
  targetRoles: string[];
  topSkills: string[];
  totalApps: number;
  interviews: number;
  offers: number;
  bestChannel: string;
  improvementAreas: {
    area: "Resume" | "Targeting" | "Outreach" | "Recognition";
    tip: string;
  }[];
}

export function buildUserProfileSummary(
  resumes: ResumeDocument[],
  applications: JobApplication[],
  targetRole = ""
): UserProfileSummary {
  const ladder = buildCareerLadderInsight(resumes, applications, targetRole);
  const primary =
    resumes.find((r) => r.id === ladder.primaryResumeId) ?? resumes[0] ?? null;

  const rawSkills = (primary?.skills ?? [])
    .flatMap((s) => s.items.split(/[,|•]/))
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6);

  const channelMap = new Map<string, { total: number; hits: number }>();
  for (const app of applications) {
    const cur = channelMap.get(app.source) ?? { total: 0, hits: 0 };
    cur.total += 1;
    if (
      ["Screen", "Portfolio Review", "Final", "Offer"].includes(app.status)
    ) {
      cur.hits += 1;
    }
    channelMap.set(app.source, cur);
  }
  const bestChannelEntry = [...channelMap.entries()].sort(
    (a, b) => b[1].hits - a[1].hits || b[1].total - a[1].total
  )[0];

  const interviews = applications.filter((a) =>
    ["Screen", "Portfolio Review", "Final", "Offer"].includes(a.status)
  ).length;
  const offers = applications.filter((a) => a.status === "Offer").length;
  const outreachCount = applications.filter(
    (a) => a.outreachNote.trim() || a.contactPerson.trim()
  ).length;

  const improvementAreas: UserProfileSummary["improvementAreas"] = [
    {
      area: "Resume",
      tip:
        (ladder.bestAtsScore ?? 0) >= 85
          ? `Strong ${ladder.bestAtsScore}/100 ATS score—keep tailoring headlines per role.`
          : `Push your primary resume ATS score (${ladder.bestAtsScore ?? 0}/100) to 85+ with quantified bullets.`,
    },
    {
      area: "Targeting",
      tip:
        ladder.topSkillGaps.length > 0
          ? `Bridge missing JD keywords (${ladder.topSkillGaps.slice(0, 3).join(", ")}) to unlock higher-tier roles.`
          : "Keep logging JDs via Quick Import so LadderX tracks emerging role requirements.",
    },
    {
      area: "Outreach",
      tip:
        outreachCount >= 2
          ? "Good direct outreach habit—follow up 5 days after applying on Tier 1 roles."
          : "Use 'Generate & Copy Outreach' inside Applications to message recruiters directly after applying.",
    },
    {
      area: "Recognition",
      tip:
        primary?.portfolioUrl || primary?.githubUrl
          ? "Share your live case studies/projects alongside your LadderX HR link to stand out."
          : "Add a Portfolio or GitHub URL and 1–2 shipped projects to build instant recruiter trust.",
    },
  ];

  const combinedRoles = [
    ...(targetRole.trim() ? [targetRole.trim()] : []),
    ...ladder.topRoles,
  ].slice(0, 3);

  return {
    name: primary?.fullName?.trim() || "Job Seeker",
    headline: primary?.headline?.trim() || "Add a resume headline to personalize",
    location: primary?.location?.trim() || "",
    primaryResumeName: primary?.name || "No resume yet",
    targetRoles: combinedRoles,
    topSkills: rawSkills,
    totalApps: applications.length,
    interviews,
    offers,
    bestChannel: bestChannelEntry ? bestChannelEntry[0] : "—",
    improvementAreas,
  };
}
