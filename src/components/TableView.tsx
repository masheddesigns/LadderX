import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, ArrowUpRight, Ghost, MapPin, Search, Trash2 } from "lucide-react";
import {
  STATUS_ORDER,
  type ApplicationStatus,
  type ApplicationTier,
  type JobApplication,
  type ResumeDocument,
  type WorkMode,
} from "../types";
import {
  ResumeBadge,
  SourceBadge,
  STATUS_STYLES,
  TierBadge,
  WorkModeBadge,
} from "./StatusBadge";

interface TableViewProps {
  applications: JobApplication[];
  resumes: ResumeDocument[];
  onSelect: (app: JobApplication) => void;
  onUpdate: (id: string, patch: Partial<JobApplication>) => void;
  onBulkUpdate?: (ids: string[], patch: Partial<JobApplication>) => void;
  onBulkDelete?: (ids: string[]) => void;
  onScanLocations?: () => void;
  initialStatusFilter?: "ALL" | ApplicationStatus;
  autoExpireDays?: number;
}

function getStaleDays(app: JobApplication): number {
  if (app.status !== "Applied" && app.status !== "Replied") return 0;
  if (!app.dateApplied) return 0;
  const diff = Date.now() - new Date(app.dateApplied).getTime();
  if (Number.isNaN(diff)) return 0;
  return Math.floor(diff / 86400000);
}

export function TableView({
  applications,
  resumes,
  onSelect,
  onUpdate,
  onBulkUpdate,
  onBulkDelete,
  onScanLocations,
  initialStatusFilter,
  autoExpireDays = 21,
}: TableViewProps) {
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<"ALL" | ApplicationTier>("ALL");
  const [resumeFilter, setResumeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ApplicationStatus>(
    initialStatusFilter ?? "ALL"
  );
  useEffect(() => {
    if (initialStatusFilter) setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);
  const [workModeFilter, setWorkModeFilter] = useState<"ALL" | WorkMode>("ALL");
  const [sortBy, setSortBy] = useState<
    | "date_desc"
    | "date_asc"
    | "company_asc"
    | "company_desc"
    | "tier_asc"
    | "status_asc"
    | "followup_asc"
  >("date_desc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = applications.filter((a) => {
      if (tierFilter !== "ALL" && a.tier !== tierFilter) return false;
      if (resumeFilter !== "ALL" && a.resumeName !== resumeFilter) return false;
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
      if (workModeFilter !== "ALL" && a.workMode !== workModeFilter)
        return false;
      if (
        q &&
        !`${a.company} ${a.position} ${a.source} ${a.location ?? ""} ${a.workMode ?? ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "date_asc":
          return (a.dateApplied || "").localeCompare(b.dateApplied || "");
        case "company_asc":
          return (a.company || "").localeCompare(b.company || "");
        case "company_desc":
          return (b.company || "").localeCompare(a.company || "");
        case "tier_asc":
          return (a.tier || "").localeCompare(b.tier || "");
        case "status_asc":
          return (
            STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
          );
        case "followup_asc":
          return (a.followUpDate || "9999-99-99").localeCompare(
            b.followUpDate || "9999-99-99"
          );
        case "date_desc":
        default:
          return (b.dateApplied || "").localeCompare(a.dateApplied || "");
      }
    });
  }, [
    applications,
    query,
    tierFilter,
    resumeFilter,
    statusFilter,
    workModeFilter,
    sortBy,
  ]);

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
          <option value="Tier 3">Tier 3 Only</option>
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

        <select
          value={workModeFilter}
          onChange={(e) =>
            setWorkModeFilter(e.target.value as "ALL" | WorkMode)
          }
          aria-label="Filter by work mode"
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">All Modes</option>
          <option value="Remote">Remote</option>
          <option value="Hybrid">Hybrid</option>
          <option value="On-site">On-site</option>
        </select>

        {onScanLocations && (
          <button
            type="button"
            onClick={onScanLocations}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 hover:border-indigo-500/40 hover:text-white"
            title="Scan existing applications to auto-detect Remote/Hybrid/On-site & Location"
          >
            <MapPin className="h-3.5 w-3.5 text-indigo-400" />
            Scan Locations
          </button>
        )}

        <div className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200">
          <ArrowUpDown className="h-3.5 w-3.5 text-zinc-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort applications"
            className="bg-transparent text-xs text-zinc-200 focus:outline-none"
          >
            <option value="date_desc">Newest Applied</option>
            <option value="date_asc">Oldest Applied</option>
            <option value="company_asc">Company A–Z</option>
            <option value="company_desc">Company Z–A</option>
            <option value="tier_asc">Tier (1 → 3)</option>
            <option value="status_asc">Status</option>
            <option value="followup_asc">Follow-Up Soonest</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-500/20 bg-purple-500/5 px-3.5 py-2 text-xs text-zinc-300">
        <div className="flex items-center gap-2">
          <Ghost className="h-3.5 w-3.5 shrink-0 text-purple-400" />
          {autoExpireDays > 0 ? (
            <span>
              <span className="font-medium text-purple-200">Auto-Ghosted:</span>{" "}
              <span className="text-zinc-400">
                <strong className="font-medium text-zinc-200">Applied</strong>{" "}
                applications with no reply after{" "}
                <strong className="font-medium text-zinc-200">
                  {autoExpireDays} days
                </strong>{" "}
                are automatically marked{" "}
                <strong className="font-medium text-purple-200">Ghosted</strong>
                .
              </span>
            </span>
          ) : (
            <span className="text-zinc-400">
              <span className="font-medium text-zinc-200">Auto-Ghosted:</span>{" "}
              Disabled (keeping all Applied jobs).
            </span>
          )}
        </div>
        <span className="text-[11px] text-zinc-500">
          {filtered.length} of {applications.length} shown
        </span>
      </div>

      {/* Mobile Card List */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs">
          <span className="font-medium text-indigo-200">
            {selectedIds.size} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {onBulkUpdate && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onBulkUpdate([...selectedIds], { status: "Ghosted" });
                    setSelectedIds(new Set());
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-purple-500/30 bg-purple-500/15 px-2.5 py-1 text-[11px] font-medium text-purple-200 hover:bg-purple-500/25"
                >
                  <Ghost className="h-3 w-3" />
                  Mark Ghosted
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBulkUpdate([...selectedIds], { status: "Applied" });
                    setSelectedIds(new Set());
                  }}
                  className="rounded-md border border-sky-500/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25"
                >
                  Mark Applied
                </button>
              </>
            )}
            {onBulkDelete && (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete ${selectedIds.size} selected application(s)?`
                    )
                  ) {
                    onBulkDelete([...selectedIds]);
                    setSelectedIds(new Set());
                  }
                }}
                className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/25"
              >
                <Trash2 className="h-3 w-3" />
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-[11px] text-zinc-400 hover:text-zinc-200"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3 md:hidden">
        {filtered.map((app) => {
          const staleDays = getStaleDays(app);
          const isSelected = selectedIds.has(app.id);
          return (
          <div
            key={app.id}
            onClick={() => onSelect(app)}
            className={`cursor-pointer space-y-2.5 rounded-xl border p-4 transition ${
              isSelected
                ? "border-indigo-500/50 bg-indigo-500/5"
                : "border-zinc-800 bg-zinc-900/60"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2.5">
                <input
                  type="checkbox"
                  aria-label={`Select ${app.company}`}
                  checked={isSelected}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    const next = new Set(selectedIds);
                    if (e.target.checked) next.add(app.id);
                    else next.delete(app.id);
                    setSelectedIds(next);
                  }}
                  className="mt-1 h-4 w-4 shrink-0 rounded border-zinc-700 bg-zinc-950 accent-indigo-500"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium text-zinc-100">
                      {app.company}
                    </span>
                    {app.fitScore && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                        {app.fitScore}/5
                      </span>
                    )}
                    {app.workMode && <WorkModeBadge mode={app.workMode} />}
                    {app.location && (
                      <span
                        title={app.location}
                        className="inline-flex max-w-[160px] items-center gap-0.5 truncate text-[11px] text-zinc-400"
                      >
                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{app.location}</span>
                      </span>
                    )}
                    {staleDays >= 21 && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                        {staleDays}d stale
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-zinc-400">
                    {app.position}
                    {app.salary ? ` · ${app.salary}` : ""}
                  </p>
                </div>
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
          );
        })}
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
              <th className="w-8 px-3 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={
                    filtered.length > 0 &&
                    filtered.every((a) => selectedIds.has(a.id))
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedIds(new Set(filtered.map((a) => a.id)));
                    } else {
                      setSelectedIds(new Set());
                    }
                  }}
                  className="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-950 accent-indigo-500"
                />
              </th>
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
            {filtered.map((app) => {
              const staleDays = getStaleDays(app);
              const isSelected = selectedIds.has(app.id);
              return (
              <tr
                key={app.id}
                onClick={() => onSelect(app)}
                className={`cursor-pointer transition hover:bg-zinc-900/90 ${
                  isSelected ? "bg-indigo-500/5" : ""
                }`}
              >
                <td
                  className="px-3 py-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    aria-label={`Select ${app.company}`}
                    checked={isSelected}
                    onChange={(e) => {
                      const next = new Set(selectedIds);
                      if (e.target.checked) next.add(app.id);
                      else next.delete(app.id);
                      setSelectedIds(next);
                    }}
                    className="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-950 accent-indigo-500"
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-zinc-100">
                      {app.company}
                    </span>
                    {app.fitScore && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                        {app.fitScore}/5
                      </span>
                    )}
                    {app.workMode && <WorkModeBadge mode={app.workMode} />}
                    {app.location && (
                      <span
                        title={app.location}
                        className="inline-flex max-w-[160px] items-center gap-0.5 truncate text-[11px] text-zinc-400"
                      >
                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{app.location}</span>
                      </span>
                    )}
                    {staleDays >= 21 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdate(app.id, { status: "Ghosted" });
                        }}
                        className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300 hover:bg-amber-500/20"
                        title={`No update in ${staleDays} days — click to mark Ghosted`}
                      >
                        {staleDays}d · Ghost?
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400">
                    {app.position}
                    {app.salary ? ` · ${app.salary}` : ""}
                  </div>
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
                <td className="whitespace-nowrap px-4 py-3">
                  <TierBadge tier={app.tier} />
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <ResumeBadge name={app.resumeName} />
                </td>
                <td
                  className="whitespace-nowrap px-4 py-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  {app.portfolioLink ? (
                    <a
                      href={app.portfolioLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-sky-300 hover:text-sky-200"
                    >
                      Open
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-zinc-500">—</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <SourceBadge source={app.source} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-zinc-400">
                  {app.dateApplied || "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-zinc-400">
                  {app.followUpDate || "—"}
                </td>
              </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={9}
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
