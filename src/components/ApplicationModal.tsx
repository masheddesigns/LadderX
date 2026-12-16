import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, Sparkles, Trash2, X } from "lucide-react";
import {
  ALL_JOB_SOURCE_VALUES,
  JOB_SOURCE_GROUPS,
} from "../data/jobSources";
import {
  STATUS_ORDER,
  type ApplicationSource,
  type ApplicationStatus,
  type ApplicationTier,
  type JobApplication,
  type ResumeDocument,
} from "../types";
import { analyzeJobDescription, type JdAnalysis } from "../utils/jdScorer";
import { generateOutreachNote } from "../utils/outreach";

interface ApplicationModalProps {
  initial?: JobApplication | null;
  resumes: ResumeDocument[];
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
  resumes,
  isNew = false,
  onClose,
  onSave,
  onDelete,
}: ApplicationModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const defaultResume = resumes[0];
  const [analysis, setAnalysis] = useState<JdAnalysis | null>(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState<JobApplication>(
    initial ?? {
      id: `app-${Date.now()}`,
      company: "",
      position: "",
      status: "Applied",
      tier: "Tier 1",
      resumeId: defaultResume?.id ?? "",
      resumeName: defaultResume?.name ?? "Default Resume",
      portfolioLink: defaultResume?.portfolioUrl ?? "",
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

  const activeResume =
    resumes.find((r) => r.id === form.resumeId) ?? defaultResume;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleScoreJd = () => {
    if (!form.jdNotes.trim()) return;
    const res = analyzeJobDescription(form.jdNotes, resumes);
    setAnalysis(res);
    const matchedResume = resumes.find((r) => r.id === res.recommendedResumeId);
    setForm((prev) => ({
      ...prev,
      fitScore: res.fitScore,
      resumeId: res.recommendedResumeId || prev.resumeId,
      resumeName: res.recommendedResumeName || prev.resumeName,
      portfolioLink: matchedResume?.portfolioUrl || prev.portfolioLink,
      tier: res.recommendedTier,
    }));
  };

  const handleCopyOutreach = async (forceRegenerate = false) => {
    const note =
      forceRegenerate || !form.outreachNote.trim()
        ? generateOutreachNote(form, activeResume)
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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:justify-end"
    >
      <motion.div
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[92dvh] w-full max-w-xl flex-col rounded-t-2xl border-t border-zinc-800 bg-zinc-950 shadow-2xl sm:h-full sm:rounded-none sm:border-t-0 sm:border-l"
      >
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
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Company *
              </label>
              <input
                required
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="e.g. Acme Corp"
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
              {(() => {
                const isOther = !ALL_JOB_SOURCE_VALUES.includes(form.source);
                return (
                  <div className="space-y-2">
                    <select
                      value={isOther ? "Other" : form.source}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          source: e.target.value as ApplicationSource,
                        })
                      }
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                    >
                      {JOB_SOURCE_GROUPS.map((group) => (
                        <optgroup key={group.region} label={group.region}>
                          {group.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.value}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                      <option value="Other">Other (Custom)</option>
                    </select>
                    {isOther && (
                      <input
                        type="text"
                        value={form.source === "Other" ? "" : form.source}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            source: (e.target.value ||
                              "Other") as ApplicationSource,
                          })
                        }
                        placeholder="Specify source (e.g. Recruiter DM, YC, X)"
                        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                      />
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Resume Used
              </label>
              <select
                value={form.resumeId}
                onChange={(e) => {
                  const chosen = resumes.find((r) => r.id === e.target.value);
                  setForm({
                    ...form,
                    resumeId: chosen?.id ?? "",
                    resumeName: chosen?.name ?? "Default Resume",
                    portfolioLink:
                      chosen?.portfolioUrl || form.portfolioLink,
                  });
                }}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                {resumes.length === 0 && (
                  <option value="">Default Resume</option>
                )}
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Portfolio / Case Study URL
              </label>
              <input
                type="url"
                value={form.portfolioLink}
                onChange={(e) =>
                  setForm({ ...form, portfolioLink: e.target.value })
                }
                placeholder="https://..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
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
                Score JD vs Resume
              </button>
            </div>
            <textarea
              rows={3}
              value={form.jdNotes}
              onChange={(e) => setForm({ ...form, jdNotes: e.target.value })}
              placeholder="Paste JD text here, then click Score JD vs Resume..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
            {analysis && (
              <div className="mt-2 space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-zinc-200">
                    JD Fit Score:{" "}
                    <span className="text-amber-300">{analysis.fitScore}/5</span>
                  </span>
                  <span className="text-indigo-300">
                    Best Match: {analysis.recommendedResumeName}
                  </span>
                </div>
                {analysis.matchedKeywords.length > 0 && (
                  <p className="text-zinc-400">
                    Matched: {analysis.matchedKeywords.join(", ")}
                  </p>
                )}
                {analysis.missingKeywords.length > 0 && (
                  <p className="text-amber-300/90">
                    Add to resume/note: {analysis.missingKeywords.join(", ")}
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
              placeholder="Click Generate & Copy Outreach for a tailored message..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          </div>
          <div className="flex shrink-0 items-center justify-between border-t border-zinc-800 bg-zinc-950 px-6 py-4">
            {initial && !isNew && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete application for "${initial.company}"?`)) {
                    onDelete(initial.id);
                    onClose();
                  }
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
      </motion.div>
    </motion.div>
  );
}
