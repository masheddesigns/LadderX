import type { MasterProfile, ResumeDocument } from "../types";
import { evaluateAtsScore } from "./atsScorer";
import { masterProfileToResume } from "./profileGapAnalysis";

export type CoverLetterTone =
  | "impact"
  | "executive"
  | "startup"
  | "referral";

export interface CoverLetterInput {
  resume: ResumeDocument;
  masterProfile?: MasterProfile;
  company: string;
  role: string;
  hiringManager: string;
  companyHook: string;
  jdText: string;
  tone: CoverLetterTone;
}

export interface GeneratedCoverLetter {
  subjectLine: string;
  body: string;
  matchedKeywords: string[];
  wordCount: number;
}

const GENERIC_COVER_WORDS = new Set([
  "complex",
  "business",
  "various",
  "several",
  "strong",
  "effective",
  "proven",
  "good",
  "great",
  "ability",
  "ensure",
  "understanding",
  "working",
  "knowledge",
  "relevant",
  "minimum",
  "preferred",
  "mandatory",
  "standard",
  "everyday",
  "present",
  "internal",
]);

function cleanBullet(raw: string): string {
  const cleaned = raw
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/^[•\-*\s]+/, "")
    .replace(/\s*[·•]\s*/g, " — ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

function formatHeadline(rawHeadline: string): string {
  const trimmed = rawHeadline.trim();
  if (!trimmed) return "Product Designer & Builder";
  if (trimmed.includes("|") && trimmed.length > 48) {
    return trimmed.split("|")[0].trim();
  }
  return trimmed;
}

function articleFor(phrase: string): "a" | "an" {
  return /^[aeiou]/i.test(phrase.trim()) ? "an" : "a";
}

function detectJdFocusPhrase(jdText: string): string {
  const t = jdText.toLowerCase();
  const focuses: string[] = [];
  if (/\b(ai|llm|agent|genai|midjourney|generative)\b/.test(t))
    focuses.push("AI-native product workflows");
  if (/\b(design system|design tokens|component library)\b/.test(t))
    focuses.push("scalable design systems");
  if (/\b(b2b|saas|erp|enterprise)\b/.test(t))
    focuses.push("B2B SaaS workflows");
  if (/\b(mobile|ios|android|flutter|react native)\b/.test(t))
    focuses.push("mobile & cross-platform UX");
  if (/\b(ad creative|performance marketing|paid social|meta|tiktok)\b/.test(t))
    focuses.push("high-velocity ad creative & iteration");
  if (/\b(fintech|e-commerce|shopping|consumer)\b/.test(t))
    focuses.push("consumer conversion & clarity");
  return focuses.slice(0, 2).join(" and ");
}

function pickTopBullets(
  resume: ResumeDocument,
  matchedKeywords: string[],
  limit = 3,
  masterProfile?: MasterProfile
): string[] {
  const expSource = [
    ...(resume.experience || []),
    ...(masterProfile?.experience || []),
  ];
  const expBullets = expSource.flatMap((e) =>
    (e.bullets || []).map((b) => ({
      text: cleanBullet(b),
      context: `${e.role} ${e.company}`,
    }))
  );
  const projectSource = [
    ...(resume.projects || []),
    ...(masterProfile?.projects || []),
  ];
  const projectBullets = projectSource
    .filter((p) => p.name.trim() && p.description.trim())
    .map((p) => ({
      text: cleanBullet(`${p.name.trim()} — ${p.description.trim()}`),
      context: p.name,
    }));
  const achievementBullets = (masterProfile?.achievements || []).map((a) => ({
    text: cleanBullet(a),
    context: "achievement",
  }));

  const seen = new Set<string>();
  const all = [...expBullets, ...projectBullets, ...achievementBullets].filter(
    (item) => {
      if (!item.text || item.text.length < 18) return false;
      const key = item.text.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }
  );

  const scored = all.map((item) => {
    const lower = `${item.text} ${item.context}`.toLowerCase();
    let score = 0;
    if (/(\d+%|\$\d+|\d+\+|\d+x|\d+k|\d+m|★)/i.test(item.text)) score += 3;
    for (const kw of matchedKeywords) {
      if (lower.includes(kw.toLowerCase())) score += 2;
    }
    return { text: item.text, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.text);
}

export function buildCoverLetter(
  input: CoverLetterInput
): GeneratedCoverLetter {
  const {
    resume,
    masterProfile,
    company,
    role,
    hiringManager,
    companyHook,
    jdText,
    tone,
  } = input;
  const name =
    resume.fullName.trim() || masterProfile?.fullName?.trim() || "Candidate";
  const headline = formatHeadline(
    resume.headline || masterProfile?.headline || ""
  );
  const article = articleFor(headline);
  const targetCompany = company.trim() || "your team";
  const targetRole =
    (role.trim() || headline || "this").replace(/\s+role$/i, "");
  const greeting = hiringManager.trim()
    ? `Dear ${hiringManager.trim()},`
    : `Dear ${targetCompany} Hiring Team,`;

  const atsResume = evaluateAtsScore(resume, jdText);
  const atsProfile = masterProfile
    ? evaluateAtsScore(masterProfileToResume(masterProfile), jdText)
    : null;
  const combinedMatched = Array.from(
    new Set([
      ...atsResume.matchedKeywords,
      ...(atsProfile?.matchedKeywords ?? []),
    ])
  );
  const matched = combinedMatched.filter(
    (k) => !GENERIC_COVER_WORDS.has(k.toLowerCase())
  );
  const bullets = pickTopBullets(
    resume,
    matched,
    tone === "referral" ? 2 : 3,
    masterProfile
  );
  const skillsLine = matched.slice(0, 5).join(", ");
  const jdFocus = detectJdFocusPhrase(jdText);
  const hook = companyHook.trim()
    ? ` ${companyHook.trim().replace(/\.$/, "")}.`
    : jdFocus
      ? ` The focus on ${jdFocus} matches the exact problems I love solving.`
      : "";

  const links = [
    resume.portfolioUrl.trim() && `Portfolio: ${resume.portfolioUrl.trim()}`,
    resume.linkedinUrl.trim() && `LinkedIn: ${resume.linkedinUrl.trim()}`,
    resume.githubUrl.trim() && `GitHub: ${resume.githubUrl.trim()}`,
  ].filter(Boolean);

  let paragraphs: string[] = [];

  if (tone === "startup") {
    paragraphs = [
      greeting,
      `I'm applying for the ${targetRole} role at ${targetCompany}.${hook} As ${article} ${headline}, I work end-to-end—from problem framing and interaction architecture to shipping production UI and validating with real users.`,
      bullets.length > 0
        ? `Here are a few shipped outcomes most relevant to ${targetCompany}:\n${bullets.map((b) => `• ${b}`).join("\n")}`
        : `Across my recent products, I've owned the full design-to-launch loop${skillsLine ? ` across ${skillsLine}` : ""} with a strong bias for speed and craft.`,
      skillsLine
        ? `My day-to-day toolkit maps directly to what ${targetCompany} needs (${skillsLine}), and I'm comfortable owning ambiguous product surfaces from day one.`
        : `I thrive in fast-moving teams where designers own outcomes end to end, and I'd love to bring that same momentum to ${targetCompany}.`,
      `Best,\n${name}${links.length ? `\n${links.join(" · ")}` : ""}`,
    ];
  } else if (tone === "executive") {
    paragraphs = [
      greeting,
      `I am writing to express my interest in the ${targetRole} position at ${targetCompany}.${hook} As ${article} ${headline}, I partner closely with product and engineering leaders to turn complex workflows into scalable, high-adoption experiences.`,
      bullets.length > 0
        ? `Selected delivery and impact highlights:\n${bullets.map((b) => `• ${b}`).join("\n")}`
        : `My experience spans design systems, cross-functional alignment, and measurable product execution at scale.`,
      skillsLine
        ? `With deep hands-on experience in ${skillsLine}, I can contribute immediately to ${targetCompany}'s product roadmap and design quality bar.`
        : `I welcome the opportunity to discuss how my background aligns with ${targetCompany}'s upcoming product priorities.`,
      `Thank you for your time and consideration.\n\nSincerely,\n${name}${links.length ? `\n${links.join(" · ")}` : ""}`,
    ];
  } else if (tone === "referral") {
    paragraphs = [
      greeting,
      `I'm reaching out about the ${targetRole} opening at ${targetCompany}.${hook} As ${article} ${headline}${skillsLine ? ` working across ${skillsLine}` : ""}, my background aligns closely with what your team is building.`,
      bullets.length > 0
        ? `Two quick highlights:\n${bullets.map((b) => `• ${b}`).join("\n")}`
        : "",
      `I've attached my resume${links.length ? ` (${links.join(" · ")})` : ""} and would love a brief chat if you're currently reviewing candidates.`,
      `Thanks,\n${name}`,
    ].filter(Boolean);
  } else {
    // "impact" (default recommended)
    paragraphs = [
      greeting,
      `I'm excited to apply for the ${targetRole} role at ${targetCompany}.${hook} As ${article} ${headline}, I focus on turning complex user workflows into clear, high-craft interfaces backed by measurable outcomes.`,
      bullets.length > 0
        ? `How my experience aligns with ${targetCompany}:\n${bullets.map((b) => `• ${b}`).join("\n")}`
        : `In my recent roles, I've designed and shipped production web and mobile experiences${skillsLine ? ` spanning ${skillsLine}` : ""}.`,
      skillsLine
        ? `Your role highlights ${skillsLine}—areas where I have shipped production work and can contribute from week one.`
        : `I'd welcome the chance to walk through relevant case studies and discuss how I can help ${targetCompany} hit its goals.`,
      `Thank you for your consideration.\n\nBest regards,\n${name}${links.length ? `\n${links.join(" · ")}` : ""}`,
    ];
  }

  const body = paragraphs.join("\n\n");
  const wordCount = body.split(/\s+/).filter(Boolean).length;
  const subjectLine = `Application for ${targetRole} — ${name}`;

  return {
    subjectLine,
    body,
    matchedKeywords: matched,
    wordCount,
  };
}

export function buildInterviewPrepNotes(input: {
  resume: ResumeDocument;
  masterProfile?: MasterProfile;
  company: string;
  role: string;
  jdText: string;
  salary?: string;
}): string {
  const { resume, masterProfile, company, role, jdText, salary } = input;
  const targetCompany = company.trim() || "this company";
  const targetRole = (role.trim() || "this role").replace(/\s+role$/i, "");
  const headline = formatHeadline(
    resume.headline || masterProfile?.headline || ""
  );
  const article = articleFor(headline);

  const ats = evaluateAtsScore(
    masterProfile ? masterProfileToResume(masterProfile) : resume,
    jdText
  );
  const matched = ats.matchedKeywords
    .filter((k) => !GENERIC_COVER_WORDS.has(k.toLowerCase()))
    .slice(0, 6);
  const missing = ats.missingKeywords
    .filter((k) => !GENERIC_COVER_WORDS.has(k.toLowerCase()))
    .slice(0, 5);
  const topProof = pickTopBullets(resume, matched, 3, masterProfile);

  const lines: string[] = [
    `=== INTERVIEW PREP: ${targetCompany} — ${targetRole} ===`,
    salary ? `Comp / Rate: ${salary}` : "",
    "",
    "1. 30-SECOND PITCH:",
    `"I'm ${article} ${headline} with experience shipping end-to-end web and mobile products. Most recently, ${topProof[0] ? topProof[0].charAt(0).toLowerCase() + topProof[0].slice(1) : "I led product design and prototyping across complex workflows."} I'm excited about ${targetCompany}'s ${targetRole} role because it combines ${matched.slice(0, 3).join(", ") || "strong product craft and execution"}."`,
    "",
    "2. CASE STUDIES & PROOF TO WALK THROUGH:",
    ...(topProof.length > 0
      ? topProof.map((b) => `• ${b}`)
      : ["• Prepare 2 end-to-end case studies showing problem, constraints, iteration, and outcome."]),
    "",
    "3. JD FOCUS & PREP GAPS:",
    matched.length > 0
      ? `• Strengths to emphasize: ${matched.join(", ")}`
      : "• Strengths to emphasize: End-to-end workflow design, prototyping, and engineering handoff.",
    missing.length > 0
      ? `• Prepare examples / talking points for: ${missing.join(", ")}`
      : "• Review role-specific metrics and edge cases from the JD.",
    "",
    "4. SMART QUESTIONS TO ASK:",
    `• What does success in the first 60–90 days look like for this ${targetRole} role?`,
    "• How do design, product, and engineering collaborate on reviews and handoff?",
    "• What's the biggest UX or product bottleneck the team is trying to solve right now?",
  ];

  return lines.filter((l, idx, arr) => !(l === "" && arr[idx - 1] === "")).join("\n");
}

export async function downloadCoverLetterPdf(
  resume: ResumeDocument,
  body: string,
  company: string,
  role: string
): Promise<void> {
  const { Document, Page, StyleSheet, Text, View, pdf } = await import(
    "@react-pdf/renderer"
  );
  const React = await import("react");

  const accent = resume.accentColor || "#1d4ed8";
  const fontFamily = resume.font === "serif" ? "Times-Roman" : "Helvetica";
  const boldFont =
    resume.font === "serif" ? "Times-Bold" : "Helvetica-Bold";

  const styles = StyleSheet.create({
    page: {
      padding: 48,
      fontFamily,
      fontSize: 10.5,
      lineHeight: 1.55,
      color: "#111827",
      backgroundColor: "#ffffff",
    },
    header: {
      borderBottomWidth: 1.5,
      borderBottomColor: accent,
      paddingBottom: 10,
      marginBottom: 18,
    },
    name: {
      fontFamily: boldFont,
      fontSize: 18,
      color: "#0f172a",
    },
    headline: {
      fontSize: 10,
      color: accent,
      marginTop: 2,
    },
    contact: {
      fontSize: 9,
      color: "#475569",
      marginTop: 4,
    },
    date: {
      fontSize: 9.5,
      color: "#64748b",
      marginBottom: 12,
    },
    paragraph: {
      marginBottom: 10,
      fontSize: 10.5,
      lineHeight: 1.55,
    },
  });

  const contactParts = [
    resume.location,
    resume.phone,
    resume.email,
    resume.portfolioUrl,
    resume.linkedinUrl,
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  const todayDisplay = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const blocks = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const doc = React.createElement(
    Document,
    { title: `${resume.fullName || "Cover Letter"} - ${company || role}` },
    React.createElement(
      Page,
      { size: "A4", style: styles.page },
      React.createElement(
        View,
        { style: styles.header },
        React.createElement(
          Text,
          { style: styles.name },
          resume.fullName || "Candidate"
        ),
        resume.headline
          ? React.createElement(
              Text,
              { style: styles.headline },
              resume.headline
            )
          : null,
        contactParts.length > 0
          ? React.createElement(
              Text,
              { style: styles.contact },
              contactParts.join(" · ")
            )
          : null
      ),
      React.createElement(Text, { style: styles.date }, todayDisplay),
      ...blocks.map((p, i) =>
        React.createElement(Text, { key: i, style: styles.paragraph }, p)
      )
    )
  );

  const blob = await pdf(doc).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = (resume.fullName || "Cover_Letter")
    .trim()
    .replace(/\s+/g, "_");
  const safeCompany = (company || role || "Application")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_");
  a.href = url;
  a.download = `${safeName}_Cover_Letter_${safeCompany}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
