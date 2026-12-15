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
export type ResumeVersion = "Version A" | "Version B";
export type CaseStudyLink =
  | "Prompt ERP"
  | "RoseApp"
  | "GuideStar India"
  | "Portfolio Home";
export type ApplicationSource =
  | "LinkedIn"
  | "Naukri"
  | "Company Site"
  | "Referral"
  | "Wellfound";

export interface JobApplication {
  id: string;
  company: string;
  position: string;
  status: ApplicationStatus;
  tier: ApplicationTier;
  resumeVersion: ResumeVersion;
  caseStudy: CaseStudyLink;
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
  preferredTrack: ResumeVersion;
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

export const CASE_STUDY_URLS: Record<CaseStudyLink, string> = {
  "Prompt ERP": "https://sivek.vercel.app/projects/prompt-erp-modernization",
  RoseApp: "https://sivek.vercel.app/projects/roseapp",
  "GuideStar India": "https://sivek.vercel.app/projects/guidestar-india",
  "Portfolio Home": "https://sivek.vercel.app",
};
