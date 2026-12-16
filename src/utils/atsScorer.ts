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
  ai: ["artificial intelligence"],
  "artificial intelligence": ["ai"],
  ux: ["user experience"],
  "user experience": ["ux"],
  ui: ["user interface"],
  "user interface": ["ui"],
  qa: ["quality assurance"],
  "quality assurance": ["qa"],
  pm: ["product management", "project management"],
  seo: ["search engine optimization"],
  "ci/cd": ["continuous integration", "continuous delivery"],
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
        : "Add email, phone, and at least one LinkedIn/Portfolio/GitHub link",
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

  // 3. Impact, Metrics & Bullet Hygiene (30 pts)
  const bullets = resume.experience.flatMap((e) =>
    e.bullets.filter((b) => b.trim())
  );
  const metricBullets = bullets.filter((b) =>
    /\d+[%+kKmMbBxX$€£₹★*]?|\b\d{2,}\b/.test(b)
  );
  const actionBullets = bullets.filter((b) => {
    const words = b.toLowerCase().split(/\s+/);
    return words.some((w) => ACTION_VERBS.has(w.replace(/[^a-z]/g, "")));
  });
  const weakBullets = bullets.filter((b) => WEAK_OPENERS_RE.test(b.trim()));
  const longBullets = bullets.filter(
    (b) => b.trim().split(/\s+/).length > 40
  );

  const expPts =
    (bullets.length >= 3 ? 8 : bullets.length > 0 ? 4 : 0) +
    (metricBullets.length >= 2 ? 10 : metricBullets.length === 1 ? 5 : 0) +
    (actionBullets.length >= 3 ? 8 : actionBullets.length > 0 ? 4 : 0) +
    (weakBullets.length === 0 && longBullets.length <= 1 ? 4 : 0);
  score += expPts;
  checks.push({
    label: "Impact & Bullet Hygiene",
    passed:
      metricBullets.length >= 2 &&
      actionBullets.length >= 3 &&
      weakBullets.length === 0,
    detail: `${metricBullets.length} quantified · ${actionBullets.length} action verbs${
      weakBullets.length > 0 ? ` · ${weakBullets.length} passive opener(s)` : ""
    }${longBullets.length > 1 ? ` · ${longBullets.length} >40 words` : ""}`,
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

  // 5. ATS Layout Safety (15 pts)
  const isSingleColumn = resume.template !== "sidebar";
  score += isSingleColumn ? 15 : 8;
  checks.push({
    label: "ATS Layout Safety",
    passed: isSingleColumn,
    detail: isSingleColumn
      ? "Single-column ATS-safe layout"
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
      if (w.length >= 3 || ALIASES[w]) {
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

    let earnedWeight = 0;
    let totalWeight = 0;

    for (const term of targets) {
      const weight = term.includes(" ") ? 1.5 : 1.0;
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
    ? `In my recent role as ${resume.experience[0]?.role || "a team member"} at ${resume.experience[0]?.company || "my previous company"}, ${topBullet.charAt(0).toLowerCase() + topBullet.slice(1)}`
    : ""
}

I would welcome the opportunity to discuss how my background aligns with your team's goals. Thank you for your time and consideration.

Sincerely,
${resume.fullName || "Your Name"}${resume.email ? `\n${resume.email}` : ""}${resume.portfolioUrl ? `\n${resume.portfolioUrl}` : ""}`.trim();
}
