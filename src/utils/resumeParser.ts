import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import mammoth from "mammoth";
import { createBlankResume } from "../data/seed";
import type {
  ResumeDocument,
  ResumeEducationItem,
  ResumeExperienceItem,
  ResumeSkillGroup,
} from "../types";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export interface ExtractedResumeData {
  text: string;
  urls: string[];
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

      for (const annot of annotations) {
        if (
          annot &&
          typeof annot === "object" &&
          "url" in annot &&
          typeof annot.url === "string" &&
          annot.url.trim()
        ) {
          urls.push(annot.url.trim());
        }
      }

      const lines: string[] = [];
      let currentLine = "";
      let lastY: number | null = null;

      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = Array.isArray(item.transform) ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = item.str;
        } else {
          currentLine += (currentLine && item.str ? " " : "") + item.str;
        }
        lastY = y;
        if (item.hasEOL) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = "";
          lastY = null;
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      pages.push(lines.join("\n"));
    }

    return { text: pages.join("\n"), urls: [...new Set(urls)] };
  }

  if (lower.endsWith(".docx")) {
    const buffer = await file.arrayBuffer();
    const [rawRes, htmlRes] = await Promise.all([
      mammoth.extractRawText({ arrayBuffer: buffer }),
      mammoth.convertToHtml({ arrayBuffer: buffer }),
    ]);
    const hrefMatches = Array.from(
      (htmlRes.value || "").matchAll(/href="([^"]+)"/gi)
    ).map((m) => m[1]);
    return {
      text: rawRes.value || "",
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
  | "certifications";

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
  const headerText = buckets.header.join(" ");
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

  const linkedinUrl = allUrls.find((u) =>
    u.toLowerCase().includes("linkedin.com/in/")
  );
  if (linkedinUrl) doc.linkedinUrl = linkedinUrl;

  const githubUrl = allUrls.find((u) =>
    u.toLowerCase().includes("github.com/")
  );
  if (githubUrl) doc.githubUrl = githubUrl;

  const portfolioUrl = allUrls.find((u) => {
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
  if (portfolioUrl) doc.portfolioUrl = portfolioUrl;

  if (buckets.header[0]) {
    doc.fullName = buckets.header[0];
  }
  if (buckets.header[1] && !buckets.header[1].includes("@")) {
    doc.headline = buckets.header[1];
  }
  const locationLine = buckets.header.find(
    (l, idx) => idx > 0 && l.includes(",") && !l.includes("@") && l.length < 50
  );
  if (locationLine) {
    doc.location = locationLine.split("·")[0].trim();
  } else if (headerText.includes("·") && buckets.header[2]) {
    doc.location = buckets.header[2].split("·")[0].trim();
  }

  // 2. Summary
  if (buckets.summary.length > 0) {
    doc.summary = buckets.summary.join(" ");
  }

  // 3. Skills
  if (buckets.skills.length > 0) {
    const parsedSkills: ResumeSkillGroup[] = [];
    for (const line of buckets.skills) {
      const colonIdx = line.indexOf(":");
      if (colonIdx > 0 && colonIdx < 35) {
        parsedSkills.push({
          id: `sk-${Date.now()}-${parsedSkills.length}`,
          label: line.slice(0, colonIdx).trim(),
          items: line.slice(colonIdx + 1).trim(),
        });
      } else if (parsedSkills.length > 0) {
        const last = parsedSkills[parsedSkills.length - 1];
        last.items = `${last.items}${last.items ? " " : ""}${line}`;
      } else {
        parsedSkills.push({
          id: `sk-${Date.now()}-0`,
          label: "Skills",
          items: line,
        });
      }
    }
    if (parsedSkills.length > 0) doc.skills = parsedSkills;
  }

  // 4. Languages
  if (buckets.languages.length > 0) {
    doc.languages = buckets.languages.join(" · ");
  }

  // 5. Work Experience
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
            period: line,
            subtitle: "",
            bullets: [],
          };
        } else {
          currentExp.period = line;
        }
        continue;
      }

      const looksLikeNewHeader =
        !currentExp ||
        DATE_RANGE_RE.test(nextLine) ||
        DATE_RANGE_RE.test(nextNextLine);

      if (currentExp && currentExp.bullets.length > 0 && !looksLikeNewHeader) {
        // Continuation of the previous wrapped bullet line
        currentExp.bullets[currentExp.bullets.length - 1] += ` ${line}`;
        continue;
      }

      if (!currentExp || currentExp.bullets.length > 0) {
        pushCurrent();
        const parts = line.split("·").map((p) => p.trim());
        currentExp = {
          id: `exp-${Date.now()}-${expList.length}`,
          company: parts[0] ?? line,
          location: parts[1] ?? "",
          role: "",
          period: "",
          subtitle: "",
          bullets: [],
        };
      } else if (!currentExp.role) {
        currentExp.role = line;
      } else if (!currentExp.subtitle) {
        currentExp.subtitle = line;
      } else {
        currentExp.subtitle += ` ${line}`;
      }
    }
    pushCurrent();
    if (expList.length > 0) doc.experience = expList;
  }

  // 6. Education
  if (buckets.education.length > 0) {
    const eduList: ResumeEducationItem[] = buckets.education.map((line, i) => {
      const cleaned = line.replace(/^[•\-–*▪]\s*/, "").trim();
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

  // 7. Certifications
  if (buckets.certifications.length > 0) {
    doc.certifications = buckets.certifications.map((l) =>
      l.replace(/^[•\-–*▪]\s*/, "").trim()
    );
  }

  return doc;
}
