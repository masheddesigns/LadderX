export type ApplicationStatus =
  | "To Apply"
  | "Applied"
  | "Outreach Sent"
  | "Screen"
  | "Portfolio Review"
  | "Final"
  | "Offer"
  | "Rejected"
  | "Ghosted";

export type ApplicationTier = "Tier 1" | "Tier 2";

export type ApplicationSource =
  | "LinkedIn"
  | "Company Site"
  | "Referral"
  | "Wellfound"
  | "Indeed"
  | "Other";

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

export interface ResumeDocument {
  id: string;
  name: string; // e.g., "Master Resume", "Enterprise Variant"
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

export interface JobApplication {
  id: string;
  company: string;
  position: string;
  status: ApplicationStatus;
  tier: ApplicationTier;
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

export const STATUS_ORDER: ApplicationStatus[] = [
  "To Apply",
  "Applied",
  "Outreach Sent",
  "Screen",
  "Portfolio Review",
  "Final",
  "Offer",
  "Rejected",
  "Ghosted",
];

export const ACTIVE_STATUSES: ApplicationStatus[] = [
  "To Apply",
  "Applied",
  "Outreach Sent",
  "Screen",
  "Portfolio Review",
  "Final",
];

export const INTERVIEW_STATUSES: ApplicationStatus[] = [
  "Screen",
  "Portfolio Review",
  "Final",
  "Offer",
];
