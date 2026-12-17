import type { ResumeDocument } from "../types";
import { evaluateAtsScore } from "./atsScorer";

export type CoverLetterTone =
  | "impact"
  | "executive"
  | "startup"
  | "referral";

export interface CoverLetterInput {
  resume: ResumeDocument;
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

function cleanBullet(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/^[^·•]+·\s*/, "")
    .trim();
}

function pickTopBullets(
  resume: ResumeDocument,
  matchedKeywords: string[],
  limit = 3
): string[] {
  const all = resume.experience
    .flatMap((e) => e.bullets.map((b) => cleanBullet(b)))
    .filter(Boolean);

  const scored = all.map((b) => {
    const lower = b.toLowerCase();
    let score = 0;
    if (/(\d+%|\$\d+|\d+\+|\d+x|\d+k|\d+m)/i.test(b)) score += 3;
    for (const kw of matchedKeywords) {
      if (lower.includes(kw.toLowerCase())) score += 2;
    }
    return { b, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.b);
}

export function buildCoverLetter(
  input: CoverLetterInput
): GeneratedCoverLetter {
  const { resume, company, role, hiringManager, companyHook, jdText, tone } =
    input;
  const name = resume.fullName.trim() || "Candidate";
  const headline = resume.headline.trim();
  const targetCompany = company.trim() || "your team";
  const targetRole = role.trim() || headline || "this role";
  const greeting = hiringManager.trim()
    ? `Dear ${hiringManager.trim()},`
    : `Dear ${targetCompany} Hiring Team,`;

  const ats = evaluateAtsScore(resume, jdText);
  const matched = ats.matchedKeywords;
  const bullets = pickTopBullets(resume, matched, tone === "referral" ? 2 : 3);
  const skillsLine = matched.slice(0, 6).join(", ");
  const hook = companyHook.trim()
    ? ` ${companyHook.trim().replace(/\.$/, "")}.`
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
      `I'm applying for the ${targetRole} role at ${targetCompany}.${hook} I'm a ${headline || "builder"} who ships fast, owns outcomes end-to-end, and turns ambiguous problems into measurable product results.`,
      bullets.length > 0
        ? `A few highlights most relevant to ${targetCompany}:\n${bullets.map((b) => `• ${b}`).join("\n")}`
        : `Across my recent work, I've focused on delivering high-craft, production-ready outcomes${skillsLine ? ` using ${skillsLine}` : ""}.`,
      skillsLine
        ? `My core toolkit aligns directly with what you're looking for (${skillsLine}), and I'd love to bring that same speed and ownership to ${targetCompany}.`
        : `I'd love to bring this same speed and ownership to ${targetCompany}.`,
      `Best,\n${name}${links.length ? `\n${links.join(" · ")}` : ""}`,
    ];
  } else if (tone === "executive") {
    paragraphs = [
      greeting,
      `I am writing to express my strong interest in the ${targetRole} position at ${targetCompany}.${hook} With a track record of leading complex initiatives and aligning cross-functional teams around measurable business outcomes, I am excited about the opportunity to contribute at scale.`,
      bullets.length > 0
        ? `Selected leadership and delivery outcomes:\n${bullets.map((b) => `• ${b}`).join("\n")}`
        : `My background spans strategy, execution, and mentoring teams to deliver reliable, high-impact results.`,
      skillsLine
        ? `In particular, my experience across ${skillsLine} positions me to make an immediate impact on ${targetCompany}'s roadmap.`
        : `I welcome the opportunity to discuss how my experience aligns with ${targetCompany}'s upcoming priorities.`,
      `Thank you for your time and consideration.\n\nSincerely,\n${name}${links.length ? `\n${links.join(" · ")}` : ""}`,
    ];
  } else if (tone === "referral") {
    paragraphs = [
      greeting,
      `I'm reaching out regarding the ${targetRole} opening at ${targetCompany}.${hook} Based on my background as a ${headline || "specialist"}${skillsLine ? ` in ${skillsLine}` : ""}, I believe I can contribute right away.`,
      bullets.length > 0
        ? `Two quick highlights:\n${bullets.map((b) => `• ${b}`).join("\n")}`
        : "",
      `I've attached my resume${links.length ? ` (${links.join(" · ")})` : ""} and would appreciate a brief chat if the team is currently reviewing candidates.`,
      `Thanks,\n${name}`,
    ].filter(Boolean);
  } else {
    // "impact" (default recommended)
    paragraphs = [
      greeting,
      `I'm excited to apply for the ${targetRole} role at ${targetCompany}.${hook} As a ${headline || "professional"}, I focus on pairing strong craft with measurable impact.`,
      bullets.length > 0
        ? `Why my background is a strong fit for ${targetCompany}:\n${bullets.map((b) => `• ${b}`).join("\n")}`
        : `In my recent roles, I have consistently delivered user-focused, scalable solutions${skillsLine ? ` across ${skillsLine}` : ""}.`,
      skillsLine
        ? `Your role emphasizes ${skillsLine}—areas where I have hands-on production experience and can ramp up quickly.`
        : `I'd welcome the chance to discuss how I can help ${targetCompany} hit its goals.`,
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
      ...blocks.map((blk, i) =>
        React.createElement(Text, { key: i, style: styles.paragraph }, blk)
      )
    )
  );

  const blob = await pdf(doc).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const slug = (company || role || "Cover_Letter")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  a.download = `${(resume.fullName || "Candidate").replace(/\s+/g, "_")}_Cover_Letter_${slug}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
