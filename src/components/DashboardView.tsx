import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Award,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Compass,
  FileText,
  Flame,
  LayoutGrid,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  ACTIVE_STATUSES,
  INTERVIEW_STATUSES,
  STATUS_ORDER,
  type ApplicationSource,
  type ApplicationStatus,
  type JobApplication,
  type ResumeDocument,
} from "../types";
import {
  buildCareerLadderInsight,
  buildUserProfileSummary,
} from "../utils/careerLadder";
import {
  ResumeBadge,
  SourceBadge,
  STATUS_THEME,
  StatusBadge,
  TierBadge,
} from "./StatusBadge";

type DashboardSectionId =
  | "digest"
  | "today"
  | "kpis"
  | "queues"
  | "analytics"
  | "career"
  | "profile";

const DEFAULT_DASHBOARD_ORDER: DashboardSectionId[] = [
  "digest",
  "today",
  "kpis",
  "queues",
  "analytics",
  "career",
  "profile",
];

const DASHBOARD_SECTION_LABELS: Record<DashboardSectionId, string> = {
  digest: "Job Search Digest & Streak",
  today: "Today's Applications",
  kpis: "KPI Summary",
  queues: "Action Queue & Tier 1 Pipeline",
  analytics: "Resume, Channel & Stage Analytics",
  career: "Career Ladder & Income Growth",
  profile: "Candidate Profile & Audit",
};

const DASHBOARD_ORDER_KEY = "ladderx_dashboard_order";

interface DashboardViewProps {
  applications: JobApplication[];
  resumes: ResumeDocument[];
  onSelect: (app: JobApplication) => void;
  onQuickAction: (app: JobApplication) => void;
  onNewApplication: () => void;
  onOpenResumes: () => void;
  onAddSkillToResume?: (resumeId: string, skill: string) => void;
  onNavigate?: (tab: "resumes" | "table") => void;
  onFilterByStatus?: (status: ApplicationStatus) => void;
  onLoadDemo: () => void;
}

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(dateStr: string): number {
  if (!dateStr) return 0;
  const diff = Date.now() - new Date(dateStr).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function DashboardView({
  applications,
  resumes,
  onSelect,
  onQuickAction,
  onNewApplication,
  onOpenResumes,
  onAddSkillToResume,
  onNavigate,
  onFilterByStatus,
  onLoadDemo,
}: DashboardViewProps) {
  const [targetRole, setTargetRole] = useState<string>(() => {
    try {
      return localStorage.getItem("ladderx_target_role") || "";
    } catch {
      return "";
    }
  });
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState(targetRole);
  const [addedSkillMsg, setAddedSkillMsg] = useState("");
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    try {
      return localStorage.getItem("ladderx_search_start") || "";
    } catch {
      return "";
    }
  });
  const [editingStart, setEditingStart] = useState(false);
  const [dailyGoal, setDailyGoal] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem("ladderx_daily_goal"));
      return Number.isFinite(saved) && saved > 0 ? saved : 3;
    } catch {
      return 3;
    }
  });
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(dailyGoal));
  const [rearranging, setRearranging] = useState(false);
  const [sectionOrder, setSectionOrder] = useState<DashboardSectionId[]>(() => {
    try {
      const raw = localStorage.getItem(DASHBOARD_ORDER_KEY);
      if (!raw) return DEFAULT_DASHBOARD_ORDER;
      const parsed = JSON.parse(raw) as DashboardSectionId[];
      const valid = parsed.filter((id) =>
        DEFAULT_DASHBOARD_ORDER.includes(id)
      );
      const missing = DEFAULT_DASHBOARD_ORDER.filter(
        (id) => !valid.includes(id)
      );
      return [...valid, ...missing];
    } catch {
      return DEFAULT_DASHBOARD_ORDER;
    }
  });

  const saveSectionOrder = (next: DashboardSectionId[]) => {
    setSectionOrder(next);
    try {
      localStorage.setItem(DASHBOARD_ORDER_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const moveSection = (id: DashboardSectionId, dir: -1 | 1) => {
    const idx = sectionOrder.indexOf(id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= sectionOrder.length) return;
    const copy = [...sectionOrder];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    saveSectionOrder(copy);
  };

  const career = buildCareerLadderInsight(resumes, applications, targetRole);
  const profile = buildUserProfileSummary(resumes, applications, targetRole);
  const [selectedStage, setSelectedStage] = useState<number | null>(null);
  const activeStage = career.stages[selectedStage ?? career.stageIndex] ?? career.stages[0];

  const saveTargetRole = (next: string) => {
    const cleaned = next.trim();
    setTargetRole(cleaned);
    setTargetDraft(cleaned);
    setEditingTarget(false);
    try {
      if (cleaned) localStorage.setItem("ladderx_target_role", cleaned);
      else localStorage.removeItem("ladderx_target_role");
    } catch {
      // ignore storage errors
    }
  };
  if (applications.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-10">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-zinc-100">
            Welcome to LadderX
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-xs text-zinc-400 sm:text-sm">
            Choose what you want to do first—build an ATS-ready resume, log an
            application, or organize your job search.
          </p>
        </div>

        <div className="mx-auto mt-6 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onOpenResumes}
            className="flex items-start gap-3 rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-4 text-left transition hover:border-indigo-400/60 hover:bg-indigo-500/15"
          >
            <FileText className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                Build or Import Resume
              </div>
              <p className="mt-0.5 text-xs text-zinc-400">
                Only need a resume? Import PDF/DOCX, check ATS score &amp; export A4 PDF.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onNewApplication}
            className="flex items-start gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-left transition hover:border-emerald-400/60 hover:bg-emerald-500/15"
          >
            <Plus className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                Add First Application
              </div>
              <p className="mt-0.5 text-xs text-zinc-400">
                Paste a job post, scan a screenshot, or drop a link to auto-fill.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.("table")}
            className="flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 text-left transition hover:border-zinc-700"
          >
            <Target className="mt-0.5 h-5 w-5 shrink-0 text-violet-400" />
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                Open Applications Tracker
              </div>
              <p className="mt-0.5 text-xs text-zinc-400">
                Filter, sort, and update statuses from Saved to Offer.
              </p>
            </div>
          </button>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
          >
            <Sparkles className="h-4 w-4 text-amber-400" />
            Load Demo Data
          </button>
        </div>
      </div>
    );
  }

  const [queuePage, setQueuePage] = useState(1);
  const [tier1Page, setTier1Page] = useState(1);
  const QUEUE_PAGE_SIZE = 5;

  const today = getTodayIso();

  const totalApplied = applications.filter(
    (a) => a.status !== "Saved"
  ).length;
  const activePipeline = applications.filter((a) =>
    ACTIVE_STATUSES.includes(a.status)
  );
  const interviews = applications.filter((a) =>
    INTERVIEW_STATUSES.includes(a.status)
  );
  const interviewRate =
    totalApplied > 0 ? Math.round((interviews.length / totalApplied) * 100) : 0;

  const followUpsDue = applications.filter(
    (a) =>
      (a.status === "Applied" ||
        a.status === "Replied" ||
        a.status === "Saved") &&
      a.followUpDate &&
      a.followUpDate <= today
  );

  const tier1Active = applications.filter(
    (a) => a.tier === "Tier 1" && ACTIVE_STATUSES.includes(a.status)
  );

  const resumeGroupNames = Array.from(
    new Set([
      ...resumes.map((r) => r.name),
      ...applications.map((a) => a.resumeName || "Default Resume"),
    ])
  ).filter(Boolean);

  const resumeStats = resumeGroupNames.map((name) => {
    const list = applications.filter(
      (a) => (a.resumeName || "Default Resume") === name
    );
    const sent = list.filter((a) => a.status !== "Saved").length;
    const hits = list.filter((a) =>
      INTERVIEW_STATUSES.includes(a.status)
    ).length;
    const rejected = list.filter((a) => a.status === "Rejected").length;
    return {
      name,
      total: list.length,
      hits,
      rejected,
      rate: sent > 0 ? Math.round((hits / sent) * 100) : 0,
      rejRate: sent > 0 ? Math.round((rejected / sent) * 100) : 0,
    };
  });

  const sourceMap = new Map<
    string,
    { total: number; hits: number; rejected: number }
  >();
  for (const app of applications) {
    const src = (app.source || "").trim() || "Other";
    const entry = sourceMap.get(src) ?? { total: 0, hits: 0, rejected: 0 };
    entry.total += 1;
    if (INTERVIEW_STATUSES.includes(app.status)) entry.hits += 1;
    if (app.status === "Rejected") entry.rejected += 1;
    sourceMap.set(src, entry);
  }
  const sourceStats = Array.from(sourceMap.entries())
    .map(([source, { total, hits, rejected }]) => ({
      source,
      total,
      hits,
      rejected,
    }))
    .sort((a, b) => b.total - a.total);

  const maxStageCount = Math.max(
    1,
    ...STATUS_ORDER.map(
      (st) => applications.filter((a) => a.status === st).length
    )
  );

  const submittedApps = applications.filter((a) => a.status !== "Saved");
  const validDates = applications
    .map((a) => a.dateApplied)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const earliestDate = customStartDate || validDates[0] || today;
  const daysSearching = Math.max(1, daysBetween(earliestDate) + 1);
  const todayAppsList = submittedApps.filter((a) => a.dateApplied === today);
  const appliedToday = todayAppsList.length;
  const appliedThisWeek = submittedApps.filter(
    (a) => daysBetween(a.dateApplied) <= 6
  ).length;
  const dailyPace = (totalApplied / daysSearching).toFixed(1);

  const submittedDateSet = new Set(
    submittedApps
      .map((a) => a.dateApplied)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
  );
  let streak = 0;
  const startOffset = submittedDateSet.has(today) ? 0 : 1;
  for (let offset = startOffset; offset < 365; offset += 1) {
    const iso = new Date(Date.now() - offset * 86400000)
      .toISOString()
      .slice(0, 10);
    if (submittedDateSet.has(iso)) streak += 1;
    else break;
  }

  const goalPct = Math.min(100, Math.round((appliedToday / dailyGoal) * 100));
  const moraleNote =
    interviews.length >= 2
      ? `${interviews.length} interviews active — prioritize prep & follow-ups today`
      : followUpsDue.length > 0
        ? `${followUpsDue.length} follow-up${followUpsDue.length > 1 ? "s" : ""} due — send quick check-ins first`
        : appliedToday >= dailyGoal
          ? "Daily goal hit! Great consistency today"
          : `${Math.max(0, dailyGoal - appliedToday)} more today to hit your ${dailyGoal}/day target`;

  const digestSection = (
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-zinc-100">
                Job Search Digest · Day {daysSearching}
              </span>
              {streak > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/15 px-2 py-0.5 text-[10px] font-medium text-orange-300">
                  <Flame className="h-3 w-3" />
                  {streak}d streak
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                  appliedToday >= dailyGoal
                    ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                    : "border-zinc-700 bg-zinc-800 text-zinc-300"
                }`}
              >
                {appliedToday}/{dailyGoal} today
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-zinc-400">
              {editingStart ? (
                <input
                  type="date"
                  value={earliestDate}
                  max={today}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomStartDate(val);
                    setEditingStart(false);
                    try {
                      if (val) localStorage.setItem("ladderx_search_start", val);
                      else localStorage.removeItem("ladderx_search_start");
                    } catch {
                      // ignore
                    }
                  }}
                  onBlur={() => setEditingStart(false)}
                  className="rounded border border-indigo-500/50 bg-zinc-950 px-1.5 py-0.5 text-[11px] text-zinc-100"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingStart(true)}
                  className="inline-flex items-center gap-1 underline decoration-zinc-700 underline-offset-2 hover:text-zinc-200"
                  title="Click to set your actual job search start date"
                >
                  Since {earliestDate}
                  <Pencil className="h-2.5 w-2.5" />
                </button>
              )}
              <span>· {appliedThisWeek} in 7d</span>
              <span>· {dailyPace}/day avg</span>
            </div>
            <p className="mt-1 text-[11px] text-indigo-300">{moraleNote}</p>
          </div>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 font-medium tabular-nums text-zinc-300">
              Today: <strong className="text-white">{appliedToday}</strong>
            </span>
            <span className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 font-medium tabular-nums text-zinc-300">
              7d: <strong className="text-white">{appliedThisWeek}</strong>
            </span>
            {editingGoal ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = Math.max(1, Math.min(25, Number(goalDraft) || 3));
                  setDailyGoal(n);
                  setGoalDraft(String(n));
                  setEditingGoal(false);
                  try {
                    localStorage.setItem("ladderx_daily_goal", String(n));
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1"
              >
                <input
                  autoFocus
                  type="number"
                  min={1}
                  max={25}
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  className="w-12 rounded border border-indigo-500/50 bg-zinc-950 px-1.5 py-0.5 text-[11px] text-zinc-100"
                />
                <button
                  type="submit"
                  className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-medium text-white"
                >
                  Set
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGoalDraft(String(dailyGoal));
                  setEditingGoal(true);
                }}
                className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 font-medium tabular-nums text-zinc-300 hover:border-zinc-700"
                title="Edit daily application target"
              >
                Goal: <strong className="text-indigo-300">{dailyGoal}/day</strong>
              </button>
            )}
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800 sm:w-44">
            <div
              style={{ width: `${goalPct}%` }}
              className={`h-full rounded-full transition-all ${
                appliedToday >= dailyGoal ? "bg-emerald-400" : "bg-indigo-400"
              }`}
            />
          </div>
        </div>
      </motion.section>
  );

  const todaySection = (
      <section
        id="dashboard-today-apps"
        className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-orange-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Today&apos;s Applications
            </h2>
            <span className="rounded-full border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
              {todayAppsList.length} logged today
            </span>
          </div>
          <button
            type="button"
            onClick={onNewApplication}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
          >
            <Plus className="h-3 w-3" />
            Log App
          </button>
        </div>

        {todayAppsList.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950/50 p-4 text-center text-xs text-zinc-400">
            No applications logged yet for {today}. Hit{" "}
            <button
              type="button"
              onClick={onNewApplication}
              className="font-medium text-indigo-400 hover:underline"
            >
              + New Application
            </button>{" "}
            or press <kbd className="rounded border border-zinc-700 px-1 py-0.5 text-[10px]">⌘V</kbd> anywhere to paste a job!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {todayAppsList.map((app) => (
              <div
                key={app.id}
                onClick={() => onSelect(app)}
                className="flex cursor-pointer items-center justify-between gap-2.5 rounded-lg border border-zinc-800/90 bg-zinc-950/70 p-3 transition hover:border-zinc-700"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-zinc-100">
                      {app.company}
                    </span>
                    <StatusBadge status={app.status} />
                    <TierBadge tier={app.tier} />
                  </div>
                  <p className="mt-1 truncate text-[11px] text-zinc-400">
                    {app.position}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500">
                    <ResumeBadge name={app.resumeName} />
                    <span>· {app.source}</span>
                    {app.salary && <span>· {app.salary}</span>}
                  </div>
                </div>
                {app.applicationUrl && (
                  <a
                    href={app.applicationUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-700"
                    title="Open job link"
                  >
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
  );

  const kpisSection = (
      <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0 }}
          whileHover={{ y: -2 }}
          className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 transition-colors hover:border-zinc-700"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Active Pipeline</span>
            <Briefcase className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-100">
            {activePipeline.length}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            {totalApplied} submitted ·{" "}
            {applications.filter((a) => a.status === "Saved").length} saved
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.05 }}
          whileHover={{ y: -2 }}
          className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 transition-colors hover:border-zinc-700"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Tier 1 Focus</span>
            <Target className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-100">
            {tier1Active.length}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            High-fit roles with tailored outreach
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.1 }}
          whileHover={{ y: -2 }}
          className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 transition-colors hover:border-zinc-700"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Follow-Ups Due</span>
            <Clock className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-100">
            {followUpsDue.length}
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Scheduled on or before {today}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.15 }}
          whileHover={{ y: -2 }}
          className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 transition-colors hover:border-zinc-700"
        >
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Interview Rate</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-100">
            {interviewRate}%
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            {interviews.length} screens / reviews / finals
          </p>
        </motion.div>
      </div>

      {/* Compact Pipeline Summary Bar */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-400">
            Pipeline Breakdown
          </span>
          <span className="text-[11px] text-zinc-500 tabular-nums">
            {applications.length} total applications · click any status to view
          </span>
        </div>

        {applications.length > 0 && (
          <div className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-800/80">
            {STATUS_ORDER.map((st) => {
              const count = applications.filter((a) => a.status === st).length;
              if (count === 0) return null;
              const widthPct = (count / applications.length) * 100;
              return (
                <div
                  key={st}
                  style={{ width: `${widthPct}%` }}
                  className={STATUS_THEME[st].dot}
                  title={`${st}: ${count}`}
                />
              );
            })}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {STATUS_ORDER.map((st) => {
            const count = applications.filter((a) => a.status === st).length;
            const theme = STATUS_THEME[st];
            return (
              <button
                key={st}
                type="button"
                onClick={() => onFilterByStatus?.(st)}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-1.5 text-xs transition hover:border-zinc-700 hover:bg-zinc-900"
              >
                <span className={`h-2 w-2 rounded-full ${theme.dot}`} />
                <span className="text-zinc-300">{st}</span>
                <span className="font-semibold tabular-nums text-zinc-100">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      </div>
  );

  const queueTotalPages = Math.max(1, Math.ceil(followUpsDue.length / QUEUE_PAGE_SIZE));
  const safeQueuePage = Math.min(queuePage, queueTotalPages);
  const pagedFollowUps = followUpsDue.slice(
    (safeQueuePage - 1) * QUEUE_PAGE_SIZE,
    safeQueuePage * QUEUE_PAGE_SIZE
  );

  const tier1TotalPages = Math.max(1, Math.ceil(tier1Active.length / QUEUE_PAGE_SIZE));
  const safeTier1Page = Math.min(tier1Page, tier1TotalPages);
  const pagedTier1 = tier1Active.slice(
    (safeTier1Page - 1) * QUEUE_PAGE_SIZE,
    safeTier1Page * QUEUE_PAGE_SIZE
  );

  const renderPager = (
    page: number,
    totalPages: number,
    onChange: (p: number) => void
  ) =>
    totalPages > 1 ? (
      <div className="mt-3 flex items-center justify-between border-t border-zinc-800/80 pt-3 text-xs text-zinc-400">
        <span className="tabular-nums">
          Page <strong className="text-zinc-200">{page}</strong> of{" "}
          <strong className="text-zinc-200">{totalPages}</strong>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onChange(Math.max(1, page - 1))}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-700 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onChange(Math.min(totalPages, page + 1))}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300 hover:border-zinc-700 disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    ) : null;

  const queuesSection = (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Action Queue & Follow-Ups Due
              </h2>
            </div>
            <span className="text-xs text-zinc-500">
              {followUpsDue.length}{" "}
              {followUpsDue.length === 1 ? "item" : "items"}
            </span>
          </div>

          {followUpsDue.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800 py-8 text-center">
              <CheckCircle2 className="h-6 w-6 text-emerald-500/70" />
              <p className="mt-2 text-sm text-zinc-300">All caught up!</p>
              <p className="text-xs text-zinc-500">
                No follow-ups due today.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pagedFollowUps.map((app) => (
                <div
                  key={app.id}
                  onClick={() => onSelect(app)}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-zinc-800/90 bg-zinc-950/60 p-3 transition hover:border-zinc-700"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {app.company}
                      </span>
                      <StatusBadge status={app.status} />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {app.position} · Due {app.followUpDate}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickAction(app);
                    }}
                    className="shrink-0 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                  >
                    {app.status === "Saved"
                      ? "Mark Applied"
                      : app.status === "Applied"
                        ? "Mark Replied"
                        : "Snooze +5d"}
                  </button>
                </div>
              ))}
            </div>
          )}
          </div>
          {renderPager(safeQueuePage, queueTotalPages, setQueuePage)}
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Tier 1 Active Pipeline
              </h2>
            </div>
            <span className="text-xs text-zinc-500">
              {tier1Active.length} priority roles
            </span>
          </div>

          <div className="space-y-2.5">
            {pagedTier1.map((app) => (
              <div
                key={app.id}
                onClick={() => onSelect(app)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-zinc-800/90 bg-zinc-950/60 p-3 transition hover:border-zinc-700"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-zinc-100">
                      {app.company}
                    </span>
                    <StatusBadge status={app.status} />
                    <ResumeBadge name={app.resumeName} />
                  </div>
                  <p className="mt-1 truncate text-xs text-zinc-400">
                    {app.position} ·{" "}
                    <span className="text-zinc-500">
                      {daysBetween(app.dateApplied)}d ago
                    </span>
                  </p>
                </div>
                {app.portfolioLink && (
                  <a
                    href={app.portfolioLink}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:border-zinc-700 hover:text-white"
                  >
                    Link
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
          </div>
          {renderPager(safeTier1Page, tier1TotalPages, setTier1Page)}
        </section>
      </div>
  );

  const analyticsSection = (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h2 className="text-sm font-semibold text-zinc-100">
            Resume Performance
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Compare interview &amp; rejection rates across your resume variants
          </p>

          <div className="mt-4 space-y-4">
            {resumeStats.map((item) => (
              <div key={item.name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-zinc-200">
                    {item.name}
                  </span>
                  <span className="shrink-0 text-zinc-400">
                    {item.total} total · {item.hits} hits ({item.rate}%)
                    {item.rejected > 0 && (
                      <span className="text-rose-400">
                        {" "}
                        · {item.rejected} rej ({item.rejRate}%)
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${item.rate}%` }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full bg-indigo-500"
                  />
                  {item.rejRate > 0 && (
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.min(100 - item.rate, item.rejRate)}%`,
                      }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full bg-rose-500/75"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h2 className="text-sm font-semibold text-zinc-100">
            By Channel / Source
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Where your applications, callbacks &amp; rejections come from
          </p>

          <div className="mt-4 space-y-3">
            {sourceStats.map((s) => (
              <div
                key={s.source}
                className="flex items-center justify-between rounded-lg bg-zinc-950/60 px-3 py-2 text-xs"
              >
                <SourceBadge source={s.source} />
                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">{s.total} apps</span>
                  {s.rejected > 0 && (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300">
                      {s.rejected} rej
                    </span>
                  )}
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">
                    {s.hits} hits
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h2 className="text-sm font-semibold text-zinc-100">
            Pipeline Stages
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Current distribution across stages
          </p>

          <div className="mt-4 space-y-2">
            {STATUS_ORDER.map((stage) => {
              const count = applications.filter(
                (a) => a.status === stage
              ).length;
              if (count === 0) return null;
              return (
                <div key={stage} className="flex items-center gap-3 text-xs">
                  <span className="w-28 shrink-0 truncate text-zinc-400">
                    {stage}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(count / maxStageCount) * 100}%` }}
                        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                        className={`h-full rounded-full ${STATUS_THEME[stage].dot}`}
                      />
                  </div>
                  <span className="w-5 text-right font-medium text-zinc-200">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
  );

  const careerSection = (
      <section className="rounded-xl border border-indigo-500/25 bg-gradient-to-br from-zinc-900/90 via-zinc-900/70 to-indigo-950/30 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-zinc-100">
                  Career Ladder &amp; Income Growth
                </h2>
                <span className="rounded-full border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                  {career.stageLabel}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-zinc-400">
                Next milestone: {career.nextMilestone}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {editingTarget ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveTargetRole(targetDraft);
                }}
                className="inline-flex items-center gap-1"
              >
                <input
                  autoFocus
                  value={targetDraft}
                  onChange={(e) => setTargetDraft(e.target.value)}
                  placeholder="e.g. Senior Product Designer"
                  className="w-44 rounded-lg border border-indigo-500/60 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTargetDraft(targetRole);
                  setEditingTarget(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-1.5 font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
                title="Set your target next role"
              >
                <Pencil className="h-3 w-3 text-indigo-400" />
                {targetRole ? `Goal: ${targetRole}` : "Set Target Role"}
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-1.5 font-medium text-zinc-200">
              <Award className="h-3.5 w-3.5 text-amber-400" />
              Readiness: {career.readinessScore}/100
            </span>
            {career.bestAtsScore !== null && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-medium text-emerald-300">
                Best ATS: {career.bestAtsScore}/100
              </span>
            )}
          </div>
        </div>

        {/* Readiness Breakdown Mini-Bars */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/50 p-3 sm:grid-cols-4">
          {career.breakdown.map((b) => {
            const pct = Math.round((b.score / b.max) * 100);
            return (
              <div key={b.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">{b.label}</span>
                  <span className="font-medium tabular-nums text-zinc-200">
                    {b.score}/{b.max}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full rounded-full bg-indigo-400 transition-all"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive 4-Stage Ladder Progress */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {career.stages.map((st) => {
            const reached = st.index <= career.stageIndex;
            const current = st.index === career.stageIndex;
            const selected = activeStage.index === st.index;
            return (
              <button
                key={st.shortLabel}
                type="button"
                onClick={() => setSelectedStage(st.index)}
                className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                  selected
                    ? "border-indigo-400 bg-indigo-500/20 font-semibold text-indigo-100 ring-1 ring-indigo-400/40"
                    : current
                      ? "border-indigo-500/60 bg-indigo-500/15 font-semibold text-indigo-200"
                      : reached
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:border-emerald-500/50"
                        : "border-zinc-800 bg-zinc-950/50 text-zinc-400 hover:border-zinc-700"
                }`}
              >
                {st.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Selected Stage Unlock Checklist */}
        <div className="mt-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-200">
              {activeStage.fullLabel} Checklist
            </span>
            <span className="text-[11px] text-indigo-300">
              {activeStage.incomeTip}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
            {activeStage.checklist.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-1.5 text-[11px]"
              >
                {item.done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                )}
                <span
                  className={item.done ? "text-zinc-200" : "text-zinc-400"}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Strengths & 1-Click Skill Gaps from JDs */}
        {(career.matchedStrengths.length > 0 ||
          career.topSkillGaps.length > 0 ||
          career.topRoles.length > 0) && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {career.matchedStrengths.length > 0 && (
              <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                  Matched Market Strengths
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {career.matchedStrengths.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {career.topSkillGaps.length > 0 && (
              <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
                    JD Skill Gaps (Tap to Add to Resume)
                  </span>
                  {addedSkillMsg && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300">
                      <Check className="h-3 w-3" />
                      {addedSkillMsg}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {career.topSkillGaps.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => {
                        if (career.primaryResumeId && onAddSkillToResume) {
                          onAddSkillToResume(career.primaryResumeId, kw);
                          setAddedSkillMsg(
                            `Added "${kw}" to ${career.primaryResumeName || "Resume"}`
                          );
                          window.setTimeout(() => setAddedSkillMsg(""), 2200);
                        } else {
                          onOpenResumes();
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300 transition hover:border-amber-400/60 hover:bg-amber-500/20"
                      title={`Add "${kw}" to ${career.primaryResumeName || "your resume"}`}
                    >
                      + {kw}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Prioritized Career Actions */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {career.actions.map((act) => (
            <div
              key={act.id}
              className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5"
            >
              <div>
                <span className="inline-block rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                  {act.impact}
                </span>
                <h3 className="mt-2 text-xs font-semibold text-zinc-100">
                  {act.title}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                  {act.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onNavigate
                    ? onNavigate(act.targetTab)
                    : act.targetTab === "resumes" && onOpenResumes()
                }
                className="mt-3 inline-flex w-fit items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
              >
                {act.ctaLabel}
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      </section>
  );

  const profileSection = (
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-100">
                {profile.name} · Career Profile
              </h2>
              {profile.location && (
                <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-[11px] text-zinc-400">
                  {profile.location}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">{profile.headline}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-300">
            <span className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1">
              Resume: <strong className="text-zinc-100">{profile.primaryResumeName}</strong>
            </span>
            <span className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-2.5 py-1">
              Best Channel: <strong className="text-indigo-300">{profile.bestChannel}</strong>
            </span>
          </div>
        </div>

        {(profile.targetRoles.length > 0 || profile.topSkills.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {profile.targetRoles.map((r) => (
              <span
                key={r}
                className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300"
              >
                Target: {r}
              </span>
            ))}
            {profile.topSkills.map((sk) => (
              <span
                key={sk}
                className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-300"
              >
                {sk}
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {profile.improvementAreas.map((item) => (
            <div
              key={item.area}
              className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-xs"
            >
              <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-300">
                Improve {item.area}
              </span>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                {item.tip}
              </p>
            </div>
          ))}
        </div>
      </section>
  );

  const sections: Record<DashboardSectionId, ReactNode> = {
    digest: digestSection,
    today: todaySection,
    kpis: kpisSection,
    queues: queuesSection,
    analytics: analyticsSection,
    career: careerSection,
    profile: profileSection,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span>
            {rearranging
              ? "Use ↑ / ↓ to rearrange your Dashboard cards"
              : `Day ${daysSearching} · ${streak}d streak · ${appliedToday} applied today`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {rearranging && (
            <button
              type="button"
              onClick={() => saveSectionOrder(DEFAULT_DASHBOARD_ORDER)}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:border-zinc-700"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => setRearranging((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              rearranging
                ? "border-indigo-500/50 bg-indigo-500/15 text-indigo-300"
                : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
            }`}
          >
            <LayoutGrid className="h-3 w-3" />
            {rearranging ? "Done" : "Rearrange Cards"}
          </button>
        </div>
      </div>

      {sectionOrder.map((id, idx) => (
        <div
          key={id}
          className={
            rearranging
              ? "rounded-2xl border border-dashed border-indigo-500/40 bg-zinc-950/30 p-2.5"
              : ""
          }
        >
          {rearranging && (
            <div className="mb-2 flex items-center justify-between px-1 text-[11px]">
              <span className="font-medium text-indigo-300">
                {idx + 1}. {DASHBOARD_SECTION_LABELS[id]}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSection(id, -1)}
                  className="inline-flex items-center gap-0.5 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-200 hover:bg-zinc-800 disabled:opacity-35"
                  title="Move card up"
                >
                  <ArrowUp className="h-3 w-3" />
                  Up
                </button>
                <button
                  type="button"
                  disabled={idx === sectionOrder.length - 1}
                  onClick={() => moveSection(id, 1)}
                  className="inline-flex items-center gap-0.5 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-200 hover:bg-zinc-800 disabled:opacity-35"
                  title="Move card down"
                >
                  <ArrowDown className="h-3 w-3" />
                  Down
                </button>
              </div>
            </div>
          )}
          {sections[id]}
        </div>
      ))}
    </div>
  );
}
