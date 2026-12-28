import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  FileSignature,
  ImageUp,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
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
  type MasterProfile,
  type ResumeDocument,
  type WorkMode,
} from "../types";
import {
  extractTextFromScreenshot,
  findDuplicateApplication,
  parseApplicationUrl,
  parseMultipleApplications,
  type ParsedApplicationFields,
} from "../utils/applicationParser";
import { analyzeJobDescription, type JdAnalysis } from "../utils/jdScorer";
import { generateOutreachNote } from "../utils/outreach";
import { buildInterviewPrepNotes } from "../utils/coverLetter";
import { CoverLetterModal } from "./CoverLetterModal";

export interface PasteImportPayload {
  id: number;
  text?: string;
  files?: File[];
}

interface ApplicationModalProps {
  initial?: JobApplication | null;
  resumes: ResumeDocument[];
  masterProfile?: MasterProfile;
  existingApplications?: JobApplication[];
  isNew?: boolean;
  initialPastePayload?: PasteImportPayload | null;
  onClose: () => void;
  onSave: (app: JobApplication) => void;
  onSaveMany?: (apps: JobApplication[]) => void;
  onDelete?: (id: string) => void;
  onSelectExisting?: (app: JobApplication) => void;
  onMergeExisting?: (existing: JobApplication, draft: JobApplication) => void;
}

function getLocalTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(dateStr: string, days: number): string {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days)
    : new Date(Date.now() + days * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function ApplicationModal({
  initial,
  resumes,
  masterProfile,
  existingApplications = [],
  isNew = false,
  initialPastePayload,
  onClose,
  onSave,
  onSaveMany,
  onDelete,
  onSelectExisting,
  onMergeExisting,
}: ApplicationModalProps) {
  const today = getLocalTodayIso();
  const defaultResume = resumes[0];
  const [analysis, setAnalysis] = useState<JdAnalysis | null>(null);
  const [copied, setCopied] = useState(false);
  const [quickImportOpen, setQuickImportOpen] = useState(
    Boolean(isNew && !initial)
  );
  const [quickText, setQuickText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [ocrLabel, setOcrLabel] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const [batchItems, setBatchItems] = useState<
    {
      key: string;
      selected: boolean;
      isDuplicate: boolean;
      fields: ParsedApplicationFields;
    }[]
  >([]);
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);
  const [coverStudioOpen, setCoverStudioOpen] = useState(false);
  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const bookmarkletRef = useRef<HTMLAnchorElement>(null);
  const handledPasteIdRef = useRef<number | null>(null);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://ladderx.vercel.app";
  const bookmarkletCode = `javascript:(()=>{try{const u=new URL(location.href);const jid=u.searchParams.get('currentJobId');const jobUrl=(u.hostname.includes('linkedin.com')&&jid)?'https://www.linkedin.com/jobs/view/'+jid+'/':location.href;const sel=(window.getSelection()?.toString()||'').trim();const el=document.querySelector('.jobs-search__job-details--container,.jobs-details__main-content,.job-view-layout,main,article')||document.body;const txt=(sel||el.innerText||'').slice(0,3200);const dest='${origin}/?title='+encodeURIComponent(document.title)+'&url='+encodeURIComponent(jobUrl)+'&text='+encodeURIComponent(txt);window.open(dest,'_blank');}catch(e){alert('Could not read page: '+e.message);}})();`;

  useEffect(() => {
    if (bookmarkletRef.current) {
      bookmarkletRef.current.setAttribute("href", bookmarkletCode);
    }
  }, [bookmarkletCode, quickImportOpen]);
  const [form, setForm] = useState<JobApplication>(
    initial ?? {
      id: `app-${Date.now()}`,
      company: "",
      position: "",
      status: "Applied",
      tier: "Tier 1",
      workMode: undefined,
      location: "",
      resumeId: defaultResume?.id ?? "",
      resumeName: defaultResume?.name ?? "Default Resume",
      portfolioLink: defaultResume?.portfolioUrl ?? "",
      source: "LinkedIn",
      applicationUrl: "",
      dateApplied: today,
      followUpDate: addDays(today, 5),
      contactPerson: "",
      contactEmail: "",
      salary: "",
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

  useEffect(() => {
    if (!initialPastePayload) return;
    if (handledPasteIdRef.current === initialPastePayload.id) return;
    handledPasteIdRef.current = initialPastePayload.id;
    setQuickImportOpen(true);
    if (initialPastePayload.files && initialPastePayload.files.length > 0) {
      void handleScanScreenshots(initialPastePayload.files);
    } else if (initialPastePayload.text?.trim()) {
      setQuickText(initialPastePayload.text);
      void handleExtractFromText(initialPastePayload.text);
    }
  }, [initialPastePayload]);

  useEffect(() => {
    const onModalPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith("image/")
      );
      if (files.length > 0) {
        e.preventDefault();
        setQuickImportOpen(true);
        void handleScanScreenshots(files);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isEditable) return;

      const text = e.clipboardData?.getData("text/plain")?.trim();
      if (text) {
        e.preventDefault();
        setQuickImportOpen(true);
        setQuickText(text);
        void handleExtractFromText(text);
      }
    };
    window.addEventListener("paste", onModalPaste);
    return () => window.removeEventListener("paste", onModalPaste);
  });

  const applyParsedFields = (parsed: ParsedApplicationFields) => {
    const filled: string[] = [];
    const jdResult = parsed.jdNotes
      ? analyzeJobDescription(parsed.jdNotes, resumes)
      : null;

    if (jdResult) {
      setAnalysis(jdResult);
    }

    setForm((prev) => {
      const next = { ...prev };
      if (parsed.company) {
        next.company = parsed.company;
        filled.push("Company");
      }
      if (parsed.position) {
        next.position = parsed.position;
        filled.push("Position");
      }
      if (parsed.source && parsed.source !== "Other") {
        next.source = parsed.source;
        filled.push("Source");
      }
      if (parsed.status) {
        next.status = parsed.status;
        filled.push("Status");
      }
      if (parsed.workMode) {
        next.workMode = parsed.workMode;
        filled.push("Work Mode");
      }
      if (parsed.location) {
        next.location = parsed.location;
        filled.push("Location");
      }
      if (!isNew && initial && parsed.dateApplied) {
        next.dateApplied = parsed.dateApplied;
        filled.push("Date");
      }
      if (parsed.followUpDate) {
        next.followUpDate = parsed.followUpDate;
      }
      if (parsed.applicationUrl) {
        next.applicationUrl = parsed.applicationUrl;
        filled.push("URL");
      }
      if (parsed.contactPerson) {
        next.contactPerson = parsed.contactPerson;
        filled.push("Contact");
      }
      if (parsed.contactEmail) {
        next.contactEmail = parsed.contactEmail;
        filled.push("Email");
      }
      if (parsed.salary) {
        next.salary = parsed.salary;
        filled.push("Salary");
      }
      if (parsed.jdNotes) {
        next.jdNotes = parsed.jdNotes;
        filled.push("JD Notes");
      }
      if (jdResult) {
        const matchedResume = resumes.find(
          (r) => r.id === jdResult.recommendedResumeId
        );
        next.fitScore = jdResult.fitScore;
        next.resumeId = jdResult.recommendedResumeId || prev.resumeId;
        next.resumeName = jdResult.recommendedResumeName || prev.resumeName;
        next.portfolioLink =
          matchedResume?.portfolioUrl || prev.portfolioLink;
        next.tier = jdResult.recommendedTier;
        filled.push(`Fit ${jdResult.fitScore}/5`);
      }
      return next;
    });
    setImportNotice(
      filled.length > 0
        ? `Extracted: ${filled.join(", ")}`
        : "Parsed text — review or edit fields below."
    );
  };

  const presentExtractedItems = (items: ParsedApplicationFields[]) => {
    if (items.length <= 1) {
      setBatchItems([]);
      if (items[0]) applyParsedFields(items[0]);
      return;
    }
    const mapped = items.map((fields, idx) => {
      const dup = findDuplicateApplication(
        {
          id: `batch-${idx}`,
          company: fields.company ?? "",
          position: fields.position ?? "",
          applicationUrl: fields.applicationUrl ?? "",
        },
        existingApplications
      );
      return {
        key: `${Date.now()}-${idx}`,
        selected: !dup,
        isDuplicate: Boolean(dup),
        fields,
      };
    });
    setBatchItems(mapped);
    setImportNotice(
      `Found ${mapped.length} jobs — select which ones to add below.`
    );
  };

  const handleExtractFromText = async (textOverride?: string) => {
    const target = (textOverride ?? quickText).trim();
    if (!target) return;
    setExtracting(true);
    setImportNotice("");
    try {
      const items = await parseMultipleApplications(target, {
        userFullName:
          activeResume?.fullName || masterProfile?.fullName || undefined,
      });
      presentExtractedItems(items);
    } finally {
      setExtracting(false);
    }
  };

  const handleScanScreenshots = async (files: (File | Blob)[]) => {
    if (files.length === 0) return;
    setExtracting(true);
    setOcrProgress(0);
    setImportNotice("");
    try {
      const allTextParts: string[] = [];
      for (let idx = 0; idx < files.length; idx += 1) {
        setOcrLabel(
          files.length > 1 ? `${idx + 1}/${files.length} ` : ""
        );
        const text = await extractTextFromScreenshot(files[idx], (pct) =>
          setOcrProgress(pct)
        );
        if (text.trim()) allTextParts.push(text.trim());
      }
      const combined = allTextParts.join("\n\n");
      if (!combined) {
        setImportNotice("No readable text found in screenshot(s).");
        return;
      }
      setQuickText(combined);
      const items = await parseMultipleApplications(combined, {
        userFullName:
          activeResume?.fullName || masterProfile?.fullName || undefined,
      });
      presentExtractedItems(items);
    } catch {
      setImportNotice(
        "Could not scan screenshot(s). Try clearer images or paste text directly."
      );
    } finally {
      setExtracting(false);
      setOcrProgress(null);
      setOcrLabel("");
    }
  };

  const handleAddBatchSelected = () => {
    if (!onSaveMany) return;
    const chosen = batchItems.filter(
      (b) => b.selected && (b.fields.company?.trim() || b.fields.position?.trim())
    );
    if (chosen.length === 0) return;
    const built: JobApplication[] = chosen.map((item, idx) => {
      const jdRes = item.fields.jdNotes
        ? analyzeJobDescription(item.fields.jdNotes, resumes)
        : null;
      const matchedResume = jdRes
        ? resumes.find((r) => r.id === jdRes.recommendedResumeId)
        : defaultResume;
      return {
        id: `app-${Date.now()}-${idx}`,
        company: item.fields.company?.trim() || "Imported Role",
        position: item.fields.position?.trim() || "Role",
        status: item.fields.status ?? form.status,
        tier: jdRes?.recommendedTier ?? form.tier,
        resumeId: matchedResume?.id ?? form.resumeId,
        resumeName: matchedResume?.name ?? form.resumeName,
        portfolioLink: matchedResume?.portfolioUrl ?? form.portfolioLink,
        source: item.fields.source ?? form.source,
        applicationUrl: item.fields.applicationUrl ?? "",
        dateApplied: today,
        followUpDate: item.fields.followUpDate ?? addDays(today, 5),
        contactPerson: item.fields.contactPerson ?? "",
        contactEmail: item.fields.contactEmail ?? "",
        salary: form.salary ?? "",
        jdNotes: item.fields.jdNotes ?? "",
        outreachNote: "",
        fitScore: jdRes?.fitScore,
      };
    });
    onSaveMany(built);
    onClose();
  };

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
          <div
            onPaste={(e) => {
              const items = Array.from(e.clipboardData?.items ?? []);
              const imgItem = items.find((it) => it.type.startsWith("image/"));
              if (imgItem) {
                const blob = imgItem.getAsFile();
                if (blob) {
                  e.preventDefault();
                  setQuickImportOpen(true);
                  void handleScanScreenshots([blob]);
                }
              }
            }}
            className="flex-1 space-y-4 overflow-y-auto p-6"
          >
            {/* Quick Import: Paste Text / Screenshot / URL */}
            <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3">
              <button
                type="button"
                onClick={() => setQuickImportOpen((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Quick Import (Paste Text or Screenshot)
                </span>
                {quickImportOpen ? (
                  <ChevronUp className="h-4 w-4 text-indigo-300" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-indigo-300" />
                )}
              </button>

              {quickImportOpen && (
                <div className="mt-3 space-y-2.5">
                  <input
                    ref={screenshotInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      if (files.length > 0) void handleScanScreenshots(files);
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                  <textarea
                    rows={3}
                    value={quickText}
                    onChange={(e) => setQuickText(e.target.value)}
                    placeholder="Paste job post, confirmation email, or press Ctrl+V / ⌘V with a screenshot..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={extracting || !quickText.trim()}
                      onClick={() => void handleExtractFromText()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {extracting && ocrProgress === null ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ClipboardPaste className="h-3.5 w-3.5" />
                      )}
                      Extract Details
                    </button>
                    <button
                      type="button"
                      disabled={extracting}
                      onClick={() => screenshotInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {ocrProgress !== null ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                          Scanning {ocrLabel}
                          {ocrProgress}%
                        </>
                      ) : (
                        <>
                          <ImageUp className="h-3.5 w-3.5 text-indigo-400" />
                          Scan Screenshot(s)
                        </>
                      )}
                    </button>
                    {(quickText.trim() || batchItems.length > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickText("");
                          setBatchItems([]);
                          setImportNotice("");
                        }}
                        className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                      >
                        Clear
                      </button>
                    )}
                    {importNotice && (
                      <span className="text-[11px] font-medium text-emerald-300">
                        {importNotice}
                      </span>
                    )}
                  </div>

                  {batchItems.length > 1 && (
                    <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-zinc-950/80 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-emerald-300">
                          Batch Import ({batchItems.filter((b) => b.selected).length}/
                          {batchItems.length} selected)
                        </span>
                        {onSaveMany && (
                          <button
                            type="button"
                            onClick={handleAddBatchSelected}
                            disabled={
                              batchItems.filter((b) => b.selected).length === 0
                            }
                            className="rounded-md bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                          >
                            Add {batchItems.filter((b) => b.selected).length}{" "}
                            Selected
                          </button>
                        )}
                      </div>
                      <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                        {batchItems.map((item, idx) => (
                          <div
                            key={item.key}
                            className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={(e) => {
                                setBatchItems((prev) =>
                                  prev.map((b, j) =>
                                    j === idx
                                      ? { ...b, selected: e.target.checked }
                                      : b
                                  )
                                );
                              }}
                              className="h-3.5 w-3.5 shrink-0 accent-indigo-500"
                            />
                            <input
                              value={item.fields.company ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBatchItems((prev) =>
                                  prev.map((b, j) =>
                                    j === idx
                                      ? {
                                          ...b,
                                          fields: { ...b.fields, company: val },
                                        }
                                      : b
                                  )
                                );
                              }}
                              placeholder="Company"
                              className="min-w-0 flex-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-100"
                            />
                            <input
                              value={item.fields.position ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBatchItems((prev) =>
                                  prev.map((b, j) =>
                                    j === idx
                                      ? {
                                          ...b,
                                          fields: { ...b.fields, position: val },
                                        }
                                      : b
                                  )
                                );
                              }}
                              placeholder="Position"
                              className="min-w-0 flex-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-100"
                            />
                            {item.isDuplicate && (
                              <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                                Dup
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 1-Click Browser Bookmarklet */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-indigo-500/20 pt-2.5 text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Bookmark className="h-3.5 w-3.5 text-indigo-400" />
                      <span>
                        1-Click Grab from LinkedIn/Naukri: drag{" "}
                        <a
                          ref={bookmarkletRef}
                          href="#bookmarklet"
                          onClick={(e) => e.preventDefault()}
                          className="inline-flex cursor-grab items-center rounded border border-indigo-500/40 bg-indigo-500/15 px-1.5 py-0.5 font-medium text-indigo-200 hover:bg-indigo-500/25"
                          title="Drag this button to your browser bookmarks bar"
                        >
                          Send to LadderX
                        </a>{" "}
                        to bookmarks bar
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(bookmarkletCode);
                          setCopiedBookmarklet(true);
                          setTimeout(() => setCopiedBookmarklet(false), 1800);
                        } catch {
                          // ignore clipboard errors
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-zinc-300 hover:bg-zinc-800"
                    >
                      {copiedBookmarklet ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Code
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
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
                <option value="Tier 2">Tier 2 (Moderate Fit)</option>
                <option value="Tier 3">Tier 3 (Stretch / Long-Shot)</option>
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
                Work Mode
              </label>
              <select
                value={form.workMode ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    workMode: (e.target.value || undefined) as
                      | WorkMode
                      | undefined,
                  })
                }
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Unspecified</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site (Office)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Location
              </label>
              <input
                type="text"
                value={form.location ?? ""}
                onChange={(e) =>
                  setForm({ ...form, location: e.target.value })
                }
                placeholder="e.g. Bengaluru, Mumbai, Remote (India)"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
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
              onChange={(e) => {
                const val = e.target.value;
                const hints = parseApplicationUrl(val);
                setForm((prev) => ({
                  ...prev,
                  applicationUrl: hints.applicationUrl || val,
                  source:
                    hints.source && hints.source !== "Other"
                      ? hints.source
                      : prev.source,
                  company: prev.company.trim()
                    ? prev.company
                    : hints.company || prev.company,
                  position: prev.position.trim()
                    ? prev.position
                    : hints.position || prev.position,
                }));
              }}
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
                {resumes.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const chosen =
                          resumes.find((r) => r.id === form.resumeId) ??
                          resumes[0];
                        if (!chosen) return;
                        const prep = buildInterviewPrepNotes({
                          resume: chosen,
                          masterProfile,
                          company: form.company,
                          role: form.position,
                          jdText: form.jdNotes,
                          salary: form.salary,
                        });
                        setForm((prev) => ({
                          ...prev,
                          outreachNote: prev.outreachNote.trim()
                            ? `${prev.outreachNote.trim()}\n\n${prep}`
                            : prep,
                        }));
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
                      title="Generate tailored 30s pitch, case studies, gap focus, and questions"
                    >
                      <Sparkles className="h-3 w-3" />
                      Interview Prep
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverStudioOpen(true)}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/25"
                      title="Open Cover Letter Studio pre-filled for this role"
                    >
                      <FileSignature className="h-3 w-3" />
                      Cover Letter
                    </button>
                  </>
                )}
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
            <input
              type="text"
              value={form.salary ?? ""}
              onChange={(e) => setForm({ ...form, salary: e.target.value })}
              placeholder="Compensation / Rate (e.g. $15–17/hr, $3,500/mo, ₹18–24 LPA, $140k/yr)"
              className="mt-2 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {form.statusHistory && form.statusHistory.length > 0 && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                Status Timeline
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                {form.statusHistory.map((h, i) => (
                  <span
                    key={`${h.status}-${h.date}-${i}`}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-zinc-300"
                  >
                    <strong className="text-indigo-300">{h.status}</strong>
                    <span className="text-zinc-500">{h.date}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {isNew &&
            (() => {
              const dup = findDuplicateApplication(form, existingApplications);
              if (!dup) return null;
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2 text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                    <span className="truncate">
                      Already logged: <strong>{dup.company}</strong> ·{" "}
                      {dup.position} ({dup.status} on {dup.dateApplied})
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {onMergeExisting && (
                      <button
                        type="button"
                        onClick={() => onMergeExisting(dup, form)}
                        className="rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-amber-400"
                      >
                        Merge &amp; Update
                      </button>
                    )}
                    {onSelectExisting && (
                      <button
                        type="button"
                        onClick={() => onSelectExisting(dup)}
                        className="rounded-md border border-amber-500/40 bg-amber-500/20 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/30"
                      >
                        Open Existing
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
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

      <AnimatePresence>
        {coverStudioOpen && (
          <CoverLetterModal
            resumes={resumes}
            masterProfile={masterProfile}
            initialResumeId={form.resumeId}
            initialCompany={form.company}
            initialRole={form.position}
            initialManager={form.contactPerson}
            initialJd={form.jdNotes}
            onClose={() => setCoverStudioOpen(false)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
