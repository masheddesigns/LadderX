import type { ResumeDocument } from "../types";

export interface AtsCheckItem {
  label: string;
  passed: boolean;
  detail: string;
}

export interface AtsSectionScore {
  label: string;
  score: number;
  max: number;
}

export interface AtsEvaluation {
  overallScore: number; // 0-100
  grade: "Excellent" | "Strong" | "Needs Work";
  checks: AtsCheckItem[];
  sectionScores: AtsSectionScore[];
  jdMatchScore: number | null; // 0-100 if JD provided
  matchedKeywords: string[];
  missingKeywords: string[];
}

export interface BulletAuditSummary {
  passiveCount: number;
  missingActionOpener: number;
  missingMetricCount: number;
  tooLongCount: number;
}

export function auditRoleBullets(bullets: string[]): BulletAuditSummary {
  const nonEmpty = bullets.map((b) => b.trim()).filter(Boolean);
  let passiveCount = 0;
  let missingActionOpener = 0;
  let missingMetricCount = 0;
  let tooLongCount = 0;

  for (const b of nonEmpty) {
    if (WEAK_OPENERS_RE.test(b)) passiveCount += 1;
    const firstWord = b
      .toLowerCase()
      .split(/\s+/)[0]
      ?.replace(/[^a-z]/g, "");
    if (!firstWord || !ACTION_VERBS.has(firstWord)) {
      missingActionOpener += 1;
    }
    if (!/\d+[%+kKmMbBxX$€£₹★*]?|\b\d{2,}\b/.test(b)) {
      missingMetricCount += 1;
    }
    if (b.split(/\s+/).length > 40) {
      tooLongCount += 1;
    }
  }

  return {
    passiveCount,
    missingActionOpener,
    missingMetricCount,
    tooLongCount,
  };
}

const ACTION_VERBS = new Set([
  "accelerated",
  "achieved",
  "administered",
  "analyzed",
  "architected",
  "automated",
  "budgeted",
  "built",
  "closed",
  "collaborated",
  "conducted",
  "consolidated",
  "converted",
  "coordinated",
  "created",
  "decreased",
  "delivered",
  "deployed",
  "designed",
  "developed",
  "directed",
  "engineered",
  "established",
  "evaluated",
  "exceeded",
  "executed",
  "expanded",
  "facilitated",
  "forecasted",
  "generated",
  "implemented",
  "improved",
  "increased",
  "initiated",
  "integrated",
  "launched",
  "led",
  "managed",
  "mapped",
  "mentored",
  "migrated",
  "modernized",
  "negotiated",
  "operated",
  "optimized",
  "orchestrated",
  "organized",
  "owned",
  "partnered",
  "planned",
  "produced",
  "prototyped",
  "published",
  "redesigned",
  "reduced",
  "refactored",
  "resolved",
  "scaled",
  "shipped",
  "simplified",
  "spearheaded",
  "streamlined",
  "supervised",
  "tested",
  "trained",
  "transformed",
  "translated",
  "validated",
]);

const WEAK_OPENERS_RE =
  /^(responsible for|worked on|helped with|assisted (with|in)|duties included|tasked with|participated in)\b/i;

const STOP_WORDS = new Set([
  "about",
  "above",
  "across",
  "after",
  "all",
  "along",
  "also",
  "always",
  "among",
  "and",
  "any",
  "are",
  "around",
  "based",
  "because",
  "been",
  "being",
  "both",
  "build",
  "building",
  "but",
  "can",
  "comfortable",
  "company",
  "create",
  "creating",
  "cross",
  "does",
  "doing",
  "each",
  "every",
  "experience",
  "features",
  "focus",
  "focused",
  "for",
  "from",
  "functional",
  "good",
  "great",
  "have",
  "having",
  "high",
  "how",
  "including",
  "into",
  "join",
  "knowledge",
  "large",
  "lead",
  "leads",
  "like",
  "looking",
  "make",
  "many",
  "more",
  "most",
  "must",
  "need",
  "new",
  "nice",
  "not",
  "other",
  "our",
  "out",
  "over",
  "own",
  "people",
  "plus",
  "preferred",
  "qualifications",
  "related",
  "required",
  "requirements",
  "responsibilities",
  "role",
  "share",
  "should",
  "skills",
  "some",
  "strong",
  "such",
  "team",
  "teams",
  "than",
  "that",
  "the",
  "their",
  "them",
  "then",
  "they",
  "this",
  "those",
  "through",
  "time",
  "tools",
  "use",
  "used",
  "using",
  "very",
  "want",
  "well",
  "what",
  "when",
  "where",
  "which",
  "while",
  "who",
  "will",
  "with",
  "within",
  "work",
  "working",
  "would",
  "year",
  "years",
  "you",
  "your",
  "ago",
  "applicant",
  "applicants",
  "apply",
  "easy",
  "full-time",
  "hirer",
  "hour",
  "hours",
  "hybrid",
  "insights",
  "location",
  "onsite",
  "on-site",
  "part-time",
  "premium",
  "promoted",
  "remote",
  "salary",
  "ability",
  "across",
  "answer",
  "application",
  "asset",
  "assets",
  "brief",
  "briefs",
  "candidate",
  "clearly",
  "client",
  "clients",
  "comfortable",
  "company",
  "consistent",
  "contact",
  "day",
  "days",
  "deadline",
  "deadlines",
  "deliver",
  "delivered",
  "delivery",
  "direct",
  "every",
  "fast",
  "flow",
  "good",
  "great",
  "help",
  "including",
  "join",
  "looking",
  "month",
  "months",
  "multiple",
  "named",
  "nice",
  "notes",
  "organized",
  "plus",
  "preferred",
  "questions",
  "quickly",
  "real",
  "reliable",
  "required",
  "respond",
  "review",
  "role",
  "seeking",
  "several",
  "similar",
  "steady",
  "strong",
  "submit",
  "submission",
  "tasks",
  "team",
  "turn",
  "week",
  "weeks",
  "follow",
  "folks",
  "hey",
  "hiring",
  "know",
  "someone",
  "tag",
  "below",
  "send",
]);

const ALIASES: Record<string, string[]> = {
  js: ["javascript"],
  javascript: ["js"],
  ts: ["typescript"],
  typescript: ["ts"],
  py: ["python"],
  python: ["py"],
  ml: ["machine learning"],
  "machine learning": ["ml"],
  ai: ["artificial intelligence", "llm", "genai", "generative"],
  genai: ["ai", "generative", "llm", "midjourney"],
  "artificial intelligence": ["ai"],
  ux: ["user experience", "ui/ux", "product design"],
  "user experience": ["ux", "product design"],
  ui: ["user interface", "ui/ux", "visual design"],
  "user interface": ["ui"],
  "ui/ux": ["ui", "ux", "product design"],
  "product design": ["ui/ux", "ux", "interaction design"],
  "design system": ["design systems", "component library", "design tokens"],
  "design systems": ["design system", "component library", "design tokens"],
  motion: ["animation", "gsap", "micro-interactions"],
  animation: ["motion", "gsap", "after effects"],
  prototyping: ["prototype", "figma", "wireframing"],
  wireframing: ["wireframes", "prototyping", "figma"],
  qa: ["quality assurance", "testing"],
  "quality assurance": ["qa"],
  pm: ["product management", "project management"],
  seo: ["search engine optimization"],
  "ci/cd": ["continuous integration", "continuous delivery"],
  wcag: ["accessibility", "a11y", "screen-reader"],
  accessibility: ["wcag", "a11y"],
  tailwind: ["tailwindcss", "tailwind css"],
  react: ["reactjs", "react.js", "next.js", "nextjs"],
  nextjs: ["next.js", "react"],
  "next.js": ["nextjs", "react"],
  node: ["nodejs", "node.js"],
  ga4: ["analytics", "google analytics"],
  b2b: ["saas", "enterprise"],
  saas: ["b2b", "enterprise"],
};

function stemToken(word: string): string {
  if (word.length <= 4) return word;
  return word
    .replace(/(ations|ition|ation|ment|ness|ings|ing|ied|ies|ed|es|s)$/i, "")
    .slice(0, 18);
}

function tokenizeClean(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+/#.\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^[.,;:!?()[\]"'+-]+|[.,;:!?()[\]"'+-]+$/g, ""))
    .filter((w) => w.length >= 2);
}

function getSectionTexts(resume: ResumeDocument) {
  const experienceText = [
    ...resume.experience.flatMap((e) => [
      e.company,
      e.role,
      e.subtitle,
      ...e.bullets,
    ]),
    ...resume.projects.map((p) => `${p.name} ${p.description}`),
  ]
    .join(" ")
    .toLowerCase();

  const otherText = [
    resume.headline,
    resume.summary,
    ...resume.skills.map((s) => `${s.label} ${s.items}`),
    ...resume.education.map((e) => `${e.degree} ${e.school}`),
    ...resume.certifications,
    ...(resume.customSections ?? []).flatMap((c) => [c.title, ...c.items]),
  ]
    .join(" ")
    .toLowerCase();

  return {
    experienceText,
    fullText: `${experienceText} ${otherText}`,
  };
}

function hasTermMatch(term: string, text: string, stemmedSet: Set<string>): boolean {
  if (text.includes(term)) return true;
  const aliases = ALIASES[term];
  if (aliases?.some((a) => text.includes(a))) return true;
  if (!term.includes(" ")) {
    const stemmed = stemToken(term);
    if (stemmed.length >= 3 && stemmedSet.has(stemmed)) return true;
  }
  return false;
}

export function evaluateAtsScore(
  resume: ResumeDocument,
  jdText = ""
): AtsEvaluation {
  const checks: AtsCheckItem[] = [];
  let score = 0;

  // 1. Contact, Location & Links (18 pts — OpenResume parseability rubric)
  const hasEmail = Boolean(resume.email.trim());
  const hasPhone = Boolean(resume.phone.trim());
  const hasLocation = Boolean(resume.location.trim());
  const linkCount = [
    resume.linkedinUrl,
    resume.portfolioUrl,
    resume.githubUrl,
  ].filter((u) => u.trim()).length;
  const contactPts =
    (hasEmail ? 6 : 0) +
    (hasPhone ? 4 : 0) +
    (hasLocation ? 3 : 0) +
    (linkCount >= 2 ? 5 : linkCount === 1 ? 3 : 0);
  score += contactPts;
  checks.push({
    label: "Contact & Links",
    passed: contactPts >= 13,
    detail:
      contactPts === 18
        ? "Email, phone, location & 2+ profile links present"
        : `Add ${[
            !hasEmail && "email",
            !hasPhone && "phone",
            !hasLocation && "location",
            linkCount < 2 && "2+ LinkedIn/Portfolio/GitHub links",
          ]
            .filter(Boolean)
            .join(", ")}`,
  });

  // 2. Headline & Summary (14 pts)
  const hasHeadline = Boolean(resume.headline.trim());
  const summaryWords = resume.summary.trim().split(/\s+/).filter(Boolean).length;
  const summaryOk = summaryWords >= 20 && summaryWords <= 110;
  const summaryPts =
    (hasHeadline ? 4 : 0) + (summaryOk ? 10 : summaryWords > 0 ? 5 : 0);
  score += summaryPts;
  checks.push({
    label: "Headline & Summary",
    passed: hasHeadline && summaryOk,
    detail:
      summaryWords === 0
        ? "Add a role headline and 20–110 word summary"
        : `${hasHeadline ? "Headline set · " : "Missing headline · "}${summaryWords} words (ideal 20–110)`,
  });

  // 3. Impact, Action-Verb Openers & Bullet Hygiene (30 pts)
  const bullets = resume.experience.flatMap((e) =>
    e.bullets.filter((b) => b.trim())
  );
  const metricBullets = bullets.filter((b) =>
    /\d+[%+kKmMbBxX$€£₹★*]?|\b\d{2,}\b/.test(b)
  );
  const actionStartBullets = bullets.filter((b) => {
    const firstWord = b
      .trim()
      .toLowerCase()
      .split(/\s+/)[0]
      ?.replace(/[^a-z]/g, "");
    return firstWord ? ACTION_VERBS.has(firstWord) : false;
  });
  const weakBullets = bullets.filter((b) => WEAK_OPENERS_RE.test(b.trim()));
  const longBullets = bullets.filter(
    (b) => b.trim().split(/\s+/).length > 40
  );

  const actionRatio =
    bullets.length > 0 ? actionStartBullets.length / bullets.length : 0;
  const expPts =
    (bullets.length >= 5 ? 8 : bullets.length >= 3 ? 5 : bullets.length > 0 ? 2 : 0) +
    (metricBullets.length >= 3 ? 10 : metricBullets.length === 2 ? 7 : metricBullets.length === 1 ? 3 : 0) +
    (actionRatio >= 0.6 ? 8 : actionStartBullets.length >= 2 ? 5 : actionStartBullets.length > 0 ? 2 : 0) +
    (weakBullets.length === 0 && longBullets.length <= 1 ? 4 : 0);
  score += expPts;
  checks.push({
    label: "Impact & Action Openers",
    passed:
      metricBullets.length >= 2 &&
      actionRatio >= 0.5 &&
      weakBullets.length === 0,
    detail: `${metricBullets.length} quantified · ${actionStartBullets.length}/${bullets.length || 0} start with action verbs${
      weakBullets.length > 0 ? ` · ${weakBullets.length} passive opener(s)` : ""
    }${longBullets.length > 1 ? ` · ${longBullets.length} >40 words` : ""}`,
  });

  // 4. Skills, Projects & Education (20 pts)
  const validSkills = resume.skills.filter((s) => s.items.trim()).length;
  const totalSkillCount = resume.skills
    .flatMap((s) => s.items.split(/[,|•]/))
    .map((s) => s.trim())
    .filter(Boolean).length;
  const validEdu = resume.education.filter(
    (e) => e.degree.trim() || e.school.trim()
  ).length;
  const validProjectsOrCerts =
    resume.projects.filter((p) => p.name.trim() && p.description.trim()).length +
    resume.certifications.filter((c) => c.trim()).length;
  const structPts =
    (totalSkillCount >= 8 || validSkills >= 2 ? 8 : validSkills >= 1 ? 5 : 0) +
    (validEdu >= 1 ? 6 : 0) +
    (validProjectsOrCerts >= 1 ? 6 : 0);
  score += structPts;
  checks.push({
    label: "Skills, Projects & Education",
    passed: structPts >= 17,
    detail: `${totalSkillCount} skills · ${validProjectsOrCerts} projects/certs · ${validEdu} education`,
  });

  // 5. ATS Layout & Date Completeness (18 pts)
  const isSingleColumn = resume.template !== "sidebar";
  const completeExpEntries =
    resume.experience.length > 0 &&
    resume.experience.every(
      (e) => e.company.trim() && e.role.trim() && e.period.trim()
    );
  const layoutPts = (isSingleColumn ? 12 : 6) + (completeExpEntries ? 6 : 2);
  score += layoutPts;
  checks.push({
    label: "ATS Layout & Structure",
    passed: isSingleColumn && completeExpEntries,
    detail: isSingleColumn
      ? completeExpEntries
        ? "Single-column ATS-safe layout · complete dates & roles"
        : "Single-column layout · fill missing company, role, or date periods"
      : "Two-Column Sidebar looks great for humans, but Classic/OpenResume/RenderCV parses safer in strict ATS",
  });

  // Optional Universal JD Match (Bigrams + Stemmed Unigrams + Section Weighting)
  let jdMatchScore: number | null = null;
  let matchedKeywords: string[] = [];
  let missingKeywords: string[] = [];

  if (jdText.trim()) {
    const rawTokens = tokenizeClean(jdText);
    const filteredTokens = rawTokens.filter(
      (w) => w.length >= 2 && !STOP_WORDS.has(w)
    );

    // Extract high-signal 2-word phrases (bigrams) + unigrams
    const phraseCounts = new Map<string, number>();
    for (let i = 0; i < rawTokens.length - 1; i++) {
      const a = rawTokens[i];
      const b = rawTokens[i + 1];
      if (!STOP_WORDS.has(a) && !STOP_WORDS.has(b) && a.length >= 2 && b.length >= 2) {
        const phrase = `${a} ${b}`;
        phraseCounts.set(phrase, (phraseCounts.get(phrase) ?? 0) + 1);
      }
    }

    const topPhrases = [...phraseCounts.entries()]
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .map(([p]) => p)
      .slice(0, 8);

    const wordCounts = new Map<string, number>();
    for (const w of filteredTokens) {
      if (w.length >= 4 || ALIASES[w]) {
        wordCounts.set(w, (wordCounts.get(w) ?? 0) + 1);
      }
    }

    const phraseWords = new Set(topPhrases.flatMap((p) => p.split(" ")));
    const topWords = [...wordCounts.entries()]
      .filter(([w]) => !phraseWords.has(w))
      .sort((a, b) => b[1] - a[1])
      .map(([w]) => w)
      .slice(0, 20);

    const targets = [...topPhrases, ...topWords].slice(0, 24);
    const { experienceText, fullText } = getSectionTexts(resume);
    const resumeStems = new Set(tokenizeClean(fullText).map(stemToken));
    const expStems = new Set(tokenizeClean(experienceText).map(stemToken));

    const mustHaveMatch = jdText.match(
      /(?:must[- ]?have|required|qualifications|requirements)[\s\S]{0,1200}/i
    );
    const mustHaveLower = mustHaveMatch ? mustHaveMatch[0].toLowerCase() : "";

    let earnedWeight = 0;
    let totalWeight = 0;

    for (const term of targets) {
      const isRequired = mustHaveLower.includes(term);
      const weight = (term.includes(" ") ? 1.5 : 1.0) * (isRequired ? 1.3 : 1.0);
      totalWeight += weight;

      const inExp = hasTermMatch(term, experienceText, expStems);
      const inFull = inExp || hasTermMatch(term, fullText, resumeStems);

      if (inFull) {
        matchedKeywords.push(term);
        earnedWeight += inExp ? weight : weight * 0.85;
      } else {
        missingKeywords.push(term);
      }
    }

    jdMatchScore =
      totalWeight > 0
        ? Math.min(100, Math.round((earnedWeight / totalWeight) * 100))
        : 0;
  }

  const grade: AtsEvaluation["grade"] =
    score >= 85 ? "Excellent" : score >= 65 ? "Strong" : "Needs Work";

  const sectionScores: AtsSectionScore[] = [
    { label: "Contact", score: contactPts, max: 18 },
    { label: "Summary", score: summaryPts, max: 14 },
    { label: "Impact", score: expPts, max: 30 },
    { label: "Skills & Proof", score: structPts, max: 20 },
    { label: "Layout", score: layoutPts, max: 18 },
  ];

  return {
    overallScore: Math.min(100, score),
    grade,
    checks,
    sectionScores,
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
    ? `In my recent role as ${resume.experience[0]?.role || "a team member"} at ${resume.experience[0]?.company || "my previous company"}, ${topBullet.charAt(0).toLowerCase() + topBullet.slice(1)}`
    : ""
}

I would welcome the opportunity to discuss how my background aligns with your team's goals. Thank you for your time and consideration.

Sincerely,
${resume.fullName || "Your Name"}${resume.email ? `\n${resume.email}` : ""}${resume.portfolioUrl ? `\n${resume.portfolioUrl}` : ""}`.trim();
}
