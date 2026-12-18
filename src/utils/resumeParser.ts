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
      const viewport = page.getViewport({ scale: 1 });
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
            const [rx1, ry1, rx2, ry2] = annot.rect as [
              number,
              number,
              number,
              number,
            ];
            const [vx1, vy1] = viewport.convertToViewportPoint(rx1, ry1);
            const [vx2, vy2] = viewport.convertToViewportPoint(rx2, ry2);
            pageLinks.push({
              url,
              x1: Math.min(vx1, vx2),
              y1: Math.min(vy1, vy2),
              x2: Math.max(vx1, vx2),
              y2: Math.max(vy1, vy2),
            });
          }
        }
      }

      const chunks: PdfTextChunk[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const tx = Array.isArray(item.transform)
          ? pdfjsLib.Util.transform(viewport.transform, item.transform)
          : [1, 0, 0, 1, 0, 0];
        const x1 = tx[4];
        const y = tx[5];
        const width =
          typeof item.width === "number" ? item.width : item.str.length * 4;
        chunks.push({ str: item.str, x1, x2: x1 + width, y });
      }

      // Sort visually top-to-bottom in viewport space (y increases downward), then left-to-right
      chunks.sort((a, b) => a.y - b.y || a.x1 - b.x1);
      const lines: PdfTextChunk[][] = [];
      for (const ch of chunks) {
        const lastLine = lines[lines.length - 1];
        if (lastLine && Math.abs(ch.y - lastLine[0].y) <= 4) {
          lastLine.push(ch);
        } else {
          lines.push([ch]);
        }
      }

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
  | "additional"
  | "references";

const SECTION_PATTERNS: Array<[RegExp, SectionKey]> = [
  [/^(summary|profile|about|objective)$/i, "summary"],
  [/^(core\s+skills|skills|technical\s+skills|competencies)$/i, "skills"],
  [/^languages?$/i, "languages"],
  [
    /^(work\s+experience|experience|employment(\s+history)?|career\s+history)$/i,
    "experience",
  ],
  [/^(projects|selected\s+projects|side\s+projects)$/i, "projects"],
  [/^education$/i, "education"],
  [/^(certifications?|licenses?|courses?)$/i, "certifications"],
  [/^(awards?|honors?|achievements?)$/i, "awards"],
  [/^(publications?|papers?|research)$/i, "publications"],
  [/^(volunteer(ing)?|leadership|community)$/i, "volunteer"],
  [/^(interests?|hobbies)$/i, "interests"],
  [
    /^(additional\s+information|additional\s+details|other\s+information)$/i,
    "additional",
  ],
  [/^references?$/i, "references"],
];

function detectSection(line: string): SectionKey | null {
  // Reject key-value lines like "Experience: 4 Years" or "Languages: English, Hindi"
  if (/:\s*\S+/.test(line)) return null;
  const clean = line.replace(/[:\-–—_]+$/, "").trim();
  if (clean.length > 40) return null;
  for (const [re, key] of SECTION_PATTERNS) {
    if (re.test(clean)) return key;
  }
  return null;
}

const BULLET_PREFIX_RE =
  /^[•●○◦▪▫■□▸▹►▻◆◇❖➢➣➤\-–—*·\uF0B7\u2022\u25CF\u25AA\u25E6]\s*/;

const DATE_RANGE_RE =
  /(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|\d{4})(?:\s+\d{1,4})?\s*(?:[–—\-\u2010-\u2015\u2212]|\bto\b)\s*(?:present|current|now|ongoing|jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|\d{4})(?:\s+\d{1,4})?/i;

const DURATION_ONLY_RE = /^\d+\s+(?:months?|years?|yrs?)$/i;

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
    additional: [],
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

  const stripContactTokens = (s: string) =>
    stripMdLinks(s)
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "")
      .replace(/https?:\/\/[^\s)]+/gi, "")
      .replace(/\+?\d[\d\s\-()]{8,16}\d/g, "")
      .replace(/\bExperience:\s*[^·|]+/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();

  const headerCandidates = buckets.header
    .map((l) => stripContactTokens(l))
    .filter(
      (l) =>
        l.length > 0 &&
        !DATE_RANGE_RE.test(l) &&
        !DURATION_ONLY_RE.test(l)
    );

  const nameIdx = headerCandidates.findIndex(
    (l) => l.length <= 60 && !l.includes(",")
  );
  if (nameIdx >= 0) {
    doc.fullName = headerCandidates[nameIdx];
  }

  const headlineIdx = headerCandidates.findIndex(
    (l, idx) =>
      idx > nameIdx &&
      l.length <= 90 &&
      !/^[A-Z][a-zA-Z\s]+,\s*[A-Z][a-zA-Z\s]+$/.test(l)
  );
  if (headlineIdx >= 0) {
    doc.headline = headerCandidates[headlineIdx];
  }

  const locationLine = buckets.header
    .map((l) => stripContactTokens(l))
    .find(
      (l) =>
        l !== doc.fullName &&
        l !== doc.headline &&
        l.includes(",") &&
        l.length < 80
    );
  if (locationLine) {
    doc.location = locationLine.split("·")[0].trim();
  }

  // 2. Summary & unlabelled skill-pill lines in header
  const looksLikeSkillCluster = (line: string) => {
    if (/[.!?]$/.test(line) || /\.\s+[A-Z]/.test(line) || /,\s+[a-z]/.test(line)) {
      return false;
    }
    const words = line.split(/\s+/).filter(Boolean);
    if (words.length < 2) return false;
    // Prose wrapped lines often start lowercase or have many lowercase words
    if (/^[a-z]/.test(words[0])) return false;
    const lowercaseWords = words.filter((w) => /^[a-z]{3,}$/.test(w)).length;
    return lowercaseWords / words.length < 0.4;
  };

  if (buckets.summary.length > 0) {
    doc.summary = stripMdLinks(buckets.summary.join(" "));
  } else {
    const tailCandidates = headerCandidates.filter(
      (l, idx) =>
        idx > Math.max(nameIdx, headlineIdx) &&
        l !== locationLine &&
        (l.length >= 45 || looksLikeSkillCluster(l))
    );
    // Split from the end: trailing lines that look like skill clusters are skills; everything before is summary
    let splitIdx = tailCandidates.length;
    while (splitIdx > 0 && looksLikeSkillCluster(tailCandidates[splitIdx - 1])) {
      splitIdx--;
    }
    const proseLines = tailCandidates.slice(0, splitIdx);
    const inferredSkillLines = tailCandidates.slice(splitIdx);

    if (proseLines.length > 0) {
      doc.summary = proseLines.join(" ");
    }
    if (buckets.skills.length === 0 && inferredSkillLines.length > 0) {
      doc.skills = [
        {
          id: `sk-${Date.now()}-0`,
          label: "Skills",
          items: inferredSkillLines.join(" "),
        },
      ];
    }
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
    const pendingPeriods: string[] = [];

    const splitRoleAndCompany = (text: string) => {
      const dotParts = text
        .split(/[·|]/)
        .map((p) => p.trim())
        .filter(Boolean);
      if (dotParts.length >= 2) {
        return {
          company: dotParts[0],
          role: dotParts.slice(1).join(" · "),
        };
      }
      const dashIdx = text.lastIndexOf("-");
      if (dashIdx > 2 && dashIdx < text.length - 2) {
        return {
          role: text.slice(0, dashIdx).trim(),
          company: text.slice(dashIdx + 1).trim(),
        };
      }
      return { company: text, role: "" };
    };

    const pushCurrent = () => {
      if (currentExp) {
        if (!currentExp.period && pendingPeriods.length > 0) {
          currentExp.period = pendingPeriods.shift() ?? "";
        }
        if (currentExp.bullets.length === 0) currentExp.bullets = [""];
        expList.push(currentExp);
      }
    };

    for (let idx = 0; idx < buckets.experience.length; idx++) {
      const line = buckets.experience[idx];
      const nextLine = buckets.experience[idx + 1] ?? "";
      const nextNextLine = buckets.experience[idx + 2] ?? "";

      const isBullet = BULLET_PREFIX_RE.test(line);
      if (isBullet) {
        const cleaned = line.replace(BULLET_PREFIX_RE, "").trim();
        if (!currentExp) {
          currentExp = {
            id: `exp-${Date.now()}-${expList.length}`,
            company: "Experience",
            location: "",
            role: "",
            period: pendingPeriods.shift() ?? "",
            subtitle: "",
            bullets: [],
          };
        }
        currentExp.bullets.push(cleaned);
        continue;
      }

      if (DATE_RANGE_RE.test(line)) {
        const dateMatch = line.match(DATE_RANGE_RE);
        const periodText = stripMdLinks(dateMatch ? dateMatch[0] : line).trim();
        const rest = stripMdLinks(line.replace(DATE_RANGE_RE, ""))
          .replace(/^[·\-–—\s]+|[·\-–—\s]+$/g, "")
          .trim();

        if (rest) {
          if (currentExp && (currentExp.bullets.length > 0 || currentExp.company)) {
            pushCurrent();
          }
          const { company, role } = splitRoleAndCompany(rest);
          currentExp = {
            id: `exp-${Date.now()}-${expList.length}`,
            company,
            location: "",
            role,
            period: periodText,
            subtitle: "",
            bullets: [],
          };
        } else if (currentExp && !currentExp.period) {
          currentExp.period = periodText;
        } else {
          pendingPeriods.push(periodText);
        }
        continue;
      }

      const cleanLine = stripMdLinks(line);
      const canBeHeader = !cleanLine.endsWith(".") && cleanLine.length <= 90;
      const looksLikeRoleCompany =
        canBeHeader &&
        (/[·|]/.test(cleanLine) ||
          /^[A-Za-z0-9 &/+]+-[A-Za-z0-9 &.,]+$/.test(cleanLine));

      const looksLikeSentenceBullet =
        currentExp &&
        currentExp.company &&
        !looksLikeRoleCompany &&
        (cleanLine.endsWith(".") || cleanLine.length > 75);

      const looksLikeNewHeader =
        !currentExp ||
        (canBeHeader &&
          (looksLikeRoleCompany ||
            DATE_RANGE_RE.test(nextLine) ||
            (!BULLET_PREFIX_RE.test(nextLine) && DATE_RANGE_RE.test(nextNextLine))));

      if (currentExp && (currentExp.bullets.length > 0 || looksLikeSentenceBullet) && !looksLikeNewHeader) {
        currentExp.bullets.push(line);
        continue;
      }

      if (!currentExp || currentExp.bullets.length > 0 || looksLikeRoleCompany) {
        pushCurrent();
        const { company, role } = splitRoleAndCompany(cleanLine);
        currentExp = {
          id: `exp-${Date.now()}-${expList.length}`,
          company,
          location: "",
          role,
          period: pendingPeriods.shift() ?? "",
          subtitle: "",
          bullets: [],
        };
      } else if (!currentExp.role) {
        currentExp.role = cleanLine;
      } else if (!currentExp.subtitle) {
        currentExp.subtitle = cleanLine;
      } else {
        currentExp.subtitle += ` ${cleanLine}`;
      }
    }
    pushCurrent();
    if (expList.length > 0) doc.experience = expList;
  }

  // 6. Education (group multi-line school/grade lines with their degree header)
  if (buckets.education.length > 0) {
    const eduList: ResumeEducationItem[] = [];
    const pendingEduPeriods: string[] = [];
    const EDU_PERIOD_ONLY_RE =
      /^(?:19|20)\d{2}(?:\s*[–—-]\s*(?:(?:19|20)\d{2}|present))?$/i;
    const EDU_START_RE =
      /\b(diploma|b\.?\s?sc|b\.?\s?tech|b\.?\s?e|m\.?\s?sc|m\.?\s?tech|mba|bachelor|master|phd|10th|12th)\b/i;

    for (const line of buckets.education) {
      const cleaned = stripMdLinks(line.replace(BULLET_PREFIX_RE, "").trim());
      if (!cleaned) continue;

      if (EDU_PERIOD_ONLY_RE.test(cleaned)) {
        const lastWithoutPeriod = eduList.find((e) => !e.period);
        if (lastWithoutPeriod) {
          lastWithoutPeriod.period = cleaned;
        } else {
          pendingEduPeriods.push(cleaned);
        }
        continue;
      }

      const yearMatch = cleaned.match(
        /\b((?:19|20)\d{2}(?:\s*[–—-]\s*(?:(?:19|20)\d{2}|present))?)\b/i
      );
      const isNewEntry =
        eduList.length === 0 ||
        cleaned.includes("|") ||
        cleaned.includes("·") ||
        EDU_START_RE.test(cleaned);

      if (isNewEntry) {
        const withoutYear = yearMatch
          ? cleaned.replace(yearMatch[0], "").replace(/[·|]+$/, "").trim()
          : cleaned;
        const parts = withoutYear
          .split(/[·|]/)
          .map((p) => p.trim())
          .filter(Boolean);
        eduList.push({
          id: `edu-${Date.now()}-${eduList.length}`,
          degree: parts[0] ?? withoutYear,
          school: parts.slice(1).join(" · "),
          period: yearMatch ? yearMatch[1] : (pendingEduPeriods.shift() ?? ""),
        });
      } else {
        const last = eduList[eduList.length - 1];
        last.school = last.school ? `${last.school} · ${cleaned}` : cleaned;
      }
    }
    doc.education = eduList;
  }

  // 7. Certifications (preserves [Credential](URL) inline links!)
  if (buckets.certifications.length > 0) {
    doc.certifications = buckets.certifications.map((l) =>
      l.replace(BULLET_PREFIX_RE, "").trim()
    );
  }

  // Extract Languages from Additional Information if not explicitly present
  if (!doc.languages && buckets.additional.length > 0) {
    const langIdx = buckets.additional.findIndex((l) => /^languages?\s*:/i.test(l));
    if (langIdx >= 0) {
      doc.languages = stripMdLinks(
        buckets.additional[langIdx].replace(/^languages?\s*:\s*/i, "").trim()
      );
      buckets.additional.splice(langIdx, 1);
    }
  }

  // 8. Additional sections (Projects, Awards, Publications, Volunteer, Interests, Additional, References)
  const extraSections: Array<[SectionKey, string]> = [
    ["projects", "Projects"],
    ["awards", "Awards & Honors"],
    ["publications", "Publications"],
    ["volunteer", "Volunteer & Leadership"],
    ["interests", "Interests"],
    ["additional", "Additional Information"],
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
        items: buckets[key].map((l) => l.replace(BULLET_PREFIX_RE, "").trim()),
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
