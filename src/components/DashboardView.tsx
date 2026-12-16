import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  ACTIVE_STATUSES,
  INTERVIEW_STATUSES,
  STATUS_ORDER,
  type ApplicationSource,
  type JobApplication,
  type ResumeDocument,
} from "../types";
import { buildCareerLadderInsight } from "../utils/careerLadder";
import { ResumeBadge, STATUS_THEME, StatusBadge } from "./StatusBadge";

interface DashboardViewProps {
  applications: JobApplication[];
  resumes: ResumeDocument[];
  onSelect: (app: JobApplication) => void;
  onQuickAction: (app: JobApplication) => void;
  onNewApplication: () => void;
  onOpenResumes: () => void;
  onNavigate?: (tab: "resumes" | "table" | "board" | "watchlist") => void;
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
  onNavigate,
  onLoadDemo,
}: DashboardViewProps) {
  const career = buildCareerLadderInsight(resumes, applications);
  if (applications.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 text-center sm:p-12">
        <h2 className="text-xl font-semibold text-zinc-100">
          Welcome to LadderX
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-zinc-400">
          Your clean, local-first workspace for building tailored resumes,
          scoring job descriptions, and tracking every application in one place.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenResumes}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700"
          >
            <FileText className="h-4 w-4 text-indigo-400" />
            1. Create Your Resume
          </button>
          <button
            type="button"
            onClick={onNewApplication}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            2. Add First Application
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-xs font-medium text-zinc-300 hover:border-zinc-700"
          >
            <Sparkles className="h-4 w-4 text-amber-400" />
            Load Demo Data
          </button>
        </div>
      </div>
    );
  }

  const today = getTodayIso();

  const totalApplied = applications.filter(
    (a) => a.status !== "To Apply"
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
        a.status === "Outreach Sent" ||
        a.status === "To Apply") &&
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
    const sent = list.filter((a) => a.status !== "To Apply").length;
    const hits = list.filter((a) =>
      INTERVIEW_STATUSES.includes(a.status)
    ).length;
    return {
      name,
      total: list.length,
      hits,
      rate: sent > 0 ? Math.round((hits / sent) * 100) : 0,
    };
  });

  const sources: ApplicationSource[] = [
    "LinkedIn",
    "Company Site",
    "Referral",
    "Wellfound",
    "Indeed",
    "Other",
  ];
  const sourceStats = sources
    .map((src) => {
      const list = applications.filter((a) => a.source === src);
      const hits = list.filter((a) =>
        INTERVIEW_STATUSES.includes(a.status)
      ).length;
      return { source: src, total: list.length, hits };
    })
    .filter((s) => s.total > 0);

  const maxStageCount = Math.max(
    1,
    ...STATUS_ORDER.map(
      (st) => applications.filter((a) => a.status === st).length
    )
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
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
            {applications.filter((a) => a.status === "To Apply").length} queued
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

      {/* Action Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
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
              {followUpsDue.map((app) => (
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
                    {app.status === "To Apply"
                      ? "Mark Applied"
                      : app.status === "Applied"
                        ? "Mark Outreach"
                        : "Snooze +5d"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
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
            {tier1Active.map((app) => (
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
        </section>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h2 className="text-sm font-semibold text-zinc-100">
            Resume Performance
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Compare interview rate across your resume variants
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
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${item.rate}%` }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full bg-indigo-500"
                  />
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
            Where your applications & callbacks come from
          </p>

          <div className="mt-4 space-y-3">
            {sourceStats.map((s) => (
              <div
                key={s.source}
                className="flex items-center justify-between rounded-lg bg-zinc-950/60 px-3 py-2 text-xs"
              >
                <span className="font-medium text-zinc-200">{s.source}</span>
                <div className="flex items-center gap-3">
                  <span className="text-zinc-400">{s.total} apps</span>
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

      {/* Career Ladder & Income Growth */}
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

        {/* 4-Stage Ladder Progress */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            "1. Foundation",
            "2. Interview-Ready",
            "3. High-Leverage",
            "4. Offer & Comp",
          ].map((label, idx) => {
            const reached = idx <= career.stageIndex;
            const current = idx === career.stageIndex;
            return (
              <div
                key={label}
                className={`rounded-lg border px-3 py-2 text-xs transition ${
                  current
                    ? "border-indigo-500/60 bg-indigo-500/15 font-semibold text-indigo-200"
                    : reached
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-zinc-800 bg-zinc-950/50 text-zinc-500"
                }`}
              >
                {label}
              </div>
            );
          })}
        </div>

        {/* Strengths & Skill Gaps from JDs */}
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
                <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
                  JD Skill Gaps to Unlock Higher Comp
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {career.topSkillGaps.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300"
                    >
                      + {kw}
                    </span>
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
    </div>
  );
}
