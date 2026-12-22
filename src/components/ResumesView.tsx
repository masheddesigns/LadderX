import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  FileSignature,
  FileUp,
  Gauge,
  Link2,
  Printer,
  Share2,
  Sparkles,
  Trash2,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { createBlankResume } from "../data/seed";
import {
  DEFAULT_SECTION_ORDER,
  type JobApplication,
  type ResumeDocument,
  type ResumeFont,
  type ResumeSectionId,
  type ResumeTemplate,
} from "../types";
import {
  auditRoleBullets,
  evaluateAtsScore,
  generateCoverLetter,
} from "../utils/atsScorer";
import { buildResumeMarketCoach } from "../utils/careerLadder";
import { extractTextFromFile, parseResumeText } from "../utils/resumeParser";
import { ResumePreview } from "./ResumePreview";
import { ShareResumeModal } from "./ShareResumeModal";
import { CoverLetterModal } from "./CoverLetterModal";

interface ResumesViewProps {
  resumes: ResumeDocument[];
  applications?: JobApplication[];
  onSaveResume: (resume: ResumeDocument) => void;
  onDeleteResume: (id: string) => void;
}

const ACCENT_PRESETS = [
  { label: "Blue", hex: "#1d4ed8" },
  { label: "Indigo", hex: "#3b76e8" },
  { label: "Slate", hex: "#334155" },
  { label: "Emerald", hex: "#047857" },
];

const SECTION_LABELS: Record<ResumeSectionId, string> = {
  summary: "Summary",
  skills: "Core Skills",
  languages: "Languages",
  experience: "Work Experience",
  projects: "Projects",
  education: "Education",
  certifications: "Certifications",
};

function LabeledField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="block text-[10px] font-medium tracking-wide text-zinc-400">
        {label}
      </span>
      {children}
    </label>
  );
}

interface SelectionSnapshot {
  start: number;
  end: number;
  text: string;
}

function InlineLinkAdder({
  defaultLabel = "Live site",
  getTarget,
  externalOpen,
  onExternalOpenHandled,
  onInsert,
}: {
  defaultLabel?: string;
  getTarget?: () => HTMLTextAreaElement | HTMLInputElement | null;
  externalOpen?: boolean;
  onExternalOpenHandled?: () => void;
  onInsert: (
    markdownLink: string,
    selection?: SelectionSnapshot | null
  ) => void;
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(defaultLabel);
  const [url, setUrl] = useState("");
  const [selection, setSelection] = useState<SelectionSnapshot | null>(null);

  const openWithSelection = () => {
    const el = getTarget?.();
    if (el && el.selectionEnd !== null && el.selectionStart !== null) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      if (end > start) {
        const selected = el.value.slice(start, end).trim();
        if (selected) {
          setSelection({ start, end, text: selected });
          setLabel(selected);
          setOpen(true);
          return;
        }
      }
    }
    setSelection(null);
    setLabel(defaultLabel);
    setOpen(true);
  };

  if (externalOpen && !open) {
    setTimeout(() => {
      openWithSelection();
      onExternalOpenHandled?.();
    }, 0);
  }

  if (!open) {
    return (
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={openWithSelection}
        className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] text-indigo-300 hover:border-indigo-500/40 hover:bg-indigo-500/10"
        title="Select text & click (or press ⌘K) to turn it into a link"
      >
        <Link2 className="h-3 w-3" />
        Link Selection (⌘K)
      </button>
    );
  }

  const handleAdd = () => {
    const cleanUrl = url.trim();
    if (!cleanUrl) return;
    const normalized =
      cleanUrl.startsWith("http") || cleanUrl.startsWith("mailto:")
        ? cleanUrl
        : `https://${cleanUrl}`;
    onInsert(`[${label.trim() || defaultLabel}](${normalized})`, selection);
    setUrl("");
    setSelection(null);
    setOpen(false);
  };

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 p-2">
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="Link text"
        className="w-28 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-100 focus:border-indigo-500 focus:outline-none"
      />
      <input
        autoFocus
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleAdd();
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder="https://..."
        className="min-w-[140px] flex-1 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-100 focus:border-indigo-500 focus:outline-none"
      />
      <button
        type="button"
        onClick={handleAdd}
        className="rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500"
      >
        {selection ? "Turn into Link" : "Insert"}
      </button>
      <button
        type="button"
        onClick={() => {
          setSelection(null);
          setOpen(false);
        }}
        className="rounded px-1.5 py-1 text-[11px] text-zinc-400 hover:text-zinc-200"
      >
        Cancel
      </button>
    </div>
  );
}

export function ResumesView({
  resumes,
  applications = [],
  onSaveResume,
  onDeleteResume,
}: ResumesViewProps) {
  const [selectedId, setSelectedId] = useState<string>(resumes[0]?.id ?? "");
  const [importing, setImporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [importError, setImportError] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [zoom, setZoom] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<string>("header");
  const [mobilePane, setMobilePane] = useState<"edit" | "preview">("edit");
  const [atsOpen, setAtsOpen] = useState(false);
  const [targetJd, setTargetJd] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [copiedCover, setCopiedCover] = useState(false);
  const [linkTriggerKey, setLinkTriggerKey] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [coverLetterStudioOpen, setCoverLetterStudioOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const savedTimerRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<
    Record<string, HTMLTextAreaElement | HTMLInputElement | null>
  >({});

  const applySelectionOrAppend = (
    raw: string,
    mdLink: string,
    sel?: SelectionSnapshot | null,
    fallbackSep = " · "
  ) => {
    if (sel && sel.end > sel.start) {
      return `${raw.slice(0, sel.start)}${mdLink}${raw.slice(sel.end)}`;
    }
    return raw.trim() ? `${raw.trim()}${fallbackSep}${mdLink}` : mdLink;
  };

  const active =
    resumes.find((r) => r.id === selectedId) ?? resumes[0] ?? null;

  const atsEval = active ? evaluateAtsScore(active, targetJd) : null;
  const marketCoach = active ? buildResumeMarketCoach(active, applications) : null;

  const updateActive = (patch: Partial<ResumeDocument>) => {
    if (!active) return;
    onSaveResume({
      ...active,
      ...patch,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setJustSaved(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setJustSaved(false);
      savedTimerRef.current = null;
    }, 1600);
  };

  const handleCreate = () => {
    const created = createBlankResume(`Resume ${resumes.length + 1}`);
    onSaveResume(created);
    setSelectedId(created.id);
  };

  const handleDuplicate = () => {
    if (!active) return;
    const copy: ResumeDocument = {
      ...structuredClone(active),
      id: `res-${Date.now()}`,
      name: `${active.name} (Copy)`,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    onSaveResume(copy);
    setSelectedId(copy.id);
  };

  const handleImportResumeFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportError("");
    try {
      const { text: rawText, urls } = await extractTextFromFile(file);
      if (!rawText.trim()) {
        setImportError(
          "Could not extract text from this file (it may be a scanned image PDF). Try Paste Text instead."
        );
      } else {
        const baseName = file.name.replace(/\.(pdf|docx|txt|md)$/i, "");
        const parsed = parseResumeText(
          rawText,
          baseName || "Imported Resume",
          urls
        );
        onSaveResume(parsed);
        setSelectedId(parsed.id);
      }
    } catch {
      setImportError(
        "Failed to read this file. Try a .pdf, .docx, .txt, or Paste Text."
      );
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  const handleParsePasted = () => {
    if (!pastedText.trim()) return;
    const parsed = parseResumeText(
      pastedText,
      `Imported Resume ${resumes.length + 1}`
    );
    onSaveResume(parsed);
    setSelectedId(parsed.id);
    setPastedText("");
    setPasteOpen(false);
  };

  const handleDownloadPdf = async () => {
    if (!active) return;
    setExportingPdf(true);
    try {
      const { downloadResumePdf } = await import("../utils/pdfExport");
      await downloadResumePdf(active);
    } finally {
      setExportingPdf(false);
    }
  };

  const moveSection = (id: string, dir: -1 | 1) => {
    if (!active) return;
    const order = [...(active.sectionOrder ?? DEFAULT_SECTION_ORDER)];
    const idx = order.indexOf(id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= order.length) return;
    [order[idx], order[nextIdx]] = [order[nextIdx], order[idx]];
    updateActive({ sectionOrder: order });
  };

  const toggleSectionHidden = (id: string) => {
    if (!active) return;
    const hidden = new Set(active.hiddenSections ?? []);
    if (hidden.has(id)) hidden.delete(id);
    else hidden.add(id);
    updateActive({ hiddenSections: [...hidden] });
  };

  const handleAddCustomSection = (
    title = "Awards & Activities",
    initialItems: string[] = [""]
  ) => {
    if (!active) return;
    const id = `custom-${Date.now()}`;
    const nextCustom = [
      ...(active.customSections ?? []),
      { id, title, items: initialItems },
    ];
    const nextOrder = [...(active.sectionOrder ?? DEFAULT_SECTION_ORDER), id];
    updateActive({ customSections: nextCustom, sectionOrder: nextOrder });
    setOpenAccordion("custom");
  };

  if (!active) {
    return (
      <div className="space-y-4">
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,.txt,.md"
          onChange={handleImportResumeFile}
          className="hidden"
        />
        <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/50 p-10 text-center">
          <h2 className="text-base font-semibold text-zinc-100">
            Create or Import Your Resume
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-zinc-400">
            Import an existing PDF/DOCX resume to extract your details &amp;
            links automatically, or start fresh with an ATS-friendly template.
          </p>
          {importError && (
            <p className="mt-3 text-xs text-rose-300">{importError}</p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <FileUp className="h-4 w-4" />
              {importing ? "Reading..." : "Import Old Resume (.pdf / .docx)"}
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
            >
              <ClipboardPaste className="h-4 w-4" />
              Paste Resume Text
            </button>
            <button
              type="button"
              onClick={handleCreate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-700"
            >
              <FilePlus2 className="h-4 w-4" />
              Start Blank
            </button>
          </div>
        </div>

        {pasteOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-100">
                  Paste Old Resume Text
                </h3>
                <button
                  type="button"
                  onClick={() => setPasteOpen(false)}
                  className="rounded p-1 text-zinc-400 hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <textarea
                rows={10}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste your resume text from Google Docs, Word, or PDF..."
                className="mt-3 w-full rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPasteOpen(false)}
                  className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleParsePasted}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Extract &amp; Create Resume
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const sectionOrder = active.sectionOrder ?? DEFAULT_SECTION_ORDER;
  const hiddenSet = new Set(active.hiddenSections ?? []);

  const moveArrayItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= arr.length) return arr;
    const copy = [...arr];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    return copy;
  };

  const AccordionHeader = ({
    id,
    title,
    sectionId,
  }: {
    id: string;
    title: string;
    sectionId?: ResumeSectionId;
  }) => {
    const isOpen = openAccordion === id;
    const orderIdx = sectionId ? sectionOrder.indexOf(sectionId) : -1;
    const isHidden = sectionId ? hiddenSet.has(sectionId) : false;

    return (
      <div className="flex w-full items-center justify-between gap-2 py-2.5">
        <button
          type="button"
          onClick={() => setOpenAccordion(isOpen ? "" : id)}
          className="flex flex-1 items-center gap-2 text-left text-xs font-semibold uppercase tracking-wide text-zinc-200 hover:text-white"
        >
          {isOpen ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
          )}
          <span className={isHidden ? "text-zinc-500 line-through" : ""}>
            {title}
          </span>
        </button>

        {sectionId && orderIdx >= 0 && (
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              disabled={orderIdx === 0}
              onClick={() => moveSection(sectionId, -1)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
              title="Move section up"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={orderIdx === sectionOrder.length - 1}
              onClick={() => moveSection(sectionId, 1)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
              title="Move section down"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleSectionHidden(sectionId)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-800"
              title={isHidden ? "Show section" : "Hide section"}
            >
              {isHidden ? (
                <EyeOff className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Eye className="h-3.5 w-3.5 text-emerald-400" />
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileRef}
        type="file"
        accept=".pdf,.docx,.txt,.md"
        onChange={handleImportResumeFile}
        className="hidden"
      />

      {importError && (
        <div className="no-print rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
          {importError}
        </div>
      )}

      {/* Toolbar */}
      <div className="no-print flex flex-col gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex items-center gap-2">
            <select
              value={active.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-100 focus:border-indigo-500 focus:outline-none sm:min-h-0 sm:flex-none"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <motion.span
              key={justSaved ? "saved-flash" : "saved-idle"}
              initial={justSaved ? { scale: 0.92, opacity: 0.7 } : false}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.2 }}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                justSaved
                  ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                  : "border-zinc-800 bg-zinc-950 text-zinc-400"
              }`}
            >
              <CheckCircle2
                className={`h-3 w-3 ${
                  justSaved ? "text-emerald-300" : "text-emerald-400/70"
                }`}
              />
              {justSaved ? "Saved" : "Auto-saved"}
            </motion.span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50"
            >
              <FileUp className="h-3.5 w-3.5" />
              {importing ? "Reading..." : "Import PDF/DOCX"}
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen(true)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-700"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste
            </button>
            <button
              type="button"
              onClick={handleCreate}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-700"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              New
            </button>
            <button
              type="button"
              onClick={handleDuplicate}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-700"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${active.name}"?`)) {
                  const next = resumes.find((r) => r.id !== active.id);
                  onDeleteResume(active.id);
                  if (next) setSelectedId(next.id);
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20"
              title="Delete resume"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {atsEval && (
            <button
              type="button"
              onClick={() => setAtsOpen((v) => !v)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition sm:min-h-0 ${
                atsEval.overallScore >= 85
                  ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                  : atsEval.overallScore >= 65
                    ? "border-amber-500/30 bg-amber-500/15 text-amber-300"
                    : "border-rose-500/30 bg-rose-500/15 text-rose-300"
              }`}
              title="Toggle ATS Rating & JD Matcher"
            >
              <Gauge className="h-3.5 w-3.5" />
              ATS {atsEval.overallScore}/100
            </button>
          )}
          <button
            type="button"
            onClick={() => setCoverLetterStudioOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25 sm:min-h-0"
            title="Open Cover Letter Studio"
          >
            <FileSignature className="h-3.5 w-3.5" />
            Cover Letter
          </button>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 sm:min-h-0"
            title="Share read-only resume link or HR intro pack"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share HR
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 sm:inline-flex sm:min-h-0"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50 sm:min-h-0 sm:flex-none"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            {exportingPdf ? "Generating..." : "Download PDF"}
          </button>
        </div>
      </div>

      {/* ATS Rating & JD Matcher Panel (Resume-Matcher + ATSResume) */}
      <AnimatePresence>
      {atsOpen && atsEval && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="no-print grid grid-cols-1 gap-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 lg:grid-cols-12"
        >
          <div className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                  <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44">
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      className="text-zinc-800"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={113.1}
                      strokeDashoffset={
                        113.1 - (113.1 * atsEval.overallScore) / 100
                      }
                      className={
                        atsEval.overallScore >= 85
                          ? "text-emerald-400"
                          : atsEval.overallScore >= 65
                            ? "text-amber-400"
                            : "text-rose-400"
                      }
                    />
                  </svg>
                  <span className="absolute text-xs font-bold tabular-nums text-zinc-100">
                    {atsEval.overallScore}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-zinc-100">
                      ATS Score
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        atsEval.overallScore >= 85
                          ? "bg-emerald-500/15 text-emerald-300"
                          : atsEval.overallScore >= 65
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {atsEval.grade}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Live audit of structure, metrics &amp; parsing safety
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAtsOpen(false)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1.5 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-2">
              {atsEval.sectionScores.map((s) => {
                const pct = Math.round((s.score / s.max) * 100);
                return (
                  <div key={s.label} className="space-y-1 text-center">
                    <div className="truncate text-[9px] text-zinc-400">
                      {s.label}
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full ${
                          pct >= 80
                            ? "bg-emerald-400"
                            : pct >= 55
                              ? "bg-amber-400"
                              : "bg-rose-400"
                        }`}
                      />
                    </div>
                    <div className="text-[10px] font-semibold tabular-nums text-zinc-200">
                      {s.score}/{s.max}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="space-y-2">
              {atsEval.checks.map((chk) => (
                <div
                  key={chk.label}
                  className="flex items-start gap-2 rounded-lg bg-zinc-950/60 px-3 py-2 text-xs"
                >
                  {chk.passed ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  )}
                  <div>
                    <div className="font-medium text-zinc-200">{chk.label}</div>
                    <div className="text-[11px] text-zinc-400">{chk.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-200">
                Match Against Target Job Description (Optional)
              </label>
              {atsEval.jdMatchScore !== null && (
                <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
                  JD Keyword Match: {atsEval.jdMatchScore}%
                </span>
              )}
            </div>
            <textarea
              rows={3}
              value={targetJd}
              onChange={(e) => setTargetJd(e.target.value)}
              placeholder="Paste a Job Description here to see matched/missing keywords and generate a tailored cover letter..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
            {atsEval.jdMatchScore !== null && (
              <div className="space-y-2 text-xs">
                {atsEval.matchedKeywords.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-zinc-400">Matched:</span>
                    {atsEval.matchedKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] text-emerald-300"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
                {atsEval.missingKeywords.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-zinc-400">Missing:</span>
                    {atsEval.missingKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] text-amber-300"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const draft = generateCoverLetter(active, targetJd);
                  setCoverLetter(draft);
                }}
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
              >
                Generate Tailored Cover Letter
              </button>
              {coverLetter && (
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(coverLetter);
                    setCopiedCover(true);
                    setTimeout(() => setCopiedCover(false), 1800);
                  }}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  {copiedCover ? "Copied!" : "Copy Cover Letter"}
                </button>
              )}
            </div>
            {coverLetter && (
              <textarea
                rows={4}
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
              />
            )}
          </div>

          {marketCoach && (
            <div className="space-y-3 border-t border-zinc-800 pt-4 lg:col-span-12">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-100">
                    Where to Improve &amp; Gain Recognition
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Tailored from your resume + {marketCoach.jdCount} saved job
                    description{marketCoach.jdCount === 1 ? "" : "s"}
                  </p>
                </div>
                {marketCoach.missingKeywords.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-medium text-amber-300">
                      Add from JDs:
                    </span>
                    {marketCoach.missingKeywords.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => {
                          const formatted =
                            kw.charAt(0).toUpperCase() + kw.slice(1);
                          const nextSkills =
                            active.skills.length > 0
                              ? active.skills.map((grp, i) =>
                                  i === 0
                                    ? {
                                        ...grp,
                                        items: grp.items.trim()
                                          ? `${grp.items.trim()}, ${formatted}`
                                          : formatted,
                                      }
                                    : grp
                                )
                              : [
                                  {
                                    id: `sk-${Date.now()}`,
                                    label: "Core Skills",
                                    items: formatted,
                                  },
                                ];
                          updateActive({ skills: nextSkills });
                        }}
                        className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300 hover:bg-amber-500/20"
                        title={`Add "${kw}" to Core Skills`}
                      >
                        + {kw}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {marketCoach.sectionAdvice.map((item) => (
                  <div
                    key={item.section}
                    className={`rounded-lg border p-2.5 text-[11px] ${
                      item.status === "strong"
                        ? "border-emerald-500/25 bg-emerald-500/5"
                        : "border-amber-500/25 bg-amber-500/5"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-zinc-100">
                      {item.status === "strong" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      )}
                      <span className="truncate">{item.section}</span>
                    </div>
                    <p className="mt-1 leading-relaxed text-zinc-300/90">
                      {item.suggestion}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-indigo-500/25 bg-gradient-to-r from-indigo-500/10 via-zinc-950/60 to-emerald-500/5 p-3.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  How to Gain Recognition &amp; Stand Out
                </div>
                <ul className="mt-2 space-y-1.5 text-[11px] text-zinc-200">
                  {marketCoach.recognitionTips.map((tip) => (
                    <li key={tip} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </motion.div>
      )}
      </AnimatePresence>

      {/* Mobile Edit / Preview Switcher (Sticky for instant switching) */}
      <div className="no-print sticky top-[61px] z-20 grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-zinc-900/90 p-1 shadow-md backdrop-blur-md lg:hidden">
        {(
          [
            { id: "edit", label: "Edit Resume" },
            { id: "preview", label: `A4 Preview (${pageCount})` },
          ] as const
        ).map(({ id, label }) => {
          const isSelected = mobilePane === id;
          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => setMobilePane(id)}
              className={`relative rounded-lg py-2 text-xs font-medium transition-colors ${
                isSelected ? "text-white" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="mobile-resume-pane"
                  transition={{ type: "spring", stiffness: 460, damping: 34 }}
                  className="absolute inset-0 rounded-lg bg-indigo-600"
                />
              )}
              <span className="relative z-10">{label}</span>
            </motion.button>
          );
        })}
      </div>

      {/* Editor + Live Preview */}
      <div className="print-block grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Collapsible Accordion Editor */}
        <div
          className={`no-print divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 sm:px-5 lg:col-span-5 lg:block lg:self-start ${
            mobilePane === "edit" ? "block" : "hidden"
          }`}
        >
          <div className="pb-3 pt-1">
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Variant Name
            </label>
            <input
              value={active.name}
              onChange={(e) => updateActive({ name: e.target.value })}
              placeholder="e.g. Enterprise & Systems Variant"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Layout & Style (Reactive Resume style) */}
          <div>
            <AccordionHeader id="layout" title="Template, Font & Sections" />
            {openAccordion === "layout" && (
              <div className="space-y-3 pb-4">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Template
                    </label>
                    <select
                      value={active.template ?? "classic"}
                      onChange={(e) =>
                        updateActive({
                          template: e.target.value as ResumeTemplate,
                        })
                      }
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                    >
                      <option value="classic">Google Docs Classic</option>
                      <option value="openresume">OpenResume (Top Bar)</option>
                      <option value="modern">Modern Accent (Reactive)</option>
                      <option value="rendercv">RenderCV (Centered)</option>
                      <option value="sidebar">Two-Column Sidebar</option>
                      <option value="compact">Compact 1-Page</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Font Family
                    </label>
                    <select
                      value={active.font ?? "sans"}
                      onChange={(e) =>
                        updateActive({ font: e.target.value as ResumeFont })
                      }
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                    >
                      <option value="sans">Sans-Serif (Clean)</option>
                      <option value="serif">Serif (Editorial)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] text-zinc-400">
                    Link &amp; Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    {ACCENT_PRESETS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => updateActive({ accentColor: c.hex })}
                        className={`h-6 w-6 rounded-full border-2 transition ${
                          (active.accentColor || "#1d4ed8") === c.hex
                            ? "border-white scale-110"
                            : "border-transparent opacity-70 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={c.label}
                      />
                    ))}
                  </div>
                </div>

                {/* Typography & Page Margin Configuration */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Font ({active.config?.fontSize ?? 11.25}px)
                    </label>
                    <input
                      type="range"
                      min={9.5}
                      max={12.5}
                      step={0.25}
                      value={active.config?.fontSize ?? 11.25}
                      onChange={(e) =>
                        updateActive({
                          config: {
                            ...active.config,
                            fontSize: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Spacing ({active.config?.lineHeight ?? 1.45})
                    </label>
                    <input
                      type="range"
                      min={1.25}
                      max={1.65}
                      step={0.05}
                      value={active.config?.lineHeight ?? 1.45}
                      onChange={(e) =>
                        updateActive({
                          config: {
                            ...active.config,
                            lineHeight: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Margin ({active.config?.marginMm ?? 14}mm)
                    </label>
                    <input
                      type="range"
                      min={9}
                      max={20}
                      step={1}
                      value={active.config?.marginMm ?? 14}
                      onChange={(e) =>
                        updateActive({
                          config: {
                            ...active.config,
                            marginMm: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-indigo-500"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={active.config?.boldLeadIn ?? true}
                    onChange={(e) =>
                      updateActive({
                        config: {
                          ...active.config,
                          boldLeadIn: e.target.checked,
                        },
                      })
                    }
                    className="rounded border-zinc-700 accent-indigo-500"
                  />
                  Bold bullet lead-in before “·”
                </label>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-[11px] text-zinc-400">
                      Section Order, Titles &amp; Visibility
                    </label>
                    <button
                      type="button"
                      onClick={() => handleAddCustomSection()}
                      className="text-[11px] text-indigo-400 hover:text-indigo-300"
                    >
                      + Custom Section
                    </button>
                  </div>
                  <div className="space-y-1">
                    {sectionOrder.map((secId, idx) => {
                      const isHidden = hiddenSet.has(secId);
                      const customSec = (active.customSections ?? []).find(
                        (c) => c.id === secId
                      );
                      const displayTitle = customSec
                        ? customSec.title
                        : active.sectionTitles?.[secId as ResumeSectionId] ??
                          SECTION_LABELS[secId as ResumeSectionId] ??
                          secId;
                      return (
                        <div
                          key={secId}
                          className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950/70 px-2.5 py-1 text-xs"
                        >
                          <input
                            value={displayTitle}
                            onChange={(e) => {
                              if (customSec) {
                                updateActive({
                                  customSections: (
                                    active.customSections ?? []
                                  ).map((c) =>
                                    c.id === secId
                                      ? { ...c, title: e.target.value }
                                      : c
                                  ),
                                });
                              } else {
                                updateActive({
                                  sectionTitles: {
                                    ...active.sectionTitles,
                                    [secId]: e.target.value,
                                  },
                                });
                              }
                            }}
                            className={`min-w-0 flex-1 bg-transparent text-xs focus:outline-none ${
                              isHidden
                                ? "text-zinc-500 line-through"
                                : "text-zinc-200"
                            }`}
                          />
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveSection(secId, -1)}
                              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === sectionOrder.length - 1}
                              onClick={() => moveSection(secId, 1)}
                              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSectionHidden(secId)}
                              className="rounded p-1 text-zinc-400 hover:bg-zinc-800"
                              title={isHidden ? "Show section" : "Hide section"}
                            >
                              {isHidden ? (
                                <EyeOff className="h-3 w-3 text-rose-400" />
                              ) : (
                                <Eye className="h-3 w-3 text-emerald-400" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Header */}
          <div>
            <AccordionHeader id="header" title="Header & Contact Links" />
            {openAccordion === "header" && (
              <div className="grid grid-cols-1 gap-2.5 pb-4 sm:grid-cols-2">
                <LabeledField label="Full Name">
                  <input
                    value={active.fullName}
                    onChange={(e) => updateActive({ fullName: e.target.value })}
                    placeholder="Full Name"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </LabeledField>
                <LabeledField label="Role Headline">
                  <input
                    value={active.headline}
                    onChange={(e) => updateActive({ headline: e.target.value })}
                    placeholder="Role Headline"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </LabeledField>
                <LabeledField label="Location">
                  <input
                    value={active.location}
                    onChange={(e) => updateActive({ location: e.target.value })}
                    placeholder="City, Country"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </LabeledField>
                <LabeledField label="Phone">
                  <input
                    value={active.phone}
                    onChange={(e) => updateActive({ phone: e.target.value })}
                    placeholder="Phone"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </LabeledField>
                <LabeledField label="Email">
                  <input
                    value={active.email}
                    onChange={(e) => updateActive({ email: e.target.value })}
                    placeholder="Email"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </LabeledField>
                <LabeledField label="Portfolio URL">
                  <input
                    value={active.portfolioUrl}
                    onChange={(e) =>
                      updateActive({ portfolioUrl: e.target.value })
                    }
                    placeholder="https://..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </LabeledField>
                <LabeledField label="LinkedIn URL">
                  <input
                    value={active.linkedinUrl}
                    onChange={(e) =>
                      updateActive({ linkedinUrl: e.target.value })
                    }
                    placeholder="https://linkedin.com/in/..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </LabeledField>
                <LabeledField label="GitHub URL">
                  <input
                    value={active.githubUrl}
                    onChange={(e) => updateActive({ githubUrl: e.target.value })}
                    placeholder="https://github.com/..."
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                </LabeledField>
              </div>
            )}
          </div>

          {/* Summary */}
          <div>
            <AccordionHeader id="summary" title="Summary" sectionId="summary" />
            {openAccordion === "summary" && (
              <div className="space-y-2 pb-4">
                <textarea
                  rows={4}
                  value={active.summary}
                  onChange={(e) => updateActive({ summary: e.target.value })}
                  placeholder="Concise 2-3 sentence summary tailored to this track..."
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                />
                {active.summary && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => updateActive({ summary: "" })}
                      className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear Summary
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Core Skills */}
          <div>
            <AccordionHeader
              id="skills"
              title={`Core Skills (${active.skills.length})`}
              sectionId="skills"
            />
            {openAccordion === "skills" && (
              <div className="space-y-2.5 pb-4">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateActive({
                        skills: [
                          ...active.skills,
                          { id: `sk-${Date.now()}`, label: "", items: "" },
                        ],
                      })
                    }
                    className="text-[11px] text-indigo-400 hover:text-indigo-300"
                  >
                    + Add Skill Row
                  </button>
                </div>
                {active.skills.map((sk, i) => (
                  <div
                    key={sk.id}
                    className="space-y-1.5 rounded-lg bg-zinc-950/60 p-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        value={sk.label}
                        onChange={(e) => {
                          const next = [...active.skills];
                          next[i] = { ...sk, label: e.target.value };
                          updateActive({ skills: next });
                        }}
                        placeholder="Category (e.g. Product Design)"
                        className="flex-1 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={i === 0}
                        onClick={() =>
                          updateActive({
                            skills: moveArrayItem(active.skills, i, -1),
                          })
                        }
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        title="Move up"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={i === active.skills.length - 1}
                        onClick={() =>
                          updateActive({
                            skills: moveArrayItem(active.skills, i, 1),
                          })
                        }
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        title="Move down"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateActive({
                            skills: active.skills.filter(
                              (s) => s.id !== sk.id
                            ),
                          })
                        }
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                        title="Delete skill row"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <input
                      value={sk.items}
                      onChange={(e) => {
                        const next = [...active.skills];
                        next[i] = { ...sk, items: e.target.value };
                        updateActive({ skills: next });
                      }}
                      placeholder="Comma-separated skills..."
                      className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Languages */}
          <div>
            <AccordionHeader
              id="languages"
              title="Languages"
              sectionId="languages"
            />
            {openAccordion === "languages" && (
              <div className="space-y-2 pb-4">
                <div className="flex items-center gap-2">
                  <input
                    value={active.languages}
                    onChange={(e) =>
                      updateActive({ languages: e.target.value })
                    }
                    placeholder="e.g. English (Full Professional), Hindi (Native)"
                    className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                  />
                  {active.languages && (
                    <button
                      type="button"
                      onClick={() => updateActive({ languages: "" })}
                      className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                      title="Clear languages"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Work Experience */}
          <div>
            <AccordionHeader
              id="experience"
              title={`Work Experience (${active.experience.length})`}
              sectionId="experience"
            />
            {openAccordion === "experience" && (
              <div className="space-y-3 pb-4">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] text-zinc-500">
                    Tip: Use [Label](https://...) for inline links
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateActive({
                        experience: [
                          ...active.experience,
                          {
                            id: `exp-${Date.now()}`,
                            company: "",
                            location: "",
                            role: "",
                            period: "",
                            subtitle: "",
                            bullets: [""],
                          },
                        ],
                      })
                    }
                    className="text-[11px] text-indigo-400 hover:text-indigo-300"
                  >
                    + Add Role
                  </button>
                </div>
                {active.experience.map((exp, i) => (
                  <div
                    key={exp.id}
                    className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-zinc-400">
                        Role {i + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={i === 0}
                          onClick={() =>
                            updateActive({
                              experience: moveArrayItem(
                                active.experience,
                                i,
                                -1
                              ),
                            })
                          }
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                          title="Move role up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={i === active.experience.length - 1}
                          onClick={() =>
                            updateActive({
                              experience: moveArrayItem(
                                active.experience,
                                i,
                                1
                              ),
                            })
                          }
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                          title="Move role down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActive({
                              experience: active.experience.filter(
                                (item) => item.id !== exp.id
                              ),
                            })
                          }
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                          title="Delete role"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <LabeledField label="Company">
                        <input
                          value={exp.company}
                          onChange={(e) => {
                            const next = [...active.experience];
                            next[i] = { ...exp, company: e.target.value };
                            updateActive({ experience: next });
                          }}
                          placeholder="Company"
                          className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                        />
                      </LabeledField>
                      <LabeledField label="Location">
                        <input
                          value={exp.location}
                          onChange={(e) => {
                            const next = [...active.experience];
                            next[i] = { ...exp, location: e.target.value };
                            updateActive({ experience: next });
                          }}
                          placeholder="Location"
                          className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                        />
                      </LabeledField>
                      <LabeledField label="Job Title">
                        <input
                          value={exp.role}
                          onChange={(e) => {
                            const next = [...active.experience];
                            next[i] = { ...exp, role: e.target.value };
                            updateActive({ experience: next });
                          }}
                          placeholder="Job Title"
                          className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                        />
                      </LabeledField>
                      <LabeledField label="Period">
                        <input
                          value={exp.period}
                          onChange={(e) => {
                            const next = [...active.experience];
                            next[i] = { ...exp, period: e.target.value };
                            updateActive({ experience: next });
                          }}
                          placeholder="e.g. Jul 2022 – Present"
                          className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                        />
                      </LabeledField>
                    </div>
                    <LabeledField label="Scope Summary (Optional)">
                      <input
                        value={exp.subtitle}
                        onChange={(e) => {
                          const next = [...active.experience];
                          next[i] = { ...exp, subtitle: e.target.value };
                          updateActive({ experience: next });
                        }}
                        placeholder="Optional 1-line scope summary"
                        className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                      />
                    </LabeledField>
                    <LabeledField label="Bullets (1 per line)">
                    <textarea
                      ref={(el) => {
                        fieldRefs.current[`exp-${exp.id}`] = el;
                      }}
                      rows={4}
                      value={exp.bullets.join("\n")}
                      onChange={(e) => {
                        const next = [...active.experience];
                        next[i] = {
                          ...exp,
                          bullets: e.target.value.split("\n"),
                        };
                        updateActive({ experience: next });
                      }}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                          e.preventDefault();
                          setLinkTriggerKey(`exp-${exp.id}`);
                        }
                      }}
                      placeholder="One bullet per line... (select text + ⌘K to link)"
                      className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                    />
                    </LabeledField>
                    {(() => {
                      const audit = auditRoleBullets(exp.bullets);
                      const nonEmpty = exp.bullets.filter((b) => b.trim()).length;
                      if (nonEmpty === 0) return null;
                      const hints: string[] = [];
                      if (audit.passiveCount > 0) {
                        hints.push(
                          `${audit.passiveCount} passive opener (replace "Responsible for")`
                        );
                      } else if (audit.missingActionOpener > 0) {
                        hints.push(
                          `${audit.missingActionOpener} bullet(s) don't start with an action verb`
                        );
                      }
                      if (audit.missingMetricCount === nonEmpty) {
                        hints.push("Add numbers (%, $, users) to show impact");
                      }
                      if (audit.tooLongCount > 0) {
                        hints.push(`${audit.tooLongCount} bullet >40 words`);
                      }
                      if (hints.length === 0) {
                        return (
                          <div className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Strong bullets (action verbs + metrics)
                          </div>
                        );
                      }
                      return (
                        <div className="flex flex-wrap gap-1.5">
                          {hints.map((h) => (
                            <span
                              key={h}
                              className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300"
                            >
                              {h}
                            </span>
                          ))}
                        </div>
                      );
                    })()}
                    <div className="flex justify-end">
                      <InlineLinkAdder
                        defaultLabel="Live site"
                        getTarget={() => fieldRefs.current[`exp-${exp.id}`] ?? null}
                        externalOpen={linkTriggerKey === `exp-${exp.id}`}
                        onExternalOpenHandled={() => setLinkTriggerKey(null)}
                        onInsert={(mdLink, sel) => {
                          const next = [...active.experience];
                          const joined = exp.bullets.join("\n");
                          const updated = applySelectionOrAppend(
                            joined,
                            mdLink,
                            sel,
                            " · "
                          );
                          next[i] = { ...exp, bullets: updated.split("\n") };
                          updateActive({ experience: next });
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Projects */}
          <div>
            <AccordionHeader
              id="projects"
              title={`Projects (${active.projects.length})`}
              sectionId="projects"
            />
            {openAccordion === "projects" && (
              <div className="space-y-3 pb-4">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateActive({
                        projects: [
                          ...active.projects,
                          {
                            id: `proj-${Date.now()}`,
                            name: "",
                            description: "",
                            linkLabel: "Live site",
                            linkUrl: "",
                          },
                        ],
                      })
                    }
                    className="text-[11px] text-indigo-400 hover:text-indigo-300"
                  >
                    + Add Project
                  </button>
                </div>
                {active.projects.map((proj, i) => (
                  <div
                    key={proj.id}
                    className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        value={proj.name}
                        onChange={(e) => {
                          const next = [...active.projects];
                          next[i] = { ...proj, name: e.target.value };
                          updateActive({ projects: next });
                        }}
                        placeholder="Project Name"
                        className="flex-1 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateActive({
                            projects: active.projects.filter(
                              (p) => p.id !== proj.id
                            ),
                          })
                        }
                        className="text-[11px] text-zinc-500 hover:text-rose-400"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      value={proj.description}
                      onChange={(e) => {
                        const next = [...active.projects];
                        next[i] = { ...proj, description: e.target.value };
                        updateActive({ projects: next });
                      }}
                      placeholder="1-line description"
                      className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={proj.linkLabel}
                        onChange={(e) => {
                          const next = [...active.projects];
                          next[i] = { ...proj, linkLabel: e.target.value };
                          updateActive({ projects: next });
                        }}
                        placeholder="Link Label (e.g. GitHub)"
                        className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                      />
                      <input
                        value={proj.linkUrl}
                        onChange={(e) => {
                          const next = [...active.projects];
                          next[i] = { ...proj, linkUrl: e.target.value };
                          updateActive({ projects: next });
                        }}
                        placeholder="https://..."
                        className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Education */}
          <div>
            <AccordionHeader
              id="education"
              title={`Education (${active.education.length})`}
              sectionId="education"
            />
            {openAccordion === "education" && (
              <div className="space-y-2.5 pb-4">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateActive({
                        education: [
                          ...active.education,
                          {
                            id: `edu-${Date.now()}`,
                            degree: "",
                            school: "",
                            period: "",
                          },
                        ],
                      })
                    }
                    className="text-[11px] text-indigo-400 hover:text-indigo-300"
                  >
                    + Add Education
                  </button>
                </div>
                {active.education.map((edu, i) => (
                  <div
                    key={edu.id}
                    className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-zinc-400">
                        Education {i + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={i === 0}
                          onClick={() =>
                            updateActive({
                              education: moveArrayItem(active.education, i, -1),
                            })
                          }
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={i === active.education.length - 1}
                          onClick={() =>
                            updateActive({
                              education: moveArrayItem(active.education, i, 1),
                            })
                          }
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActive({
                              education: active.education.filter(
                                (item) => item.id !== edu.id
                              ),
                            })
                          }
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                          title="Delete education"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <LabeledField label="Degree">
                        <input
                          value={edu.degree}
                          onChange={(e) => {
                            const next = [...active.education];
                            next[i] = { ...edu, degree: e.target.value };
                            updateActive({ education: next });
                          }}
                          placeholder="Degree"
                          className="w-full rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                        />
                      </LabeledField>
                      <LabeledField label="School">
                        <input
                          value={edu.school}
                          onChange={(e) => {
                            const next = [...active.education];
                            next[i] = { ...edu, school: e.target.value };
                            updateActive({ education: next });
                          }}
                          placeholder="School"
                          className="w-full rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                        />
                      </LabeledField>
                      <LabeledField label="Years">
                        <input
                          value={edu.period}
                          onChange={(e) => {
                            const next = [...active.education];
                            next[i] = { ...edu, period: e.target.value };
                            updateActive({ education: next });
                          }}
                          placeholder="Years"
                          className="w-full rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                        />
                      </LabeledField>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Certifications */}
          <div>
            <AccordionHeader
              id="certifications"
              title={`Certifications (${active.certifications.filter((c) => c.trim()).length})`}
              sectionId="certifications"
            />
            {openAccordion === "certifications" && (
              <div className="space-y-2 pb-4">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateActive({
                        certifications: [...active.certifications, ""],
                      })
                    }
                    className="text-[11px] text-indigo-400 hover:text-indigo-300"
                  >
                    + Add Certification
                  </button>
                </div>
                {active.certifications.map((cert, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={(el) => {
                          fieldRefs.current[`cert-${i}`] = el;
                        }}
                        value={cert}
                        onChange={(e) => {
                          const next = [...active.certifications];
                          next[i] = e.target.value;
                          updateActive({ certifications: next });
                        }}
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                            e.preventDefault();
                            setLinkTriggerKey(`cert-${i}`);
                          }
                        }}
                        placeholder="Certification · Issuer · Year (select text + ⌘K)"
                        className="flex-1 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                      />
                      <button
                        type="button"
                        disabled={i === 0}
                        onClick={() =>
                          updateActive({
                            certifications: moveArrayItem(
                              active.certifications,
                              i,
                              -1
                            ),
                          })
                        }
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={i === active.certifications.length - 1}
                        onClick={() =>
                          updateActive({
                            certifications: moveArrayItem(
                              active.certifications,
                              i,
                              1
                            ),
                          })
                        }
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateActive({
                            certifications: active.certifications.filter(
                              (_, idx) => idx !== i
                            ),
                          })
                        }
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                        title="Delete certification"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex justify-end">
                      <InlineLinkAdder
                        defaultLabel="Credential"
                        getTarget={() => fieldRefs.current[`cert-${i}`] ?? null}
                        externalOpen={linkTriggerKey === `cert-${i}`}
                        onExternalOpenHandled={() => setLinkTriggerKey(null)}
                        onInsert={(mdLink, sel) => {
                          const next = [...active.certifications];
                          next[i] = applySelectionOrAppend(
                            next[i] ?? "",
                            mdLink,
                            sel,
                            " · "
                          );
                          updateActive({ certifications: next });
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Custom Sections */}
          <div>
            <AccordionHeader
              id="custom"
              title={`Custom Sections (${(active.customSections ?? []).length})`}
            />
            {openAccordion === "custom" && (
              <div className="space-y-3 pb-4">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    {
                      title: "Awards & Honors",
                      items: [
                        "Award Name · Issuing Organization · 2025",
                      ],
                    },
                    {
                      title: "Publications",
                      items: [
                        "Paper or Article Title · Publisher/Conference · 2025 · [Read](https://...)",
                      ],
                    },
                    {
                      title: "Volunteer & Leadership",
                      items: [
                        "Organization · Role (2024–Present) · Key contribution",
                      ],
                    },
                    {
                      title: "Interests",
                      items: ["Design Systems · Open Source · Typography"],
                    },
                    {
                      title: "References",
                      items: ["Available upon request"],
                    },
                  ].map((preset) => (
                    <button
                      key={preset.title}
                      type="button"
                      onClick={() =>
                        handleAddCustomSection(preset.title, preset.items)
                      }
                      className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-indigo-300 hover:border-indigo-500/40 hover:bg-indigo-500/10"
                    >
                      + {preset.title}
                    </button>
                  ))}
                </div>
                {(active.customSections ?? []).map((cs) => (
                  <div
                    key={cs.id}
                    className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        value={cs.title}
                        onChange={(e) =>
                          updateActive({
                            customSections: (active.customSections ?? []).map(
                              (item) =>
                                item.id === cs.id
                                  ? { ...item, title: e.target.value }
                                  : item
                            ),
                          })
                        }
                        placeholder="Section Title (e.g. Awards, Publications)"
                        className="flex-1 rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateActive({
                            customSections: (
                              active.customSections ?? []
                            ).filter((item) => item.id !== cs.id),
                            sectionOrder: (
                              active.sectionOrder ?? DEFAULT_SECTION_ORDER
                            ).filter((id) => id !== cs.id),
                          })
                        }
                        className="text-[11px] text-zinc-500 hover:text-rose-400"
                      >
                        Remove
                      </button>
                    </div>
                    <LabeledField label="Items (1 per line)">
                    <textarea
                      ref={(el) => {
                        fieldRefs.current[`custom-${cs.id}`] = el;
                      }}
                      rows={3}
                      value={cs.items.join("\n")}
                      onChange={(e) =>
                        updateActive({
                          customSections: (active.customSections ?? []).map(
                            (item) =>
                              item.id === cs.id
                                ? { ...item, items: e.target.value.split("\n") }
                                : item
                          ),
                        })
                      }
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                          e.preventDefault();
                          setLinkTriggerKey(`custom-${cs.id}`);
                        }
                      }}
                      placeholder="One bullet per line... (select text + ⌘K to link)"
                      className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                    />
                    </LabeledField>
                    <div className="flex justify-end">
                      <InlineLinkAdder
                        defaultLabel="Link"
                        getTarget={() => fieldRefs.current[`custom-${cs.id}`] ?? null}
                        externalOpen={linkTriggerKey === `custom-${cs.id}`}
                        onExternalOpenHandled={() => setLinkTriggerKey(null)}
                        onInsert={(mdLink, sel) => {
                          updateActive({
                            customSections: (active.customSections ?? []).map(
                              (item) => {
                                if (item.id !== cs.id) return item;
                                const updated = applySelectionOrAppend(
                                  item.items.join("\n"),
                                  mdLink,
                                  sel,
                                  " · "
                                );
                                return { ...item, items: updated.split("\n") };
                              }
                            ),
                          });
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sticky Auto-Save Footer directly below the editor fields */}
          <div className="sticky bottom-[56px] z-20 -mx-4 -mb-3 mt-1 flex items-center justify-between gap-2 rounded-b-xl border-t border-zinc-800 bg-zinc-900/95 px-4 py-2.5 shadow-[0_-6px_14px_rgba(17,29,52,0.85)] backdrop-blur-md sm:-mx-5 sm:px-5 lg:bottom-0 lg:shadow-none">
            <AnimatePresence mode="wait">
              {justSaved ? (
                <motion.div
                  key="saving-active"
                  initial={{ opacity: 0, y: 4, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300"
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Saved changes</span>
                </motion.div>
              ) : (
                <motion.div
                  key="saving-idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-400"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400/70" />
                  <span>All changes auto-saved</span>
                </motion.div>
              )}
            </AnimatePresence>
            <span className="text-[10px] text-zinc-500">
              {active.updatedAt}
            </span>
          </div>
        </div>

        {/* Right: Live Google Docs-Style Multi-Page A4 Preview */}
        <div
          className={`print-block lg:col-span-7 lg:block ${
            mobilePane === "preview" ? "block" : "hidden"
          }`}
        >
          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
            <span className="font-medium text-zinc-200">
              A4 Preview · {pageCount} {pageCount === 1 ? "Page" : "Pages"}
            </span>
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(1))))
                  }
                  className="rounded p-1 text-zinc-400 hover:text-white"
                  title="Zoom out"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="px-2 text-[10px] font-medium text-zinc-300 hover:text-white"
                  title="Reset zoom"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(1))))
                  }
                  className="rounded p-1 text-zinc-400 hover:text-white"
                  title="Zoom in"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <ResumePreview
            resume={active}
            zoom={zoom}
            onPageCountChange={setPageCount}
          />
        </div>
      </div>

      {pasteOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                Paste Old Resume Text
              </h3>
              <button
                type="button"
                onClick={() => setPasteOpen(false)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={10}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste your resume text from Google Docs, Word, or PDF..."
              className="mt-3 w-full rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteOpen(false)}
                className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleParsePasted}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Extract &amp; Create Resume
              </button>
            </div>
          </div>
        </div>
      )}
      <AnimatePresence>
        {shareOpen && (
          <ShareResumeModal
            resume={active}
            onDownloadPdf={handleDownloadPdf}
            onClose={() => setShareOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {coverLetterStudioOpen && (
          <CoverLetterModal
            resumes={resumes}
            initialResumeId={active.id}
            initialJd={targetJd}
            onClose={() => setCoverLetterStudioOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
