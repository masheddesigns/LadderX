import type { ResumeDocument } from "../types";

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encodeSharedResume(
  resume: ResumeDocument
): Promise<string> {
  const json = JSON.stringify(resume);
  const rawBytes = new TextEncoder().encode(json);

  if (typeof CompressionStream !== "undefined") {
    try {
      const stream = new Blob([rawBytes])
        .stream()
        .pipeThrough(new CompressionStream("gzip"));
      const compressed = new Uint8Array(
        await new Response(stream).arrayBuffer()
      );
      return `gz.${toBase64Url(compressed)}`;
    } catch {
      // fallback to raw encoding
    }
  }

  return `raw.${toBase64Url(rawBytes)}`;
}

export async function decodeSharedResume(
  token: string
): Promise<ResumeDocument | null> {
  if (!token) return null;
  try {
    let jsonText = "";
    if (token.startsWith("gz.") && typeof DecompressionStream !== "undefined") {
      const bytes = fromBase64Url(token.slice(3));
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const stream = new Blob([copy.buffer])
        .stream()
        .pipeThrough(new DecompressionStream("gzip"));
      jsonText = await new Response(stream).text();
    } else if (token.startsWith("raw.")) {
      const bytes = fromBase64Url(token.slice(4));
      jsonText = new TextDecoder().decode(bytes);
    } else {
      const bytes = fromBase64Url(token);
      jsonText = new TextDecoder().decode(bytes);
    }

    const parsed = JSON.parse(jsonText) as Partial<ResumeDocument>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.fullName !== "string"
    ) {
      return null;
    }
    return parsed as ResumeDocument;
  } catch {
    return null;
  }
}

export function getShareTokenFromLocation(): string {
  if (typeof window === "undefined") return "";
  const searchParams = new URLSearchParams(window.location.search);
  const queryToken = searchParams.get("share");
  if (queryToken) return queryToken;

  const hash = window.location.hash || "";
  if (hash.startsWith("#share=")) {
    return decodeURIComponent(hash.slice("#share=".length));
  }
  return "";
}

export function buildHrIntroMessage(
  resume: ResumeDocument,
  shareUrl?: string
): string {
  const name = resume.fullName.trim() || "Candidate";
  const headline = resume.headline.trim();
  const lines: string[] = [];

  lines.push(
    headline
      ? `Hi,\n\nI'm ${name} (${headline}). Please find my resume and key highlights below:`
      : `Hi,\n\nI'm ${name}. Please find my resume and key highlights below:`
  );

  if (resume.summary.trim()) {
    const firstSentence = resume.summary.trim().split(/(?<=[.!?])\s+/)[0];
    if (firstSentence) {
      lines.push(`\n• Summary: ${firstSentence}`);
    }
  }

  const topBullets = resume.experience
    .flatMap((exp) => exp.bullets)
    .map((b) => b.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1").trim())
    .filter(Boolean)
    .slice(0, 3);

  for (const bullet of topBullets) {
    lines.push(`• ${bullet}`);
  }

  const links: string[] = [];
  if (shareUrl) links.push(`Live Resume: ${shareUrl}`);
  if (resume.portfolioUrl.trim())
    links.push(`Portfolio: ${resume.portfolioUrl.trim()}`);
  if (resume.linkedinUrl.trim())
    links.push(`LinkedIn: ${resume.linkedinUrl.trim()}`);
  if (resume.githubUrl.trim())
    links.push(`GitHub: ${resume.githubUrl.trim()}`);
  if (resume.email.trim()) links.push(`Email: ${resume.email.trim()}`);
  if (resume.phone.trim()) links.push(`Phone: ${resume.phone.trim()}`);

  if (links.length > 0) {
    lines.push(`\n${links.join("\n")}`);
  }

  lines.push(`\nBest regards,\n${name}`);
  return lines.join("\n");
}
