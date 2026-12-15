import type {
  ApplicationStatus,
  ApplicationTier,
  ResumeVersion,
} from "../types";

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  "To Apply": "bg-zinc-800 text-zinc-300 border-zinc-700",
  Applied: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  "Outreach Sent": "bg-violet-500/15 text-violet-300 border-violet-500/30",
  Screen: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  "Portfolio Review": "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  Final: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Offer: "bg-green-500/20 text-green-300 border-green-500/40",
  Rejected: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  Ghosted: "bg-zinc-800/70 text-zinc-500 border-zinc-800",
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function TierBadge({ tier }: { tier: ApplicationTier }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
        tier === "Tier 1"
          ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
          : "bg-zinc-800 text-zinc-400 border border-zinc-700/70"
      }`}
    >
      {tier}
    </span>
  );
}

export function ResumeBadge({ version }: { version: ResumeVersion }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
        version === "Version A"
          ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
          : "bg-teal-500/15 text-teal-300 border border-teal-500/30"
      }`}
    >
      {version}
    </span>
  );
}
