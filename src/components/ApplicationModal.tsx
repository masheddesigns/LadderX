import { useState } from "react";
import { Check, Copy, Sparkles, Trash2, X } from "lucide-react";
import {
  CASE_STUDY_URLS,
  STATUS_ORDER,
  type ApplicationSource,
  type ApplicationStatus,
  type ApplicationTier,
  type CaseStudyLink,
  type JobApplication,
  type ResumeVersion,
} from "../types";
import { analyzeJobDescription, type JdAnalysis } from "../utils/jdScorer";
import { generateOutreachNote } from "../utils/outreach";

interface ApplicationModalProps {
  initial?: JobApplication | null;
  isNew?: boolean;
  onClose: () => void;
  onSave: (app: JobApplication) => void;
  onDelete?: (id: string) => void;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr || Date.now());
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function ApplicationModal({
  initial,
  isNew = false,
  onClose,
  onSave,
  onDelete,
}: ApplicationModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [analysis, setAnalysis] = useState<JdAnalysis | null>(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState<JobApplication>(
    initial ?? {
      id: `app-${Date.now()}`,
      company: "",
      position: "Product Designer",
      status: "Applied",
      tier: "Tier 1",
      resumeVersion: "Version A",
      caseStudy: "Prompt ERP",
      source: "LinkedIn",
      applicationUrl: "",
      dateApplied: today,
      followUpDate: addDays(today, 5),
      contactPerson: "",
      contactEmail: "",
      jdNotes: "",
      outreachNote: "",
    }
  );

  const handleScoreJd = () => {
    if (!form.jdNotes.trim()) return;
    const res = analyzeJobDescription(form.jdNotes);
    setAnalysis(res);
    setForm((prev) => ({
      ...prev,
      fitScore: res.fitScore,
      resumeVersion: res.recommendedResume,
      caseStudy: res.recommendedCaseStudy,
      tier: res.recommendedTier,
    }));
  };

  const handleCopyOutreach = async (forceRegenerate = false) => {
    const note =
      forceRegenerate || !form.outreachNote.trim()
        ? generateOutreachNote(form)
        : form.outreachNote;
    if (forceRegenerate || !form.outreachNote.trim()) {
      setForm((prev) => ({ ...prev, outreachNote: note }));
    }
    try {
      await navigator.clipboard.writeText(note);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company.trim()) return;
    onSave(form);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <h2 className="text-base font-semibold text-zinc-100">
            {initial && !isNew
              ? `Edit · ${initial.company}`
              : initial
                ? `New Application · ${initial.company}`
                : "New Job Application"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Company *
              </label>
              <input
                required
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="e.g. Cambly"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Position
              </label>
              <input
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                placeholder="e.g. Product Designer"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as ApplicationStatus,
                  })
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Tier
              </label>
              <select
                value={form.tier}
                onChange={(e) =>
                  setForm({
                    ...form,
                    tier: e.target.value as ApplicationTier,
                  })
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="Tier 1">Tier 1 (High-Fit)</option>
                <option value="Tier 2">Tier 2 (Quick Apply)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Source
              </label>
              <select
                value={form.source}
                onChange={(e) =>
                  setForm({
                    ...form,
                    source: e.target.value as ApplicationSource,
                  })
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="LinkedIn">LinkedIn</option>
                <option value="Company Site">Company Site</option>
                <option value="Referral">Referral</option>
                <option value="Naukri">Naukri</option>
                <option value="Wellfound">Wellfound</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Resume Version
              </label>
              <select
                value={form.resumeVersion}
                onChange={(e) => {
                  const ver = e.target.value as ResumeVersion;
                  setForm({
                    ...form,
                    resumeVersion: ver,
                    caseStudy: ver === "Version B" ? "RoseApp" : "Prompt ERP",
                  });
                }}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="Version A">Version A (Enterprise & AI)</option>
                <option value="Version B">Version B (Consumer & EdTech)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Portfolio Case Study Link
              </label>
              <select
                value={form.caseStudy}
                onChange={(e) =>
                  setForm({
                    ...form,
                    caseStudy: e.target.value as CaseStudyLink,
                  })
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                {(Object.keys(CASE_STUDY_URLS) as CaseStudyLink[]).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Date Applied
              </label>
              <input
                type="date"
                value={form.dateApplied}
                onChange={(e) =>
                  setForm({ ...form, dateApplied: e.target.value })
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Follow-Up Date
              </label>
              <input
                type="date"
                value={form.followUpDate}
                onChange={(e) =>
                  setForm({ ...form, followUpDate: e.target.value })
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Application URL
            </label>
            <input
              type="url"
              value={form.applicationUrl}
              onChange={(e) =>
                setForm({ ...form, applicationUrl: e.target.value })
              }
              placeholder="https://..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Contact Person
              </label>
              <input
                value={form.contactPerson}
                onChange={(e) =>
                  setForm({ ...form, contactPerson: e.target.value })
                }
                placeholder="Recruiter or Hiring Manager"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Contact Email / LinkedIn
              </label>
              <input
                value={form.contactEmail}
                onChange={(e) =>
                  setForm({ ...form, contactEmail: e.target.value })
                }
                placeholder="email or profile URL"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-400">
                Job Description / Key Requirements
              </label>
              <button
                type="button"
                onClick={handleScoreJd}
                disabled={!form.jdNotes.trim()}
                className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-40"
              >
                <Sparkles className="h-3 w-3" />
                Score JD & Auto-Fill
              </button>
            </div>
            <textarea
              rows={3}
              value={form.jdNotes}
              onChange={(e) => setForm({ ...form, jdNotes: e.target.value })}
              placeholder="Paste key JD text here, then click Score JD & Auto-Fill..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
            {analysis && (
              <div className="mt-2 rounded-lg border border-zinc-800 bg-zinc-900/80 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-zinc-200">
                    JD Fit Score:{" "}
                    <span className="text-amber-300">{analysis.fitScore}/5</span>
                  </span>
                  <span className="text-indigo-300">
                    Recommended: {analysis.recommendedResume} ·{" "}
                    {analysis.recommendedCaseStudy}
                  </span>
                </div>
                {analysis.matchedSignals.length > 0 && (
                  <p className="text-zinc-400">
                    Matched: {analysis.matchedSignals.join(", ")}
                  </p>
                )}
                {analysis.watchouts.length > 0 && (
                  <p className="text-amber-300/90">
                    Watchouts: {analysis.watchouts.join(" · ")}
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-zinc-400">
                Outreach / Interview Notes
              </label>
              <div className="flex items-center gap-1.5">
                {form.outreachNote.trim() && (
                  <button
                    type="button"
                    onClick={() => handleCopyOutreach(true)}
                    className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
                  >
                    Regenerate & Copy
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyOutreach(false)}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      {form.outreachNote.trim()
                        ? "Copy Outreach"
                        : "Generate & Copy Outreach"}
                    </>
                  )}
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              value={form.outreachNote}
              onChange={(e) =>
                setForm({ ...form, outreachNote: e.target.value })
              }
              placeholder="Click Generate & Copy Outreach for a tailored recruiter/LinkedIn note..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between border-t border-zinc-800 pt-4">
            {initial && !isNew && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(initial.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Save Application
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
