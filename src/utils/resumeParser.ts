import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import mammoth from "mammoth";
import { createBlankResume } from "../data/seed";
import {
  DEFAULT_SECTION_ORDER,
  type ResumeCustomSection,
  type ResumeDocument,
  type ResumeEducationItem,
  type ResumeExperienceItem,
  type ResumeSkillGroup,
} from "../types";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export interface ExtractedResumeData {
  text: string;
  urls: string[];
}

interface PdfTextChunk {
  str: string;
  x1: number;
  x2: number;
  y: number;
}

interface PdfLinkBox {
  url: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function attachLinksToLine(chunks: PdfTextChunk[], links: PdfLinkBox[]): string {
  if (chunks.length === 0) return "";
  const sorted = [...chunks].sort((a, b) => a.x1 - b.x1);

  // Group contiguous chunks that fall inside the same link box
  const segments: Array<{ text: string; url?: string }> = [];
  for (const ch of sorted) {
    const matchedLink = links.find(
      (l) =>
        ch.y >= l.y1 - 4 &&
        ch.y <= l.y2 + 4 &&
        ch.x2 >= l.x1 - 2 &&
        ch.x1 <= l.x2 + 2
    );
    const last = segments[segments.length - 1];
    if (last && last.url === matchedLink?.url) {
      last.text += (last.text && ch.str ? " " : "") + ch.str;
    } else {
      segments.push({ text: ch.str, url: matchedLink?.url });
    }
  }

  return segments
    .map((seg) => {
      const t = seg.text.trim();
      if (!t) return "";
      if (seg.url && !t.includes("http") && t.length <= 45) {
        return `[${t}](${seg.url})`;
      }
      return t;
    })
    .filter(Boolean)
    .join(" ")
    .replace(/\(\s+\[/g, "([")
    .replace(/\]\(([^)]+)\)\s+\)/g, "]($1))");
}

export async function extractTextFromFile(
  file: File
): Promise<ExtractedResumeData> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".pdf")) {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pages: string[] = [];
    const urls: string[] = [];

    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const [content, annotations] = await Promise.all([
        page.getTextContent(),
        page.getAnnotations(),
      ]);

      const pageLinks: PdfLinkBox[] = [];
      for (const annot of annotations) {
        if (
          annot &&
          typeof annot === "object" &&
          "url" in annot &&
          typeof annot.url === "string" &&
          annot.url.trim()
        ) {
          const url = annot.url.trim();
          urls.push(url);
          if (Array.isArray(annot.rect) && annot.rect.length === 4) {
            const [rx1, ry1, rx2, ry2] = annot.rect as number[];
            pageLinks.push({
              url,
              x1: Math.min(rx1, rx2),
              y1: Math.min(ry1, ry2),
              x2: Math.max(rx1, rx2),
              y2: Math.max(ry1, ry2),
            });
          }
        }
      }

      const lines: PdfTextChunk[][] = [];
      let currentLine: PdfTextChunk[] = [];
      let lastY: number | null = null;

      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const x1 = Array.isArray(item.transform) ? item.transform[4] : 0;
        const y = Array.isArray(item.transform) ? item.transform[5] : 0;
        const width = typeof item.width === "number" ? item.width : item.str.length * 4;

        if (lastY !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.length > 0) lines.push(currentLine);
          currentLine = [{ str: item.str, x1, x2: x1 + width, y }];
        } else {
          currentLine.push({ str: item.str, x1, x2: x1 + width, y });
        }
        lastY = y;
        if (item.hasEOL) {
          if (currentLine.length > 0) lines.push(currentLine);
          currentLine = [];
          lastY = null;
        }
      }
      if (currentLine.length > 0) lines.push(currentLine);

      pages.push(
        lines.map((chunks) => attachLinksToLine(chunks, pageLinks)).join("\n")
      );
    }

    return { text: pages.join("\n"), urls: [...new Set(urls)] };
  }

  if (lower.endsWith(".docx")) {
    const buffer = await file.arrayBuffer();
    const htmlRes = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const html = htmlRes.value || "";
    const hrefMatches = Array.from(
      html.matchAll(/href="([^"]+)"/gi)
    ).map((m) => m[1]);

    // Convert <a href="url">label</a> to [label](url) and block tags to newlines
    const textWithLinks = html
      .replace(/<a[^>]+href="([^"]+)"[^>]*>(.*?)<\/a>/gi, "[$2]($1)")
      .replace(/<\/(p|li|h[1-6]|div|tr)>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&nbsp;/g, " ");

    return {
      text: textWithLinks,
      urls: [...new Set(hrefMatches)],
    };
  }

  return { text: await file.text(), urls: [] };
}

type SectionKey =
  | "header"
  | "summary"
  | "skills"
  | "languages"
  | "experience"
  | "projects"
  | "education"
  | "certifications"
  | "awards"
  | "publications"
  | "volunteer"
  | "interests"
  | "references";

const SECTION_PATTERNS: Array<[RegExp, SectionKey]> = [
  [/^(summary|profile|about|objective)\b/i, "summary"],
  [/^(core\s+skills|skills|technical\s+skills|competencies)\b/i, "skills"],
  [/^languages?\b/i, "languages"],
  [
    /^(work\s+experience|experience|employment(\s+history)?|career\s+history)\b/i,
    "experience",
  ],
  [/^(projects|selected\s+projects|side\s+projects)\b/i, "projects"],
  [/^education\b/i, "education"],
  [/^(certifications?|licenses?|courses?)\b/i, "certifications"],
  [/^(awards?|honors?|achievements?)\b/i, "awards"],
  [/^(publications?|papers?|research)\b/i, "publications"],
  [/^(volunteer(ing)?|leadership|community)\b/i, "volunteer"],
  [/^(interests?|hobbies)\b/i, "interests"],
  [/^references?\b/i, "references"],
];

function detectSection(line: string): SectionKey | null {
  const clean = line.replace(/[:\-–—_]+$/, "").trim();
  if (clean.length > 40) return null;
  for (const [re, key] of SECTION_PATTERNS) {
    if (re.test(clean)) return key;
  }
  return null;
}

const DATE_RANGE_RE =
  /(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|\d{4})\s*[\d{0,4}]*\s*[–—-]\s*(?:present|current|jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|\d{4})/i;

export function parseResumeText(
  rawText: string,
  variantName = "Imported Resume",
  extractedUrls: string[] = []
): ResumeDocument {
  const doc = createBlankResume(variantName);
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const buckets: Record<SectionKey, string[]> = {
    header: [],
    summary: [],
    skills: [],
    languages: [],
    experience: [],
    projects: [],
    education: [],
    certifications: [],
    awards: [],
    publications: [],
    volunteer: [],
    interests: [],
    references: [],
  };

  let current: SectionKey = "header";
  for (const line of lines) {
    const nextSection = detectSection(line);
    if (nextSection) {
      current = nextSection;
      continue;
    }
    buckets[current].push(line);
  }

  // 1. Header fields
  const headerRaw = buckets.header.join(" ");
  const headerInlineLinks = Array.from(
    headerRaw.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)
  ).map((m) => ({ label: m[1].toLowerCase(), url: m[2] }));

  const textUrls = rawText.match(/https?:\/\/[^\s)]+/gi) ?? [];
  const allUrls = [...new Set([...extractedUrls, ...textUrls])];

  const emailMatch = rawText.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
  );
  const mailtoUrl = allUrls.find((u) => u.toLowerCase().startsWith("mailto:"));
  if (emailMatch) doc.email = emailMatch[0];
  else if (mailtoUrl) doc.email = mailtoUrl.replace(/^mailto:/i, "");

  const phoneMatch = rawText.match(/(\+?\d[\d\s\-()]{8,16}\d)/);
  if (phoneMatch) doc.phone = phoneMatch[1].trim();

  const linkedinLink =
    headerInlineLinks.find((l) => l.label.includes("linkedin"))?.url ||
    allUrls.find((u) => u.toLowerCase().includes("linkedin.com/in/"));
  if (linkedinLink) doc.linkedinUrl = linkedinLink;

  const githubLink =
    headerInlineLinks.find((l) => l.label.includes("github"))?.url ||
    allUrls.find((u) => u.toLowerCase().includes("github.com/"));
  if (githubLink) doc.githubUrl = githubLink;

  const portfolioLink =
    headerInlineLinks.find(
      (l) =>
        l.label.includes("portfolio") ||
        l.label.includes("website") ||
        l.label.includes("site")
    )?.url ||
    allUrls.find((u) => {
      const l = u.toLowerCase();
      return (
        l.startsWith("http") &&
        !l.includes("linkedin.com") &&
        !l.includes("github.com") &&
        !l.includes("play.google.com") &&
        !l.includes("coursera.org") &&
        !l.includes("internshala.com")
      );
    });
  if (portfolioLink) doc.portfolioUrl = portfolioLink;

  const stripMdLinks = (s: string) =>
    s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  if (buckets.header[0]) {
    doc.fullName = stripMdLinks(buckets.header[0]);
  }
  if (buckets.header[1] && !buckets.header[1].includes("@")) {
    doc.headline = stripMdLinks(buckets.header[1]);
  }
  const locationLine = buckets.header.find(
    (l, idx) => idx > 0 && l.includes(",") && !l.includes("@") && l.length < 80
  );
  if (locationLine) {
    doc.location = stripMdLinks(locationLine.split("·")[0]).trim();
  }

  // 2. Summary
  if (buckets.summary.length > 0) {
    doc.summary = stripMdLinks(buckets.summary.join(" "));
  }

  // 3. Skills
  if (buckets.skills.length > 0) {
    const parsedSkills: ResumeSkillGroup[] = [];
    for (const line of buckets.skills) {
      const cleanLine = stripMdLinks(line);
      const colonIdx = cleanLine.indexOf(":");
      if (colonIdx > 0 && colonIdx < 35) {
        parsedSkills.push({
          id: `sk-${Date.now()}-${parsedSkills.length}`,
          label: cleanLine.slice(0, colonIdx).trim(),
          items: cleanLine.slice(colonIdx + 1).trim(),
        });
      } else if (parsedSkills.length > 0) {
        const last = parsedSkills[parsedSkills.length - 1];
        last.items = `${last.items}${last.items ? " " : ""}${cleanLine}`;
      } else {
        parsedSkills.push({
          id: `sk-${Date.now()}-0`,
          label: "Skills",
          items: cleanLine,
        });
      }
    }
    if (parsedSkills.length > 0) doc.skills = parsedSkills;
  }

  // 4. Languages
  if (buckets.languages.length > 0) {
    doc.languages = stripMdLinks(buckets.languages.join(" · "));
  }

  // 5. Work Experience (preserves [Label](URL) inline links!)
  if (buckets.experience.length > 0) {
    const expList: ResumeExperienceItem[] = [];
    let currentExp: ResumeExperienceItem | null = null;

    const pushCurrent = () => {
      if (currentExp) {
        if (currentExp.bullets.length === 0) currentExp.bullets = [""];
        expList.push(currentExp);
      }
    };

    for (let idx = 0; idx < buckets.experience.length; idx++) {
      const line = buckets.experience[idx];
      const nextLine = buckets.experience[idx + 1] ?? "";
      const nextNextLine = buckets.experience[idx + 2] ?? "";

      const isBullet = /^[•\-–*▪]\s*/.test(line);
      if (isBullet) {
        const cleaned = line.replace(/^[•\-–*▪]\s*/, "").trim();
        if (!currentExp) {
          currentExp = {
            id: `exp-${Date.now()}-${expList.length}`,
            company: "Experience",
            location: "",
            role: "",
            period: "",
            subtitle: "",
            bullets: [],
          };
        }
        currentExp.bullets.push(cleaned);
        continue;
      }

      if (DATE_RANGE_RE.test(line)) {
        if (!currentExp) {
          currentExp = {
            id: `exp-${Date.now()}-${expList.length}`,
            company: "",
            location: "",
            role: "",
            period: stripMdLinks(line),
            subtitle: "",
            bullets: [],
          };
        } else {
          currentExp.period = stripMdLinks(line);
        }
        continue;
      }

      const cleanLine = stripMdLinks(line);
      const looksLikeNewHeader =
        !currentExp ||
        DATE_RANGE_RE.test(nextLine) ||
        (!cleanLine.endsWith(".") &&
          cleanLine.length < 75 &&
          !/^[•\-–*▪]/.test(nextLine) &&
          DATE_RANGE_RE.test(nextNextLine));

      if (currentExp && currentExp.bullets.length > 0 && !looksLikeNewHeader) {
        currentExp.bullets[currentExp.bullets.length - 1] += ` ${line}`;
        continue;
      }

      if (!currentExp || currentExp.bullets.length > 0) {
        pushCurrent();
        const parts = stripMdLinks(line)
          .split("·")
          .map((p) => p.trim());
        currentExp = {
          id: `exp-${Date.now()}-${expList.length}`,
          company: parts[0] ?? stripMdLinks(line),
          location: parts[1] ?? "",
          role: "",
          period: "",
          subtitle: "",
          bullets: [],
        };
      } else if (!currentExp.role) {
        currentExp.role = stripMdLinks(line);
      } else if (!currentExp.subtitle) {
        currentExp.subtitle = stripMdLinks(line);
      } else {
        currentExp.subtitle += ` ${stripMdLinks(line)}`;
      }
    }
    pushCurrent();
    if (expList.length > 0) doc.experience = expList;
  }

  // 6. Education
  if (buckets.education.length > 0) {
    const eduList: ResumeEducationItem[] = buckets.education.map((line, i) => {
      const cleaned = stripMdLinks(line.replace(/^[•\-–*▪]\s*/, "").trim());
      const parts = cleaned.split("·").map((p) => p.trim());
      return {
        id: `edu-${Date.now()}-${i}`,
        degree: parts[0] ?? cleaned,
        school: parts[1] ?? "",
        period: parts[2] ?? "",
      };
    });
    doc.education = eduList;
  }

  // 7. Certifications (preserves [Credential](URL) inline links!)
  if (buckets.certifications.length > 0) {
    doc.certifications = buckets.certifications.map((l) =>
      l.replace(/^[•\-–*▪]\s*/, "").trim()
    );
  }

  // 8. Additional sections (Awards, Publications, Volunteer, Interests, References)
  const extraSections: Array<[SectionKey, string]> = [
    ["awards", "Awards & Honors"],
    ["publications", "Publications"],
    ["volunteer", "Volunteer & Leadership"],
    ["interests", "Interests"],
    ["references", "References"],
  ];
  const customSections: ResumeCustomSection[] = [];
  const extraIds: string[] = [];

  for (const [key, title] of extraSections) {
    if (buckets[key].length > 0) {
      const id = `custom-${key}-${Date.now()}`;
      customSections.push({
        id,
        title,
        items: buckets[key].map((l) => l.replace(/^[•\-–*▪]\s*/, "").trim()),
      });
      extraIds.push(id);
    }
  }

  if (customSections.length > 0) {
    doc.customSections = customSections;
    doc.sectionOrder = [...DEFAULT_SECTION_ORDER, ...extraIds];
  }

  return doc;
}
