export type ApplicationStatus =
  | "Saved"
  | "Applied"
  | "Replied"
  | "Interview Scheduled"
  | "Offer"
  | "Rejected"
  | "Ghosted";

export function normalizeApplicationStatus(
  raw?: string | null
): ApplicationStatus {
  const v = (raw || "").trim().toLowerCase();
  if (!v || v === "to apply" || v === "saved" || v === "queued") return "Saved";
  if (v === "applied" || v === "outreach sent") return "Applied";
  if (v === "replied" || v === "received reply") return "Replied";
  if (
    v === "interview scheduled" ||
    v === "screen" ||
    v === "portfolio review" ||
    v === "final" ||
    v.includes("interview")
  ) {
    return "Interview Scheduled";
  }
  if (v === "offer") return "Offer";
  if (v === "rejected" || v === "declined") return "Rejected";
  if (v === "ghosted" || v === "no response") return "Ghosted";
  return "Applied";
}

export type ApplicationTier = "Tier 1" | "Tier 2" | "Tier 3";

export type ApplicationSource =
  | "LinkedIn"
  | "Company Site"
  | "Referral"
  | "Wellfound"
  | "Indeed"
  | "Other"
  | (string & {});

export interface ResumeSkillGroup {
  id: string;
  label: string;
  items: string;
}

export interface ResumeExperienceItem {
  id: string;
  company: string;
  location: string;
  role: string;
  period: string;
  subtitle: string;
  bullets: string[];
}

export interface ResumeProjectItem {
  id: string;
  name: string;
  description: string;
  linkLabel: string;
  linkUrl: string;
}

export interface ResumeEducationItem {
  id: string;
  degree: string;
  school: string;
  period: string;
}

export type ResumeSectionId =
  | "summary"
  | "skills"
  | "languages"
  | "experience"
  | "projects"
  | "education"
  | "certifications";

export const DEFAULT_SECTION_ORDER: ResumeSectionId[] = [
  "summary",
  "skills",
  "languages",
  "experience",
  "projects",
  "education",
  "certifications",
];

export type ResumeTemplate =
  | "classic"
  | "openresume"
  | "modern"
  | "rendercv"
  | "sidebar"
  | "compact";
export type ResumeFont = "sans" | "serif";

export interface ResumeCustomSection {
  id: string;
  title: string;
  items: string[];
}

export interface ResumeLayoutConfig {
  fontSize?: number; // px/pt base: 10..13
  lineHeight?: number; // 1.3..1.6
  marginMm?: number; // 10..20
  boldLeadIn?: boolean;
}

export interface ResumeDocument {
  id: string;
  name: string; // e.g., "Master Resume", "Enterprise Variant"
  template?: ResumeTemplate;
  font?: ResumeFont;
  accentColor?: string;
  config?: ResumeLayoutConfig;
  sectionTitles?: Partial<Record<ResumeSectionId, string>>;
  customSections?: ResumeCustomSection[];
  sectionOrder?: string[];
  hiddenSections?: string[];
  fullName: string;
  headline: string;
  location: string;
  phone: string;
  email: string;
  portfolioUrl: string;
  linkedinUrl: string;
  githubUrl: string;
  summary: string;
  skills: ResumeSkillGroup[];
  languages: string;
  experience: ResumeExperienceItem[];
  projectsHeader: string;
  projects: ResumeProjectItem[];
  education: ResumeEducationItem[];
  certifications: string[];
  updatedAt: string;
}

export type WorkMode = "Remote" | "Hybrid" | "On-site";

export interface JobApplication {
  id: string;
  company: string;
  position: string;
  status: ApplicationStatus;
  tier: ApplicationTier;
  workMode?: WorkMode;
  location?: string;
  resumeId: string;
  resumeName: string;
  portfolioLink: string;
  source: ApplicationSource;
  applicationUrl: string;
  dateApplied: string; // YYYY-MM-DD
  followUpDate: string; // YYYY-MM-DD or ""
  contactPerson: string;
  contactEmail: string;
  jdNotes: string;
  outreachNote: string;
  fitScore?: number;
  salary?: string;
  ghostedAt?: string; // YYYY-MM-DD when moved to Ghosted
  statusHistory?: { status: ApplicationStatus; date: string }[];
}

export interface TargetCompany {
  id: string;
  name: string;
  careersUrl: string;
  preferredResumeId: string;
  preferredResumeName: string;
  focusNote: string;
  lastChecked: string; // YYYY-MM-DD or ""
}

export type MasterSkillLevel = "Core" | "Proficient" | "Learning";

export interface MasterSkillItem {
  id: string;
  name: string;
  category: string;
  level: MasterSkillLevel;
}

export interface MasterProfile {
  fullName: string;
  headline: string;
  location: string;
  email: string;
  phone: string;
  portfolioUrl: string;
  linkedinUrl: string;
  githubUrl: string;
  summary: string;
  skills: MasterSkillItem[];
  languages: string;
  experience: ResumeExperienceItem[];
  projects: ResumeProjectItem[];
  education: ResumeEducationItem[];
  certifications: string[];
  hobbies: string[];
  achievements: string[];
  updatedAt: string;
}

export const STATUS_ORDER: ApplicationStatus[] = [
  "Saved",
  "Applied",
  "Replied",
  "Interview Scheduled",
  "Offer",
  "Rejected",
  "Ghosted",
];

export const ACTIVE_STATUSES: ApplicationStatus[] = [
  "Saved",
  "Applied",
  "Replied",
  "Interview Scheduled",
];

export const INTERVIEW_STATUSES: ApplicationStatus[] = [
  "Replied",
  "Interview Scheduled",
  "Offer",
];
