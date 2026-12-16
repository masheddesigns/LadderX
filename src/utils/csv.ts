import type {
  ApplicationSource,
  ApplicationStatus,
  ApplicationTier,
  JobApplication,
  ResumeDocument,
} from "../types";

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeDate(raw: string): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function normalizeStatus(raw: string): ApplicationStatus {
  const v = raw.toLowerCase();
  if (v.includes("to apply")) return "To Apply";
  if (v.includes("outreach")) return "Outreach Sent";
  if (v.includes("screen")) return "Screen";
  if (v.includes("portfolio")) return "Portfolio Review";
  if (v.includes("final")) return "Final";
  if (v.includes("offer")) return "Offer";
  if (v.includes("reject")) return "Rejected";
  if (v.includes("ghost")) return "Ghosted";
  return "Applied";
}

function inferSource(rawSource: string, rawUrl: string): ApplicationSource {
  const combined = `${rawSource} ${rawUrl}`.toLowerCase();
  if (combined.includes("refer")) return "Referral";
  if (combined.includes("wellfound") || combined.includes("angel"))
    return "Wellfound";
  if (combined.includes("indeed")) return "Indeed";
  if (combined.includes("linkedin")) return "LinkedIn";
  if (rawUrl.startsWith("http")) return "Company Site";
  return "Other";
}

export function importApplicationsCsv(
  csvText: string,
  resumes: ResumeDocument[]
): JobApplication[] {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (names: string[]) =>
    headers.findIndex((h) => names.some((n) => h.includes(n)));

  const companyIdx = idx(["company"]);
  const positionIdx = idx(["position", "role", "title"]);
  const statusIdx = idx(["status"]);
  const dateIdx = idx(["date applied", "date"]);
  const urlIdx = idx(["application url", "url", "link"]);
  const sourceIdx = idx(["source", "channel"]);
  const contactIdx = idx(["contact person"]);
  const emailIdx = idx(["contact email", "email"]);
  const tierIdx = idx(["tier", "priority"]);
  const resumeIdx = idx(["resume"]);
  const followIdx = idx(["follow"]);
  const portfolioIdx = idx(["portfolio", "case study"]);

  const items: JobApplication[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rawCompany = companyIdx >= 0 ? cols[companyIdx] ?? "" : "";
    const rawPosition = positionIdx >= 0 ? cols[positionIdx] ?? "" : "";

    if (!rawCompany || /^\d+$/.test(rawCompany)) continue;

    const rawUrl = urlIdx >= 0 ? cols[urlIdx] ?? "" : "";
    const rawSource = sourceIdx >= 0 ? cols[sourceIdx] ?? "" : "";
    const isUrlInUrlCol = rawUrl.startsWith("http") || rawUrl.includes(".com");

    const tier: ApplicationTier =
      tierIdx >= 0 && cols[tierIdx]?.toLowerCase().includes("1")
        ? "Tier 1"
        : "Tier 2";

    const rawResumeName = resumeIdx >= 0 ? cols[resumeIdx] ?? "" : "";
    const matchedResume = resumes.find(
      (r) => r.name.toLowerCase() === rawResumeName.toLowerCase()
    );

    items.push({
      id: `csv-${Date.now()}-${i}`,
      company: rawCompany.startsWith("http") ? "Imported Role" : rawCompany,
      position: rawPosition || "Role",
      status: normalizeStatus(statusIdx >= 0 ? cols[statusIdx] ?? "" : ""),
      tier,
      resumeId: matchedResume?.id ?? resumes[0]?.id ?? "",
      resumeName: matchedResume?.name ?? (rawResumeName || "Default Resume"),
      portfolioLink:
        (portfolioIdx >= 0 ? cols[portfolioIdx] ?? "" : "") ||
        matchedResume?.portfolioUrl ||
        "",
      source: inferSource(rawSource, rawUrl),
      applicationUrl: isUrlInUrlCol
        ? rawUrl.startsWith("http")
          ? rawUrl
          : `https://${rawUrl}`
        : rawCompany.startsWith("http")
          ? rawCompany
          : "",
      dateApplied: normalizeDate(dateIdx >= 0 ? cols[dateIdx] ?? "" : ""),
      followUpDate: followIdx >= 0 ? cols[followIdx] ?? "" : "",
      contactPerson: contactIdx >= 0 ? cols[contactIdx] ?? "" : "",
      contactEmail: emailIdx >= 0 ? cols[emailIdx] ?? "" : "",
      jdNotes: "",
      outreachNote: "",
    });
  }

  return items;
}

function csvEscape(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function exportApplicationsCsv(apps: JobApplication[]): string {
  const headers = [
    "Company",
    "Position",
    "Status",
    "Tier",
    "Resume",
    "Portfolio Link",
    "Source",
    "Application URL",
    "Date Applied",
    "Follow-Up",
    "Contact Person",
    "Contact Email",
    "JD Notes",
    "Outreach Note",
  ];
  const rows = apps.map((a) =>
    [
      a.company,
      a.position,
      a.status,
      a.tier,
      a.resumeName,
      a.portfolioLink,
      a.source,
      a.applicationUrl,
      a.dateApplied,
      a.followUpDate,
      a.contactPerson,
      a.contactEmail,
      a.jdNotes,
      a.outreachNote,
    ]
      .map(csvEscape)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}
