import { useMemo, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import {
  STATUS_ORDER,
  type ApplicationStatus,
  type ApplicationTier,
  type JobApplication,
  type ResumeDocument,
} from "../types";
import { ResumeBadge, STATUS_STYLES, TierBadge } from "./StatusBadge";

interface TableViewProps {
  applications: JobApplication[];
  resumes: ResumeDocument[];
  onSelect: (app: JobApplication) => void;
  onUpdate: (id: string, patch: Partial<JobApplication>) => void;
}

export function TableView({
  applications,
  resumes,
  onSelect,
  onUpdate,
}: TableViewProps) {
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"ALL" | ApplicationTier>("ALL");
  const [resumeFilter, setResumeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ApplicationStatus>(
    "ALL"
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((a) => {
      if (tierFilter !== "ALL" && a.tier !== tierFilter) return false;
      if (resumeFilter !== "ALL" && a.resumeName !== resumeFilter) return false;
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
      if (
        q &&
        !`${a.company} ${a.position} ${a.source}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [applications, query, tierFilter, resumeFilter, statusFilter]);

  const resumeNames = Array.from(
    new Set([
      ...resumes.map((r) => r.name),
      ...applications.map((a) => a.resumeName),
    ])
  ).filter(Boolean);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company, role, or source..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={tierFilter}
          onChange={(e) =>
            setTierFilter(e.target.value as "ALL" | ApplicationTier)
          }
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">All Tiers</option>
          <option value="Tier 1">Tier 1 Only</option>
          <option value="Tier 2">Tier 2 Only</option>
        </select>

        <select
          value={resumeFilter}
          onChange={(e) => setResumeFilter(e.target.value)}
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">All Resumes</option>
          {resumeNames.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "ALL" | ApplicationStatus)
          }
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {filtered.map((app) => (
          <div
            key={app.id}
            onClick={() => onSelect(app)}
            className="cursor-pointer space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium text-zinc-100">
                    {app.company}
                  </span>
                  {app.fitScore && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                      {app.fitScore}/5
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-zinc-400">{app.position}</p>
              </div>
              <TierBadge tier={app.tier} />
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-2 pt-1"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={app.status}
                  onChange={(e) =>
                    onUpdate(app.id, {
                      status: e.target.value as ApplicationStatus,
                    })
                  }
                  className={`min-h-[36px] rounded-full border px-2.5 py-1 text-xs font-medium focus:border-indigo-500 focus:outline-none ${STATUS_STYLES[app.status]}`}
                >
                  {STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <ResumeBadge name={app.resumeName} />
              </div>

              {app.portfolioLink && (
                <a
                  href={app.portfolioLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-indigo-300"
                >
                  Portfolio
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-10 text-center text-sm text-zinc-500">
            No applications yet. Click Add or load Demo Data from the Dashboard.
          </div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/50 md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-800 text-xs font-medium text-zinc-400">
              <th className="px-4 py-3">Company & Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Tier</th>
              <th className="px-4 py-3">Resume</th>
              <th className="px-4 py-3">Portfolio Link</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Applied</th>
              <th className="px-4 py-3">Follow-Up</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {filtered.map((app) => (
              <tr
                key={app.id}
                onClick={() => onSelect(app)}
                className="cursor-pointer transition hover:bg-zinc-900/90"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-zinc-100">
                      {app.company}
                    </span>
                    {app.fitScore && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                        {app.fitScore}/5
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400">{app.position}</div>
                </td>
                <td
                  className="px-4 py-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <select
                    value={app.status}
                    onChange={(e) =>
                      onUpdate(app.id, {
                        status: e.target.value as ApplicationStatus,
                      })
                    }
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium focus:border-indigo-500 focus:outline-none ${STATUS_STYLES[app.status]}`}
                  >
                    {STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <TierBadge tier={app.tier} />
                </td>
                <td className="px-4 py-3">
                  <ResumeBadge name={app.resumeName} />
                </td>
                <td
                  className="px-4 py-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  {app.portfolioLink ? (
                    <a
                      href={app.portfolioLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-indigo-300 hover:text-indigo-200"
                    >
                      Open
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-zinc-500">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-400">
                  {app.source}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-400">
                  {app.dateApplied || "—"}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-400">
                  {app.followUpDate || "—"}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-10 text-center text-sm text-zinc-500"
                >
                  No applications match your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
