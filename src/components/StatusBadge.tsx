import type { ApplicationStatus, ApplicationTier } from "../types";

export const STATUS_STYLES: Record<ApplicationStatus, string> = {
  "To Apply": "bg-slate-500/15 text-slate-200 border-slate-400/30",
  Applied: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  "Outreach Sent": "bg-violet-500/15 text-violet-300 border-violet-500/35",
  Screen: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  "Portfolio Review": "bg-indigo-500/15 text-indigo-300 border-indigo-500/35",
  Final: "bg-teal-500/15 text-teal-300 border-teal-500/35",
  Offer: "bg-emerald-500/20 text-emerald-300 border-emerald-500/45",
  Rejected: "bg-rose-500/15 text-rose-300 border-rose-500/35",
  Ghosted: "bg-purple-500/10 text-purple-300/75 border-purple-500/25",
};

export const STATUS_THEME: Record<
  ApplicationStatus,
  {
    dot: string;
    headerText: string;
    colBorder: string;
    topBar: string;
    cardAccent: string;
    dropHighlight: string;
    countPill: string;
  }
> = {
  "To Apply": {
    dot: "bg-slate-400",
    headerText: "text-slate-200",
    colBorder: "border-slate-500/30",
    topBar: "border-t-slate-400",
    cardAccent: "border-l-slate-400",
    dropHighlight: "border-slate-400/70 bg-slate-500/10",
    countPill: "bg-slate-500/20 text-slate-200 border border-slate-400/30",
  },
  Applied: {
    dot: "bg-sky-400",
    headerText: "text-sky-300",
    colBorder: "border-sky-500/30",
    topBar: "border-t-sky-400",
    cardAccent: "border-l-sky-400",
    dropHighlight: "border-sky-400/80 bg-sky-500/10",
    countPill: "bg-sky-500/20 text-sky-300 border border-sky-500/30",
  },
  "Outreach Sent": {
    dot: "bg-violet-400",
    headerText: "text-violet-300",
    colBorder: "border-violet-500/30",
    topBar: "border-t-violet-400",
    cardAccent: "border-l-violet-400",
    dropHighlight: "border-violet-400/80 bg-violet-500/10",
    countPill: "bg-violet-500/20 text-violet-300 border border-violet-500/30",
  },
  Screen: {
    dot: "bg-amber-400",
    headerText: "text-amber-300",
    colBorder: "border-amber-500/30",
    topBar: "border-t-amber-400",
    cardAccent: "border-l-amber-400",
    dropHighlight: "border-amber-400/80 bg-amber-500/10",
    countPill: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
  },
  "Portfolio Review": {
    dot: "bg-indigo-400",
    headerText: "text-indigo-300",
    colBorder: "border-indigo-500/30",
    topBar: "border-t-indigo-400",
    cardAccent: "border-l-indigo-400",
    dropHighlight: "border-indigo-400/80 bg-indigo-500/10",
    countPill: "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30",
  },
  Final: {
    dot: "bg-teal-400",
    headerText: "text-teal-300",
    colBorder: "border-teal-500/30",
    topBar: "border-t-teal-400",
    cardAccent: "border-l-teal-400",
    dropHighlight: "border-teal-400/80 bg-teal-500/10",
    countPill: "bg-teal-500/20 text-teal-300 border border-teal-500/30",
  },
  Offer: {
    dot: "bg-emerald-400",
    headerText: "text-emerald-300",
    colBorder: "border-emerald-500/35",
    topBar: "border-t-emerald-400",
    cardAccent: "border-l-emerald-400",
    dropHighlight: "border-emerald-400/80 bg-emerald-500/10",
    countPill: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35",
  },
  Rejected: {
    dot: "bg-rose-400",
    headerText: "text-rose-300",
    colBorder: "border-rose-500/30",
    topBar: "border-t-rose-400",
    cardAccent: "border-l-rose-400",
    dropHighlight: "border-rose-400/80 bg-rose-500/10",
    countPill: "bg-rose-500/20 text-rose-300 border border-rose-500/30",
  },
  Ghosted: {
    dot: "bg-purple-400",
    headerText: "text-purple-300",
    colBorder: "border-purple-500/25",
    topBar: "border-t-purple-400",
    cardAccent: "border-l-purple-400",
    dropHighlight: "border-purple-400/70 bg-purple-500/10",
    countPill: "bg-purple-500/15 text-purple-300 border border-purple-500/25",
  },
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_THEME[status].dot}`} />
      {status}
    </span>
  );
}

export function TierBadge({ tier }: { tier: ApplicationTier }) {
  const style =
    tier === "Tier 1"
      ? "border border-amber-500/35 bg-amber-500/15 text-amber-300"
      : tier === "Tier 2"
        ? "border border-sky-500/25 bg-sky-500/10 text-sky-300"
        : "border border-zinc-600/40 bg-zinc-800/70 text-zinc-400";
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${style}`}
    >
      {tier}
    </span>
  );
}

export function ResumeBadge({ name }: { name: string }) {
  return (
    <span
      title={name || "Default Resume"}
      className="inline-flex max-w-[220px] items-center truncate rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2 py-0.5 text-xs font-medium text-indigo-300"
    >
      {name || "Default Resume"}
    </span>
  );
}
