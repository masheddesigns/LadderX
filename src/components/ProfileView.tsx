import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  FolderGit2,
  GraduationCap,
  Heart,
  Lightbulb,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Upload,
  User,
  Wrench,
} from "lucide-react";
import type {
  JobApplication,
  MasterProfile,
  MasterSkillLevel,
  ResumeDocument,
} from "../types";
import {
  analyzeProfileGaps,
  mergeAllResumesIntoMasterProfile,
  mergeResumeIntoMasterProfile,
} from "../utils/profileGapAnalysis";

interface ProfileViewProps {
  profile: MasterProfile;
  resumes: ResumeDocument[];
  applications: JobApplication[];
  onChangeProfile: (next: MasterProfile) => void;
  onPushToResume: (resumeId: string, profile: MasterProfile) => void;
}

type ProfileSubTab = "data" | "gaps";
type GapFilter = "all" | "active" | "rejected";

const LEVEL_STYLES: Record<MasterSkillLevel, string> = {
  Core: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  Proficient: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300",
  Learning: "border-amber-500/40 bg-amber-500/10 text-amber-300",
};

const NEXT_LEVEL: Record<MasterSkillLevel, MasterSkillLevel> = {
  Core: "Proficient",
  Proficient: "Learning",
  Learning: "Core",
};

export function ProfileView({
  profile,
  resumes,
  applications,
  onChangeProfile,
  onPushToResume,
}: ProfileViewProps) {
  const [subTab, setSubTab] = useState<ProfileSubTab>("data");
  const [gapFilter, setGapFilter] = useState<GapFilter>("all");
  const [selectedResumeId, setSelectedResumeId] = useState(
    () => resumes[0]?.id ?? ""
  );
  const [selectedAppId, setSelectedAppId] = useState("");
  const [notice, setNotice] = useState("");

  // Quick-add inputs
  const [skillName, setSkillName] = useState("");
  const [skillCategory, setSkillCategory] = useState("Design & Product");
  const [skillLevel, setSkillLevel] = useState<MasterSkillLevel>("Core");
  const [hobbyDraft, setHobbyDraft] = useState("");
  const [certDraft, setCertDraft] = useState("");
  const [achievementDraft, setAchievementDraft] = useState("");

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const updateField = <K extends keyof MasterProfile>(
    key: K,
    value: MasterProfile[K]
  ) => {
    onChangeProfile({
      ...profile,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleImportFromResume = () => {
    const target =
      resumes.find((r) => r.id === selectedResumeId) ?? resumes[0];
    if (!target) return;
    const merged = mergeResumeIntoMasterProfile(profile, target);
    onChangeProfile(merged);
    showNotice(`Imported details from "${target.name}" without duplicates.`);
  };

  const handleImportAllResumes = () => {
    if (resumes.length === 0) return;
    const merged = mergeAllResumesIntoMasterProfile(profile, resumes);
    onChangeProfile(merged);
    showNotice(
      `Imported skills, projects, and experience from all ${resumes.length} resumes.`
    );
  };

  const handlePush = () => {
    const target =
      resumes.find((r) => r.id === selectedResumeId) ?? resumes[0];
    if (!target) return;
    onPushToResume(target.id, profile);
    showNotice(`Synced new profile items into "${target.name}".`);
  };

  const addSkill = (
    nameOverride?: string,
    levelOverride?: MasterSkillLevel,
    categoryOverride?: string
  ) => {
    const name = (nameOverride ?? skillName).trim();
    if (!name) return;
    const exists = profile.skills.some(
      (s) => s.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (exists) {
      showNotice(`"${name}" is already in your skills.`);
      return;
    }
    const nextSkill = {
      id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      category: (categoryOverride ?? skillCategory).trim() || "General",
      level: levelOverride ?? skillLevel,
    };
    updateField("skills", [...profile.skills, nextSkill]);
    if (!nameOverride) setSkillName("");
  };

  const addTagItem = (
    key: "hobbies" | "certifications" | "achievements",
    draft: string,
    clear: () => void
  ) => {
    const val = draft.trim();
    if (!val) return;
    const list = profile[key];
    if (list.some((x) => x.toLowerCase() === val.toLowerCase())) {
      clear();
      return;
    }
    updateField(key, [...list, val]);
    clear();
  };

  const filteredApps = useMemo(() => {
    if (gapFilter === "active") {
      return applications.filter(
        (a) => a.status !== "Rejected" && a.status !== "Ghosted"
      );
    }
    if (gapFilter === "rejected") {
      return applications.filter(
        (a) => a.status === "Rejected" || a.status === "Ghosted"
      );
    }
    return applications;
  }, [applications, gapFilter]);

  const gapReport = useMemo(
    () => analyzeProfileGaps(profile, filteredApps, resumes),
    [profile, filteredApps, resumes]
  );

  const inspectedApp = useMemo(() => {
    if (gapReport.applicationGaps.length === 0) return null;
    return (
      gapReport.applicationGaps.find((g) => g.appId === selectedAppId) ??
      gapReport.applicationGaps[0]
    );
  }, [gapReport.applicationGaps, selectedAppId]);

  const completeness = useMemo(() => {
    let score = 0;
    if (profile.fullName.trim()) score += 10;
    if (profile.headline.trim()) score += 10;
    if (profile.summary.trim()) score += 15;
    if (profile.skills.length >= 5) score += 20;
    else if (profile.skills.length > 0) score += 10;
    if (profile.experience.length > 0) score += 20;
    if (profile.projects.length > 0) score += 15;
    if (profile.hobbies.length > 0 || profile.certifications.length > 0)
      score += 5;
    if (profile.portfolioUrl.trim() || profile.linkedinUrl.trim()) score += 5;
    return Math.min(100, score);
  }, [profile]);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <User className="h-5 w-5 text-indigo-400" />
            <h2 className="text-lg font-semibold text-zinc-100">
              Master Profile &amp; Skill Gaps
            </h2>
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300 tabular-nums">
              {completeness}% complete
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Store all your skills, projects, experience, and hobbies in one
            place—and see what&apos;s missing across your job applications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {resumes.length > 0 && (
            <>
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                aria-label="Select resume for import or push"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleImportFromResume}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                title="Merge skills, experience, and projects from the selected resume"
              >
                <Upload className="h-3.5 w-3.5 text-indigo-400" />
                Import Selected
              </button>
              {resumes.length > 1 && (
                <button
                  type="button"
                  onClick={handleImportAllResumes}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
                  title="Merge projects, skills, and experience from all your resumes"
                >
                  <Upload className="h-3.5 w-3.5 text-emerald-400" />
                  Import All ({resumes.length})
                </button>
              )}
              <button
                type="button"
                onClick={handlePush}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-600/20 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-600/30"
                title="Add new skills, projects, and experience from your Master Profile into the selected resume"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                Push to Resume
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
        <button
          type="button"
          onClick={() => setSubTab("data")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
            subTab === "data"
              ? "bg-indigo-600 text-white"
              : "bg-zinc-900 text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Wrench className="h-3.5 w-3.5" />
          My Profile Data
        </button>
        <button
          type="button"
          onClick={() => setSubTab("gaps")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
            subTab === "gaps"
              ? "bg-indigo-600 text-white"
              : "bg-zinc-900 text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Target className="h-3.5 w-3.5" />
          Gaps &amp; How to Improve
          {gapReport.topMissingSkills.length > 0 && (
            <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300 tabular-nums">
              {gapReport.topMissingSkills.length}
            </span>
          )}
        </button>
      </div>

      {subTab === "data" ? (
        <div className="space-y-6">
          {/* 1. Basics & Links */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <User className="h-4 w-4 text-indigo-400" />
              Identity, Summary &amp; Links
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input
                type="text"
                value={profile.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                placeholder="Full name"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={profile.headline}
                onChange={(e) => updateField("headline", e.target.value)}
                placeholder="Role / Headline (e.g. Senior Product Designer)"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none sm:col-span-2"
              />
              <input
                type="text"
                value={profile.location}
                onChange={(e) => updateField("location", e.target.value)}
                placeholder="Location (e.g. Bengaluru, India)"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="email"
                value={profile.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="Email"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={profile.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="Phone"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="url"
                value={profile.portfolioUrl}
                onChange={(e) => updateField("portfolioUrl", e.target.value)}
                placeholder="Portfolio URL"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="url"
                value={profile.linkedinUrl}
                onChange={(e) => updateField("linkedinUrl", e.target.value)}
                placeholder="LinkedIn URL"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="url"
                value={profile.githubUrl}
                onChange={(e) => updateField("githubUrl", e.target.value)}
                placeholder="GitHub / Dribbble / Behance URL"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <textarea
              rows={3}
              value={profile.summary}
              onChange={(e) => updateField("summary", e.target.value)}
              placeholder="Master bio / career summary (can be longer than your 1-page resume summary)..."
              className="mt-3 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </section>

          {/* 2. Skills Inventory */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                Skills Inventory ({profile.skills.length})
              </h3>
              <span className="text-[11px] text-zinc-500">
                Click a skill badge to cycle Core → Proficient → Learning
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                placeholder="Add skill (e.g. Design Systems, Figma, React)..."
                className="min-w-[200px] flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="text"
                value={skillCategory}
                onChange={(e) => setSkillCategory(e.target.value)}
                placeholder="Category"
                className="w-40 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <select
                value={skillLevel}
                onChange={(e) =>
                  setSkillLevel(e.target.value as MasterSkillLevel)
                }
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
              >
                <option value="Core">Core</option>
                <option value="Proficient">Proficient</option>
                <option value="Learning">Learning</option>
              </select>
              <button
                type="button"
                onClick={() => addSkill()}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {profile.skills.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {profile.skills.map((s) => (
                  <div
                    key={s.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${LEVEL_STYLES[s.level]}`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          "skills",
                          profile.skills.map((item) =>
                            item.id === s.id
                              ? { ...item, level: NEXT_LEVEL[item.level] }
                              : item
                          )
                        )
                      }
                      className="font-medium"
                      title={`${s.category} · ${s.level} (click to change level)`}
                    >
                      {s.name}
                    </button>
                    <span className="text-[10px] opacity-75">
                      {s.level}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          "skills",
                          profile.skills.filter((item) => item.id !== s.id)
                        )
                      }
                      className="ml-0.5 opacity-60 hover:opacity-100"
                      aria-label={`Remove ${s.name}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-zinc-500">
                No skills added yet. Add skills above or click{" "}
                <strong>Import from Resume</strong>.
              </p>
            )}
          </section>

          {/* 3. Projects */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <FolderGit2 className="h-4 w-4 text-sky-400" />
                Projects ({profile.projects.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  updateField("projects", [
                    ...profile.projects,
                    {
                      id: `mp-proj-${Date.now()}`,
                      name: "",
                      description: "",
                      linkLabel: "Live / Case Study",
                      linkUrl: "",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Project
              </button>
            </div>
            <div className="space-y-3">
              {profile.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={proj.name}
                      onChange={(e) =>
                        updateField(
                          "projects",
                          profile.projects.map((p) =>
                            p.id === proj.id ? { ...p, name: e.target.value } : p
                          )
                        )
                      }
                      placeholder="Project name"
                      className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-100 focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                      type="url"
                      value={proj.linkUrl}
                      onChange={(e) =>
                        updateField(
                          "projects",
                          profile.projects.map((p) =>
                            p.id === proj.id
                              ? { ...p, linkUrl: e.target.value }
                              : p
                          )
                        )
                      }
                      placeholder="Project URL"
                      className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          "projects",
                          profile.projects.filter((p) => p.id !== proj.id)
                        )
                      }
                      className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                      aria-label="Delete project"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={proj.description}
                    onChange={(e) =>
                      updateField(
                        "projects",
                        profile.projects.map((p) =>
                          p.id === proj.id
                            ? { ...p, description: e.target.value }
                            : p
                        )
                      )
                    }
                    placeholder="What you built, tools used, and measurable outcome..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              ))}
              {profile.projects.length === 0 && (
                <p className="text-xs text-zinc-500">
                  No projects yet. Add side projects, freelance work, or case
                  studies.
                </p>
              )}
            </div>
          </section>

          {/* 4. Experience */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Briefcase className="h-4 w-4 text-amber-400" />
                Experience ({profile.experience.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  updateField("experience", [
                    ...profile.experience,
                    {
                      id: `mp-exp-${Date.now()}`,
                      company: "",
                      location: "",
                      role: "",
                      period: "",
                      subtitle: "",
                      bullets: [],
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Role
              </button>
            </div>
            <div className="space-y-3">
              {profile.experience.map((exp) => (
                <div
                  key={exp.id}
                  className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5"
                >
                  <div className="grid gap-2 sm:grid-cols-4">
                    <input
                      type="text"
                      value={exp.role}
                      onChange={(e) =>
                        updateField(
                          "experience",
                          profile.experience.map((item) =>
                            item.id === exp.id
                              ? { ...item, role: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="Role / Title"
                      className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-100 focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) =>
                        updateField(
                          "experience",
                          profile.experience.map((item) =>
                            item.id === exp.id
                              ? { ...item, company: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="Company"
                      className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={exp.period}
                      onChange={(e) =>
                        updateField(
                          "experience",
                          profile.experience.map((item) =>
                            item.id === exp.id
                              ? { ...item, period: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="Period (e.g. Jul 2022 – Jul 2026)"
                      className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={exp.location}
                        onChange={(e) =>
                          updateField(
                            "experience",
                            profile.experience.map((item) =>
                              item.id === exp.id
                                ? { ...item, location: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="Location"
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            "experience",
                            profile.experience.filter((i) => i.id !== exp.id)
                          )
                        }
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                        aria-label="Delete role"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={(exp.bullets || []).join("\n")}
                    onChange={(e) =>
                      updateField(
                        "experience",
                        profile.experience.map((item) =>
                          item.id === exp.id
                            ? {
                                ...item,
                                bullets: e.target.value.split("\n"),
                              }
                            : item
                        )
                      )
                    }
                    placeholder="Key achievements & responsibilities (one bullet per line)..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* 5. Hobbies, Certifications, Achievements & Education */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Heart className="h-4 w-4 text-rose-400" />
                Hobbies &amp; Interests ({profile.hobbies.length})
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={hobbyDraft}
                  onChange={(e) => setHobbyDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTagItem("hobbies", hobbyDraft, () =>
                        setHobbyDraft("")
                      );
                    }
                  }}
                  placeholder="e.g. Indie App Building, Typography, Football..."
                  className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    addTagItem("hobbies", hobbyDraft, () => setHobbyDraft(""))
                  }
                  className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {profile.hobbies.map((h) => (
                  <span
                    key={h}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-200"
                  >
                    {h}
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          "hobbies",
                          profile.hobbies.filter((x) => x !== h)
                        )
                      }
                      className="opacity-70 hover:opacity-100"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>

              <div className="border-t border-zinc-800 pt-4">
                <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold text-zinc-200">
                  <Award className="h-3.5 w-3.5 text-amber-400" />
                  Certifications &amp; Awards ({profile.certifications.length})
                </h4>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={certDraft}
                    onChange={(e) => setCertDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTagItem("certifications", certDraft, () =>
                          setCertDraft("")
                        );
                      }
                    }}
                    placeholder="e.g. Google UX Design Certificate"
                    className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      addTagItem("certifications", certDraft, () =>
                        setCertDraft("")
                      )
                    }
                    className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
                  >
                    Add
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {profile.certifications.map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300"
                    >
                      {c}
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            "certifications",
                            profile.certifications.filter((x) => x !== c)
                          )
                        }
                        className="opacity-70 hover:opacity-100"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <GraduationCap className="h-4 w-4 text-indigo-400" />
                  Education &amp; Key Achievements
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    updateField("education", [
                      ...profile.education,
                      {
                        id: `mp-edu-${Date.now()}`,
                        degree: "",
                        school: "",
                        period: "",
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
                >
                  <Plus className="h-3 w-3" />
                  Add Education
                </button>
              </div>
              <div className="space-y-2">
                {profile.education.map((edu) => (
                  <div
                    key={edu.id}
                    className="grid gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-2.5 sm:grid-cols-3"
                  >
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) =>
                        updateField(
                          "education",
                          profile.education.map((x) =>
                            x.id === edu.id
                              ? { ...x, degree: e.target.value }
                              : x
                          )
                        )
                      }
                      placeholder="Degree"
                      className="rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-100 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={edu.school}
                      onChange={(e) =>
                        updateField(
                          "education",
                          profile.education.map((x) =>
                            x.id === edu.id
                              ? { ...x, school: e.target.value }
                              : x
                          )
                        )
                      }
                      placeholder="School / University"
                      className="rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={edu.period}
                        onChange={(e) =>
                          updateField(
                            "education",
                            profile.education.map((x) =>
                              x.id === edu.id
                                ? { ...x, period: e.target.value }
                                : x
                            )
                          )
                        }
                        placeholder="Years"
                        className="w-full rounded border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            "education",
                            profile.education.filter((x) => x.id !== edu.id)
                          )
                        }
                        className="p-1 text-zinc-500 hover:text-rose-400"
                        aria-label="Delete education"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-zinc-800 pt-4">
                <h4 className="mb-2 text-xs font-semibold text-zinc-200">
                  Notable Achievements ({profile.achievements.length})
                </h4>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={achievementDraft}
                    onChange={(e) => setAchievementDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTagItem("achievements", achievementDraft, () =>
                          setAchievementDraft("")
                        );
                      }
                    }}
                    placeholder="e.g. Shipped 40+ enterprise workflows..."
                    className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      addTagItem("achievements", achievementDraft, () =>
                        setAchievementDraft("")
                      )
                    }
                    className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
                  >
                    Add
                  </button>
                </div>
                <ul className="mt-2 space-y-1">
                  {profile.achievements.map((a) => (
                    <li
                      key={a}
                      className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-300"
                    >
                      <span>{a}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            "achievements",
                            profile.achievements.filter((x) => x !== a)
                          )
                        }
                        className="text-zinc-500 hover:text-rose-400"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Filter + KPIs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-1 text-xs">
              {(
                [
                  ["all", "All Apps"],
                  ["active", "Active Pipeline"],
                  ["rejected", "Rejected / Ghosted"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setGapFilter(val)}
                  className={`rounded-lg px-3 py-1.5 font-medium transition ${
                    gapFilter === val
                      ? "bg-indigo-600 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-xs text-zinc-400">
              Analyzing{" "}
              <strong className="text-zinc-200">{gapReport.appsWithJd}</strong>{" "}
              apps with full JDs out of{" "}
              <strong className="text-zinc-200">{gapReport.totalApps}</strong>
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="text-[11px] text-zinc-400">
                Avg Profile-to-JD Match
              </div>
              <div className="mt-1 text-2xl font-bold text-zinc-100 tabular-nums">
                {gapReport.appsWithJd > 0
                  ? `${gapReport.averageMatchScore}%`
                  : "—"}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">
                Based on applications with JD notes
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="text-[11px] text-zinc-400">
                Recurring Missing Keywords
              </div>
              <div className="mt-1 text-2xl font-bold text-amber-300 tabular-nums">
                {gapReport.topMissingSkills.length}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">
                Skills/terms requested across your JDs
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="text-[11px] text-zinc-400">
                Actionable Improvements
              </div>
              <div className="mt-1 text-2xl font-bold text-indigo-300 tabular-nums">
                {gapReport.improvementTips.length}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">
                Steps to raise interview conversion
              </div>
            </div>
          </div>

          {/* Action Plan */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Lightbulb className="h-4 w-4 text-amber-400" />
              How to Improve Your Profile &amp; Application Fit
            </h3>
            <div className="space-y-2.5">
              {gapReport.improvementTips.map((tip) => (
                <div
                  key={tip.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-100">
                      {tip.title}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        tip.priority === "High"
                          ? "bg-rose-500/15 text-rose-300"
                          : tip.priority === "Medium"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-zinc-800 text-zinc-300"
                      }`}
                    >
                      {tip.priority}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{tip.detail}</p>
                  <p className="mt-1.5 text-[11px] text-indigo-300">
                    Next step: {tip.actionHint}
                  </p>
                </div>
              ))}
              {gapReport.improvementTips.length === 0 && (
                <p className="text-xs text-zinc-400">
                  Your Master Profile looks well-rounded! Paste JDs into your
                  applications to uncover role-specific gaps.
                </p>
              )}
            </div>
          </section>

          {/* Aggregate Missing Skills */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              What&apos;s Lacking Across Your Applications
            </h3>
            {gapReport.topMissingSkills.length === 0 ? (
              <p className="text-xs text-zinc-400">
                No missing JD keywords detected yet. Make sure your applications
                have Job Description text in <strong>JD Notes</strong>.
              </p>
            ) : (
              <div className="space-y-2.5">
                {gapReport.topMissingSkills.map((item) => (
                  <div
                    key={item.keyword}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-100">
                          {item.keyword}
                        </span>
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300 tabular-nums">
                          Missing in {item.count} app{item.count > 1 ? "s" : ""}
                        </span>
                        <span className="truncate text-[11px] text-zinc-500">
                          ({item.appCompanies.join(", ")})
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400">{item.suggestion}</p>
                    </div>
                    {!item.alreadyInProfile && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            addSkill(item.keyword, "Core", "Role Keywords")
                          }
                          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                        >
                          + I Know This
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            addSkill(item.keyword, "Learning", "Skill Gaps")
                          }
                          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20"
                        >
                          + Learning
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Per-Application Breakdown */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5">
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                Per-Application Gap Inspector
              </h3>
              {gapReport.applicationGaps.length > 0 && (
                <select
                  value={inspectedApp?.appId ?? ""}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  className="max-w-xs rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                >
                  {gapReport.applicationGaps.map((g) => (
                    <option key={g.appId} value={g.appId}>
                      {g.company} — {g.position} (
                      {g.hasJd ? `${g.matchScore}%` : "No JD"})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {inspectedApp ? (
              <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-zinc-100">
                      {inspectedApp.company} — {inspectedApp.position}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Status: {inspectedApp.status}
                    </div>
                  </div>
                  <span className="rounded-full border border-indigo-500/30 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-200 tabular-nums">
                    {inspectedApp.hasJd
                      ? `${inspectedApp.matchScore}% Profile Match`
                      : "No full JD saved"}
                  </span>
                </div>

                {inspectedApp.inProfileButNotResume.length > 0 && (
                  <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-200">
                    <strong>Already in your Master Profile, missing from the resume you used:</strong>{" "}
                    {inspectedApp.inProfileButNotResume.join(", ")}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 text-[11px] font-medium text-emerald-300">
                      Matched ({inspectedApp.matchedKeywords.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {inspectedApp.matchedKeywords.map((k) => (
                        <span
                          key={k}
                          className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300"
                        >
                          {k}
                        </span>
                      ))}
                      {inspectedApp.matchedKeywords.length === 0 && (
                        <span className="text-xs text-zinc-500">—</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 text-[11px] font-medium text-amber-300">
                      Missing ({inspectedApp.missingKeywords.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {inspectedApp.missingKeywords.map((k) => (
                        <span
                          key={k}
                          className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300"
                        >
                          {k}
                        </span>
                      ))}
                      {inspectedApp.missingKeywords.length === 0 && (
                        <span className="text-xs text-zinc-500">—</span>
                      )}
                    </div>
                  </div>
                </div>

                {inspectedApp.suggestions.length > 0 && (
                  <ul className="space-y-1 border-t border-zinc-800 pt-2.5 text-xs text-zinc-300">
                    {inspectedApp.suggestions.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                No applications in this filter yet.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
