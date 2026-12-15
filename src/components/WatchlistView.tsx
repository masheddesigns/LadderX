import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { ResumeVersion, TargetCompany } from "../types";
import { ResumeBadge } from "./StatusBadge";

interface WatchlistViewProps {
  companies: TargetCompany[];
  onAdd: (company: TargetCompany) => void;
  onMarkChecked: (id: string) => void;
  onDelete: (id: string) => void;
  onLogApplication: (company: TargetCompany) => void;
}

function isDueForCheck(lastChecked: string): boolean {
  if (!lastChecked) return true;
  const diffDays =
    (Date.now() - new Date(lastChecked).getTime()) / (1000 * 60 * 60 * 24);
  return diffDays >= 7;
}

export function WatchlistView({
  companies,
  onAdd,
  onMarkChecked,
  onDelete,
  onLogApplication,
}: WatchlistViewProps) {
  const [name, setName] = useState("");
  const [careersUrl, setCareersUrl] = useState("");
  const [preferredTrack, setPreferredTrack] =
    useState<ResumeVersion>("Version A");
  const [focusNote, setFocusNote] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !careersUrl.trim()) return;
    onAdd({
      id: `wl-${Date.now()}`,
      name: name.trim(),
      careersUrl: careersUrl.startsWith("http")
        ? careersUrl.trim()
        : `https://${careersUrl.trim()}`,
      preferredTrack,
      focusNote: focusNote.trim(),
      lastChecked: "",
    });
    setName("");
    setCareersUrl("");
    setFocusNote("");
  };

  const dueCount = companies.filter((c) => isDueForCheck(c.lastChecked)).length;

  return (
    <div className="space-y-6">
      {/* Apply Rules Banner */}
      <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-zinc-200">
              Weekly Target Company Rules ({dueCount} due for check)
            </p>
            <p className="text-zinc-400">
              1) Product Designer / AI Product Designer / Founding Designer only ·
              2) JD Fit Score ≥ 3/5 · 3) Apply directly on the company site +
              send 1 LinkedIn outreach note.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Add Target Company */}
      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 sm:grid-cols-12"
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Company name (e.g. Zerodha)"
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none sm:col-span-3"
        />
        <input
          required
          value={careersUrl}
          onChange={(e) => setCareersUrl(e.target.value)}
          placeholder="Careers URL (https://...)"
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none sm:col-span-4"
        />
        <select
          value={preferredTrack}
          onChange={(e) => setPreferredTrack(e.target.value as ResumeVersion)}
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none sm:col-span-2"
        >
          <option value="Version A">Version A</option>
          <option value="Version B">Version B</option>
        </select>
        <input
          value={focusNote}
          onChange={(e) => setFocusNote(e.target.value)}
          placeholder="Fit note (optional)"
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none sm:col-span-2"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 sm:col-span-1"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {/* Watchlist Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {companies.map((company) => {
          const due = isDueForCheck(company.lastChecked);
          return (
            <div
              key={company.id}
              className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-zinc-100">
                      {company.name}
                    </h3>
                    <ResumeBadge version={company.preferredTrack} />
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      due
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {due ? "Check due" : `Checked ${company.lastChecked}`}
                  </span>
                </div>
                {company.focusNote && (
                  <p className="mt-1.5 text-xs text-zinc-400">
                    {company.focusNote}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                <div className="flex items-center gap-2">
                  <a
                    href={company.careersUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                  >
                    Open Careers
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onMarkChecked(company.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300 hover:border-zinc-700"
                  >
                    <Check className="h-3 w-3 text-emerald-400" />
                    Checked
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onLogApplication(company)}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-600/20 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-600/30"
                  >
                    <Plus className="h-3 w-3" />
                    Log Apply
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(company.id)}
                    className="rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                    title="Remove from watchlist"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
