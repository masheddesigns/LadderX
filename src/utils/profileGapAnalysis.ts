import type {
  JobApplication,
  MasterProfile,
  MasterSkillItem,
  ResumeDocument,
  ResumeSkillGroup,
} from "../types";
import { evaluateAtsScore } from "./atsScorer";

export function createEmptyMasterProfile(): MasterProfile {
  return {
    fullName: "",
    headline: "",
    location: "",
    email: "",
    phone: "",
    portfolioUrl: "",
    linkedinUrl: "",
    githubUrl: "",
    summary: "",
    skills: [],
    languages: "",
    experience: [],
    projects: [],
    education: [],
    certifications: [],
    hobbies: [],
    achievements: [],
    updatedAt: "",
  };
}

function parseSkillItemsFromGroups(groups: ResumeSkillGroup[]): MasterSkillItem[] {
  const seen = new Set<string>();
  const out: MasterSkillItem[] = [];
  for (const g of groups) {
    const category = g.label?.trim() || "General";
    const parts = (g.items || "")
      .split(/[,•|/\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const name of parts) {
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: `ms-${Date.now()}-${out.length}`,
        name,
        category,
        level: "Core",
      });
    }
  }
  return out;
}

/**
 * Merges fields from a ResumeDocument into a MasterProfile without overwriting
 * existing user-entered items or creating duplicates.
 */
export function mergeResumeIntoMasterProfile(
  current: MasterProfile,
  resume: ResumeDocument
): MasterProfile {
  const existingSkillKeys = new Set(
    current.skills.map((s) => s.name.trim().toLowerCase())
  );
  const importedSkills = parseSkillItemsFromGroups(resume.skills || []).filter(
    (s) => !existingSkillKeys.has(s.name.trim().toLowerCase())
  );

  const existingExpKeys = new Set(
    current.experience.map(
      (e) => `${e.company.trim().toLowerCase()}::${e.role.trim().toLowerCase()}`
    )
  );
  const importedExp = (resume.experience || []).filter(
    (e) =>
      !existingExpKeys.has(
        `${e.company.trim().toLowerCase()}::${e.role.trim().toLowerCase()}`
      )
  );

  const existingProjKeys = new Set(
    current.projects.map((p) => p.name.trim().toLowerCase())
  );
  const customProjectItems = (resume.customSections ?? [])
    .filter((cs) => /project/i.test(cs.title || ""))
    .flatMap((cs, csIdx) =>
      (cs.items || [])
        .map((raw, itemIdx) => {
          const text = raw.trim();
          if (!text) return null;
          const colonIdx = text.indexOf(":");
          const dashIdx = text.indexOf(" - ");
          const splitIdx =
            colonIdx > 0 && colonIdx < 60
              ? colonIdx
              : dashIdx > 0 && dashIdx < 60
                ? dashIdx
                : -1;
          const name =
            splitIdx > 0 ? text.slice(0, splitIdx).trim() : text.slice(0, 60);
          const description =
            splitIdx > 0 ? text.slice(splitIdx + (colonIdx === splitIdx ? 1 : 3)).trim() : text;
          return {
            id: `mp-cs-proj-${csIdx}-${itemIdx}-${Date.now()}`,
            name,
            description,
            linkLabel: "Link",
            linkUrl: "",
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
    );

  const importedProjs = [...(resume.projects || []), ...customProjectItems].filter(
    (p) => p.name.trim() && !existingProjKeys.has(p.name.trim().toLowerCase())
  );

  const existingEduKeys = new Set(
    current.education.map(
      (e) => `${e.degree.trim().toLowerCase()}::${e.school.trim().toLowerCase()}`
    )
  );
  const importedEdu = (resume.education || []).filter(
    (e) =>
      !existingEduKeys.has(
        `${e.degree.trim().toLowerCase()}::${e.school.trim().toLowerCase()}`
      )
  );

  const existingCertKeys = new Set(
    current.certifications.map((c) => c.trim().toLowerCase())
  );
  const importedCerts = (resume.certifications || []).filter(
    (c) => c.trim() && !existingCertKeys.has(c.trim().toLowerCase())
  );

  return {
    ...current,
    fullName: current.fullName || resume.fullName || "",
    headline: current.headline || resume.headline || "",
    location: current.location || resume.location || "",
    email: current.email || resume.email || "",
    phone: current.phone || resume.phone || "",
    portfolioUrl: current.portfolioUrl || resume.portfolioUrl || "",
    linkedinUrl: current.linkedinUrl || resume.linkedinUrl || "",
    githubUrl: current.githubUrl || resume.githubUrl || "",
    summary: current.summary || resume.summary || "",
    languages: current.languages || resume.languages || "",
    skills: [...current.skills, ...importedSkills],
    experience: [...current.experience, ...importedExp],
    projects: [...current.projects, ...importedProjs],
    education: [...current.education, ...importedEdu],
    certifications: [...current.certifications, ...importedCerts],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Merges all resumes in the workspace into MasterProfile without duplicates.
 */
export function mergeAllResumesIntoMasterProfile(
  current: MasterProfile,
  resumes: ResumeDocument[]
): MasterProfile {
  return resumes.reduce(
    (acc, resume) => mergeResumeIntoMasterProfile(acc, resume),
    current
  );
}

/**
 * Converts MasterProfile into a synthetic ResumeDocument so we can reuse the
 * existing ATS / JD keyword scorer uniformly.
 */
export function masterProfileToResume(profile: MasterProfile): ResumeDocument {
  const byCat = new Map<string, string[]>();
  for (const s of profile.skills) {
    const cat = s.category.trim() || "General";
    const list = byCat.get(cat) ?? [];
    list.push(s.name);
    byCat.set(cat, list);
  }
  const skillGroups: ResumeSkillGroup[] = Array.from(byCat.entries()).map(
    ([label, items], i) => ({
      id: `mp-sg-${i}`,
      label,
      items: items.join(", "),
    })
  );

  if (profile.hobbies.length > 0) {
    skillGroups.push({
      id: "mp-sg-hobbies",
      label: "Interests & Hobbies",
      items: profile.hobbies.join(", "),
    });
  }

  return {
    id: "master-profile-synthetic",
    name: "Master Profile",
    fullName: profile.fullName,
    headline: profile.headline,
    location: profile.location,
    phone: profile.phone,
    email: profile.email,
    portfolioUrl: profile.portfolioUrl,
    linkedinUrl: profile.linkedinUrl,
    githubUrl: profile.githubUrl,
    summary: [profile.summary, ...profile.achievements].filter(Boolean).join(" "),
    skills: skillGroups,
    languages: profile.languages,
    experience: profile.experience,
    projectsHeader: "Projects",
    projects: profile.projects,
    education: profile.education,
    certifications: profile.certifications,
    updatedAt: profile.updatedAt || new Date().toISOString(),
  };
}

export interface AggregatedSkillGap {
  keyword: string;
  count: number;
  appCompanies: string[];
  alreadyInProfile: boolean;
  suggestion: string;
}

export interface ApplicationGapItem {
  appId: string;
  company: string;
  position: string;
  status: string;
  hasJd: boolean;
  matchScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  inProfileButNotResume: string[];
  suggestions: string[];
}

export interface ProfileImprovementTip {
  id: string;
  priority: "High" | "Medium" | "Low";
  title: string;
  detail: string;
  actionHint: string;
}

export interface ProfileGapReport {
  totalApps: number;
  appsWithJd: number;
  averageMatchScore: number;
  topMissingSkills: AggregatedSkillGap[];
  applicationGaps: ApplicationGapItem[];
  improvementTips: ProfileImprovementTip[];
}

function buildKeywordSuggestion(keyword: string, count: number): string {
  const kw = keyword.toLowerCase();
  if (
    kw.includes("research") ||
    kw.includes("usability") ||
    kw.includes("testing") ||
    kw.includes("interview")
  ) {
    return `Requested in ${count} job(s). Add a concrete UX research / usability testing outcome to one of your case studies or experience bullets.`;
  }
  if (
    kw.includes("design system") ||
    kw.includes("tokens") ||
    kw.includes("component") ||
    kw.includes("accessibility") ||
    kw.includes("wcag")
  ) {
    return `Requested in ${count} job(s). Highlight component library governance, design tokens, or accessibility standards in your projects/experience.`;
  }
  if (
    kw.includes("ai") ||
    kw.includes("llm") ||
    kw.includes("prompt") ||
    kw.includes("agent")
  ) {
    return `Requested in ${count} job(s). Emphasize AI workflow design, prompt UX, or shipping AI-powered features in EpisodeX or a dedicated project.`;
  }
  if (
    kw.includes("analytics") ||
    kw.includes("metric") ||
    kw.includes("a/b") ||
    kw.includes("conversion") ||
    kw.includes("funnel")
  ) {
    return `Requested in ${count} job(s). Quantify impact with conversion, retention, or task-completion metrics in your top 2 roles.`;
  }
  return `Requested in ${count} job(s). If you have experience with "${keyword}", add it to your Master Skills & relevant project bullets; otherwise build a small weekend proof-of-work.`;
}

export function analyzeProfileGaps(
  profile: MasterProfile,
  applications: JobApplication[],
  resumes: ResumeDocument[]
): ProfileGapReport {
  const syntheticResume = masterProfileToResume(profile);
  const profileSkillSet = new Set(
    profile.skills.map((s) => s.name.trim().toLowerCase())
  );
  const resumeById = new Map(resumes.map((r) => [r.id, r]));

  const missingFreq = new Map<
    string,
    { label: string; count: number; companies: Set<string> }
  >();
  const applicationGaps: ApplicationGapItem[] = [];
  let jdScoreSum = 0;
  let appsWithJd = 0;

  for (const app of applications) {
    const jd = (app.jdNotes || "").trim();
    const hasJd = jd.length >= 40;
    const textToAnalyze = hasJd ? jd : `${app.position} ${jd}`.trim();
    if (!textToAnalyze) continue;

    const evalProfile = evaluateAtsScore(syntheticResume, textToAnalyze);
    const matchScore = evalProfile.jdMatchScore ?? 0;

    if (hasJd) {
      appsWithJd += 1;
      jdScoreSum += matchScore;
    }

    const usedResume = app.resumeId ? resumeById.get(app.resumeId) : undefined;
    let inProfileButNotResume: string[] = [];
    if (usedResume && hasJd) {
      const evalUsed = evaluateAtsScore(usedResume, textToAnalyze);
      const profileMatchedSet = new Set(
        evalProfile.matchedKeywords.map((k) => k.toLowerCase())
      );
      inProfileButNotResume = evalUsed.missingKeywords.filter((k) =>
        profileMatchedSet.has(k.toLowerCase())
      );
    }

    for (const kw of evalProfile.missingKeywords) {
      const key = kw.toLowerCase();
      const entry = missingFreq.get(key) ?? {
        label: kw,
        count: 0,
        companies: new Set<string>(),
      };
      entry.count += 1;
      entry.companies.add(app.company || "Application");
      missingFreq.set(key, entry);
    }

    const suggestions: string[] = [];
    if (!hasJd) {
      suggestions.push(
        "Paste the full Job Description in this application's JD Notes for a deeper skill-gap check."
      );
    } else {
      if (inProfileButNotResume.length > 0) {
        suggestions.push(
          `Your Master Profile already covers ${inProfileButNotResume
            .slice(0, 4)
            .join(", ")}—consider adding them to the resume used (${usedResume?.name ?? "selected resume"}).`
        );
      }
      if (evalProfile.missingKeywords.length > 0) {
        suggestions.push(
          `Address missing JD keywords: ${evalProfile.missingKeywords
            .slice(0, 5)
            .join(", ")}.`
        );
      }
      if (matchScore >= 75 && evalProfile.missingKeywords.length === 0) {
        suggestions.push("Strong alignment between your Master Profile and this role.");
      }
    }

    applicationGaps.push({
      appId: app.id,
      company: app.company,
      position: app.position,
      status: app.status,
      hasJd,
      matchScore,
      matchedKeywords: evalProfile.matchedKeywords.slice(0, 12),
      missingKeywords: evalProfile.missingKeywords.slice(0, 12),
      inProfileButNotResume: inProfileButNotResume.slice(0, 8),
      suggestions,
    });
  }

  applicationGaps.sort((a, b) => {
    if (a.hasJd !== b.hasJd) return a.hasJd ? -1 : 1;
    return a.matchScore - b.matchScore;
  });

  const topMissingSkills: AggregatedSkillGap[] = Array.from(missingFreq.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 20)
    .map((entry) => ({
      keyword: entry.label,
      count: entry.count,
      appCompanies: Array.from(entry.companies).slice(0, 5),
      alreadyInProfile: profileSkillSet.has(entry.label.toLowerCase()),
      suggestion: buildKeywordSuggestion(entry.label, entry.count),
    }));

  const improvementTips: ProfileImprovementTip[] = [];

  if (profile.skills.length < 8) {
    improvementTips.push({
      id: "tip-skills",
      priority: "High",
      title: "Expand your Master Skills inventory",
      detail: `You currently have ${profile.skills.length} skill(s) in your Master Profile. Importing from your resume or adding tools, frameworks, and methodologies improves gap accuracy.`,
      actionHint: "Import from Resume or add skills by category.",
    });
  }

  const bulletsWithoutMetrics = profile.experience.filter((e) =>
    (e.bullets || []).every((b) => !/\d+%|\d+\+|\$\d+|\d+x/i.test(b))
  );
  if (profile.experience.length > 0 && bulletsWithoutMetrics.length > 0) {
    improvementTips.push({
      id: "tip-metrics",
      priority: "High",
      title: "Add measurable outcomes to experience bullets",
      detail: `${bulletsWithoutMetrics.length} role(s) have no quantified metrics (e.g., % conversion lift, time saved, users served). Hiring managers and ATS filters prioritize measurable impact.`,
      actionHint: "Edit Experience bullets to include numbers or percentages.",
    });
  }

  if (profile.projects.length < 3) {
    improvementTips.push({
      id: "tip-projects",
      priority: "Medium",
      title: "Document at least 3 flagship projects",
      detail:
        "Having 3+ detailed projects with live links lets you swap the most relevant case studies into tailored resumes.",
      actionHint: "Add projects with problem, solution, and outcome.",
    });
  }

  if (!profile.portfolioUrl || !profile.linkedinUrl) {
    improvementTips.push({
      id: "tip-links",
      priority: "Medium",
      title: "Complete your portfolio & social links",
      detail:
        "Missing portfolio or LinkedIn URLs makes it harder to keep job-board profiles (Naukri, Foundit, Wellfound) in sync.",
      actionHint: "Fill Portfolio, LinkedIn, and GitHub URLs.",
    });
  }

  if (applications.length > 0 && appsWithJd < Math.ceil(applications.length * 0.4)) {
    improvementTips.push({
      id: "tip-jds",
      priority: "Low",
      title: "Paste more Job Descriptions for sharper gap detection",
      detail: `Only ${appsWithJd} of ${applications.length} applications have full JD text. Adding JD notes when applying unlocks accurate missing-skill rankings.`,
      actionHint: "Paste JD text when adding or editing applications.",
    });
  }

  if (topMissingSkills.length > 0) {
    const top3 = topMissingSkills
      .slice(0, 3)
      .map((s) => `${s.keyword} (${s.count}x)`)
      .join(", ");
    improvementTips.unshift({
      id: "tip-top-missing",
      priority: "High",
      title: "Most-requested missing keywords across your applications",
      detail: `Your applied roles frequently ask for: ${top3}.`,
      actionHint:
        "Review the Missing Skills list below—add skills you already know or pick 1 to build a quick proof-of-work project.",
    });
  }

  return {
    totalApps: applications.length,
    appsWithJd,
    averageMatchScore: appsWithJd > 0 ? Math.round(jdScoreSum / appsWithJd) : 0,
    topMissingSkills,
    applicationGaps,
    improvementTips,
  };
}
