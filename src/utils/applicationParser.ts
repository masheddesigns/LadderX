import { inferJobSource } from "../data/jobSources";
import type { ApplicationSource, ApplicationStatus } from "../types";

export interface ParsedApplicationFields {
  company?: string;
  position?: string;
  source?: ApplicationSource;
  status?: ApplicationStatus;
  applicationUrl?: string;
  contactEmail?: string;
  jdNotes?: string;
}

function titleCaseSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

export function parseApplicationUrl(rawUrl: string): ParsedApplicationFields {
  const trimmed = rawUrl.trim();
  if (!trimmed) return {};

  const source = inferJobSource("", trimmed);
  const result: ParsedApplicationFields = { source };

  try {
    const url = new URL(
      trimmed.startsWith("http") ? trimmed : `https://${trimmed}`
    );
    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split("/").filter(Boolean);

    if (
      (host.includes("greenhouse.io") ||
        host.includes("lever.co") ||
        host.includes("ashbyhq.com") ||
        host.includes("workable.com")) &&
      parts[0]
    ) {
      const slug = parts[0].toLowerCase();
      if (!["jobs", "boards", "apply", "v0"].includes(slug)) {
        result.company = titleCaseSlug(parts[0]);
      }
    } else if (
      (host.startsWith("careers.") || host.startsWith("jobs.")) &&
      host.split(".").length >= 3
    ) {
      result.company = titleCaseSlug(host.split(".")[1]);
    } else if (host.includes("linkedin.com") && parts.includes("view")) {
      const viewSlug = parts[parts.indexOf("view") + 1] ?? "";
      const atMatch = viewSlug.match(/^(.+?)-at-(.+?)(?:-\d+)?$/i);
      if (atMatch) {
        result.position = titleCaseSlug(atMatch[1]);
        result.company = titleCaseSlug(atMatch[2]);
      }
    }
  } catch {
    // ignore malformed URLs while typing
  }

  return result;
}

async function tryChromeBuiltInAi(
  rawText: string
): Promise<ParsedApplicationFields | null> {
  try {
    const lm = (
      globalThis as unknown as {
        LanguageModel?: {
          create: (opts?: unknown) => Promise<{
            prompt: (input: string) => Promise<string>;
            destroy?: () => void;
          }>;
        };
      }
    ).LanguageModel;
    if (!lm?.create) return null;

    const schema = {
      type: "object",
      properties: {
        company: { type: "string" },
        position: { type: "string" },
        contactEmail: { type: "string" },
        applicationUrl: { type: "string" },
      },
      additionalProperties: false,
    };

    const session = await lm.create({
      expectedOutputs: [{ format: "json", schema }],
    });
    try {
      const out = await session.prompt(
        `Extract company, position (job title), contactEmail, and applicationUrl from this job post or application email. Leave empty string if unknown:\n\n${rawText.slice(0, 3500)}`
      );
      const parsed = JSON.parse(out) as Partial<ParsedApplicationFields>;
      return {
        company: parsed.company?.trim() || undefined,
        position: parsed.position?.trim() || undefined,
        contactEmail: parsed.contactEmail?.trim() || undefined,
        applicationUrl: parsed.applicationUrl?.trim() || undefined,
      };
    } finally {
      session.destroy?.();
    }
  } catch {
    return null;
  }
}

export async function parseApplicationText(
  rawText: string
): Promise<ParsedApplicationFields> {
  const text = rawText.replace(/\r/g, "").trim();
  if (!text) return {};

  const urlMatch = text.match(/https?:\/\/[^\s)>\]"']+/i);
  const applicationUrl = urlMatch ? urlMatch[0].replace(/[.,;]+$/, "") : "";

  const emailMatch = text.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
  );
  const contactEmail = emailMatch ? emailMatch[0] : "";

  const source = inferJobSource(text, applicationUrl);

  const lower = text.toLowerCase();
  let status: ApplicationStatus | undefined;
  if (
    lower.includes("thank you for applying") ||
    lower.includes("thanks for applying") ||
    lower.includes("application received") ||
    lower.includes("we received your application") ||
    lower.includes("you applied on")
  ) {
    status = "Applied";
  } else if (
    lower.includes("schedule a call") ||
    lower.includes("interview invite") ||
    lower.includes("phone screen") ||
    lower.includes("next steps")
  ) {
    status = "Screen";
  } else if (lower.includes("job offer") || lower.includes("pleased to offer")) {
    status = "Offer";
  } else if (
    lower.includes("unfortunately") ||
    lower.includes("not moving forward") ||
    lower.includes("other candidates")
  ) {
    status = "Rejected";
  }

  let company = "";
  let position = "";

  const companyLine = text.match(
    /^(?:company|organization|employer)\s*[:\-]\s*(.+)$/im
  );
  if (companyLine) company = companyLine[1].trim();

  const roleLine = text.match(
    /^(?:role|position|job title|title)\s*[:\-]\s*(.+)$/im
  );
  if (roleLine) position = roleLine[1].trim();

  if (!company || !position) {
    const applyingTo = text.match(
      /(?:applying|applied)\s+(?:to|at|for)\s+(?:the\s+)?(.+?)\s+(?:at|@)\s+([A-Z][A-Za-z0-9&.,' -]{1,50})/i
    );
    if (applyingTo) {
      if (!position) position = applyingTo[1].trim();
      if (!company) company = applyingTo[2].replace(/[.,!]+$/, "").trim();
    }
  }

  if (!company) {
    const thankYouTo = text.match(
      /(?:thank you for applying to|application to|welcome to)\s+([A-Z][A-Za-z0-9&.,' -]{1,50})/i
    );
    if (thankYouTo) {
      company = thankYouTo[1].replace(/[.,!]+$/, "").trim();
    }
  }

  if (!company || !position) {
    const atMatch = text.match(
      /^([A-Z][^\n|]{2,65}?)\s+(?:at|@)\s+([A-Z][^\n|]{1,50})$/m
    );
    if (atMatch) {
      if (!position) position = atMatch[1].trim();
      if (!company) company = atMatch[2].trim();
    }
  }

  if (!company || !position) {
    const lines = text
      .split("\n")
      .map((l) => l.trim())
      .filter(
        (l) =>
          l.length >= 2 &&
          l.length <= 80 &&
          !/^https?:\/\//i.test(l) &&
          !/^(apply|save|share|easy apply|full-time|part-time|remote|hybrid|on-site|\d+ applicants)/i.test(
            l
          )
      );
    if (!position && lines[0]) position = lines[0];
    if (!company && lines[1] && lines[1] !== position) {
      company = lines[1].split(/[·|,]/)[0].trim();
    }
  }

  const aiResult = await tryChromeBuiltInAi(text);
  const urlHints = applicationUrl ? parseApplicationUrl(applicationUrl) : {};

  return {
    company: aiResult?.company || company || urlHints.company || undefined,
    position: aiResult?.position || position || urlHints.position || undefined,
    source,
    status,
    applicationUrl: aiResult?.applicationUrl || applicationUrl || undefined,
    contactEmail: aiResult?.contactEmail || contactEmail || undefined,
    jdNotes: text,
  };
}

export async function extractTextFromScreenshot(
  file: File | Blob,
  onProgress?: (pct: number) => void
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });
  try {
    const ret = await worker.recognize(file);
    return ret.data.text ?? "";
  } finally {
    await worker.terminate();
  }
}
