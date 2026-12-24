import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Copy,
  Download,
  FileSignature,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import type { MasterProfile, ResumeDocument } from "../types";
import {
  buildCoverLetter,
  downloadCoverLetterPdf,
  type CoverLetterTone,
} from "../utils/coverLetter";

interface CoverLetterModalProps {
  resumes: ResumeDocument[];
  masterProfile?: MasterProfile;
  initialResumeId?: string;
  initialCompany?: string;
  initialRole?: string;
  initialManager?: string;
  initialJd?: string;
  onClose: () => void;
}

const TONES: { id: CoverLetterTone; label: string; desc: string }[] = [
  { id: "impact", label: "Impact & Metrics", desc: "Best all-around" },
  { id: "startup", label: "Startup Builder", desc: "Punchy & high-ownership" },
  { id: "executive", label: "Senior / Exec", desc: "Strategic & formal" },
  { id: "referral", label: "Short / Referral", desc: "High-reply DM/email" },
];

export function CoverLetterModal({
  resumes,
  masterProfile,
  initialResumeId,
  initialCompany = "",
  initialRole = "",
  initialManager = "",
  initialJd = "",
  onClose,
}: CoverLetterModalProps) {
  const [resumeId, setResumeId] = useState(
    initialResumeId || resumes[0]?.id || ""
  );
  const [company, setCompany] = useState(initialCompany);
  const [role, setRole] = useState(initialRole);
  const [hiringManager, setHiringManager] = useState(initialManager);
  const [companyHook, setCompanyHook] = useState("");
  const [jdText, setJdText] = useState(initialJd);
  const [tone, setTone] = useState<CoverLetterTone>("impact");
  const [editedBody, setEditedBody] = useState("");
  const [isManuallyEdited, setIsManuallyEdited] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);
  const [copiedSubj, setCopiedSubj] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const activeResume =
    resumes.find((r) => r.id === resumeId) ?? resumes[0] ?? null;

  const generated = activeResume
    ? buildCoverLetter({
        resume: activeResume,
        masterProfile,
        company,
        role,
        hiringManager,
        companyHook,
        jdText,
        tone,
      })
    : null;

  const displayBody = isManuallyEdited ? editedBody : (generated?.body ?? "");
  const wordCount = displayBody.split(/\s+/).filter(Boolean).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleRegenerate = () => {
    if (!generated) return;
    setEditedBody(generated.body);
    setIsManuallyEdited(false);
  };

  const handleCopy = async (text: string, which: "body" | "subj") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "body") {
        setCopiedBody(true);
        setTimeout(() => setCopiedBody(false), 1800);
      } else {
        setCopiedSubj(true);
        setTimeout(() => setCopiedSubj(false), 1800);
      }
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeResume || !displayBody.trim()) return;
    setExportingPdf(true);
    try {
      await downloadCoverLetterPdf(activeResume, displayBody, company, role);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:max-w-4xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
              <FileSignature className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Cover Letter Studio
              </h2>
              <p className="text-xs text-zinc-400">
                Tailored from your resume metrics + job description keywords
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {!activeResume ? (
          <div className="p-8 text-center text-sm text-zinc-400">
            Create or import a resume first to generate a tailored cover letter.
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
            {/* Left Controls */}
            <div className="space-y-3 lg:col-span-5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Source Resume
                </label>
                <select
                  value={activeResume.id}
                  onChange={(e) => {
                    setResumeId(e.target.value);
                    setIsManuallyEdited(false);
                  }}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                >
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Tone / Framework
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {TONES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTone(t.id);
                        setIsManuallyEdited(false);
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-left transition ${
                        tone === t.id
                          ? "border-indigo-500/60 bg-indigo-500/15 text-indigo-200"
                          : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700"
                      }`}
                    >
                      <div className="text-[11px] font-semibold">{t.label}</div>
                      <div className="text-[10px] opacity-75">{t.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    Company
                  </label>
                  <input
                    value={company}
                    onChange={(e) => {
                      setCompany(e.target.value);
                      setIsManuallyEdited(false);
                    }}
                    placeholder="e.g. Stripe"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    Target Role
                  </label>
                  <input
                    value={role}
                    onChange={(e) => {
                      setRole(e.target.value);
                      setIsManuallyEdited(false);
                    }}
                    placeholder={activeResume.headline || "e.g. Product Designer"}
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    Hiring Manager (Optional)
                  </label>
                  <input
                    value={hiringManager}
                    onChange={(e) => {
                      setHiringManager(e.target.value);
                      setIsManuallyEdited(false);
                    }}
                    placeholder="e.g. Sarah Chen"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    Why This Company?
                  </label>
                  <input
                    value={companyHook}
                    onChange={(e) => {
                      setCompanyHook(e.target.value);
                      setIsManuallyEdited(false);
                    }}
                    placeholder="e.g. Love your fintech UX"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Target Job Description (Optional)
                </label>
                <textarea
                  rows={4}
                  value={jdText}
                  onChange={(e) => {
                    setJdText(e.target.value);
                    setIsManuallyEdited(false);
                  }}
                  placeholder="Paste JD to weave matching keywords & achievements automatically..."
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-900 p-2.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {generated && generated.matchedKeywords.length > 0 && (
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5">
                  <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                    <Sparkles className="h-3 w-3" />
                    JD Keywords Woven In
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {generated.matchedKeywords.slice(0, 8).map((kw) => (
                      <span
                        key={kw}
                        className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Letter Editor & Actions */}
            <div className="flex flex-col space-y-3 lg:col-span-7">
              {generated && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs">
                  <span className="truncate text-zinc-300">
                    <strong className="text-zinc-400">Subject:</strong>{" "}
                    {generated.subjectLine}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(generated.subjectLine, "subj")}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-200 hover:bg-zinc-700"
                  >
                    {copiedSubj ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Subject
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>
                  {wordCount} words{" "}
                  <span className="text-zinc-500">(ideal 140–280 words)</span>
                </span>
                {isManuallyEdited && (
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    className="inline-flex items-center gap-1 text-indigo-400 hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Reset to Auto-Draft
                  </button>
                )}
              </div>

              <textarea
                rows={14}
                value={displayBody}
                onChange={(e) => {
                  setEditedBody(e.target.value);
                  setIsManuallyEdited(true);
                }}
                className="min-h-[260px] flex-1 rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 text-xs leading-relaxed text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopy(displayBody, "body")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-700"
                >
                  {copiedBody ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied Text
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Cover Letter
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={exportingPdf || !displayBody.trim()}
                  onClick={() => void handleDownloadPdf()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {exportingPdf ? "Generating..." : "Download Matching A4 PDF"}
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
