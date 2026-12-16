import { useEffect, useRef, useState } from "react";
import {
  ClipboardPaste,
  Copy,
  FilePlus2,
  FileUp,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import { createBlankResume } from "../data/seed";
import type { ResumeDocument } from "../types";
import { extractTextFromFile, parseResumeText } from "../utils/resumeParser";

interface ResumesViewProps {
  resumes: ResumeDocument[];
  onSaveResume: (resume: ResumeDocument) => void;
  onDeleteResume: (id: string) => void;
}

export function ResumesView({
  resumes,
  onSaveResume,
  onDeleteResume,
}: ResumesViewProps) {
  const [selectedId, setSelectedId] = useState<string>(resumes[0]?.id ?? "");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [density, setDensity] = useState<"compact" | "standard" | "relaxed">(
    "standard"
  );
  const [pageCount, setPageCount] = useState(1);
  const fileRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const A4_HEIGHT_PX = 1123;

  const active =
    resumes.find((r) => r.id === selectedId) ?? resumes[0] ?? null;

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const updatePages = () => {
      const h = el.scrollHeight;
      setPageCount(Math.max(1, Math.ceil(h / A4_HEIGHT_PX)));
    };
    updatePages();
    const observer = new ResizeObserver(updatePages);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active?.id, density, active]);

  const handleImportResumeFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportError("");
    try {
      const rawText = await extractTextFromFile(file);
      if (!rawText.trim()) {
        setImportError(
          "Could not extract text from this file (it may be a scanned image PDF). Try Paste Text instead."
        );
      } else {
        const baseName = file.name.replace(/\.(pdf|docx|txt|md)$/i, "");
        const parsed = parseResumeText(rawText, baseName || "Imported Resume");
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

  const updateActive = (patch: Partial<ResumeDocument>) => {
    if (!active) return;
    onSaveResume({
      ...active,
      ...patch,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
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
            Import an existing PDF/DOCX resume to extract your details
            automatically, or start fresh with a Google Docs-style ATS template.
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
                  Extract & Create Resume
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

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
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={active.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-100 focus:border-indigo-500 focus:outline-none"
          >
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50"
          >
            <FileUp className="h-3.5 w-3.5" />
            {importing ? "Reading..." : "Import PDF/DOCX"}
          </button>
          <button
            type="button"
            onClick={() => setPasteOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-700"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            Paste
          </button>
          <button
            type="button"
            onClick={handleCreate}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-700"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            New
          </button>
          <button
            type="button"
            onClick={handleDuplicate}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-700"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicate
          </button>
          {resumes.length > 1 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${active.name}"?`)) {
                  const next = resumes.find((r) => r.id !== active.id);
                  onDeleteResume(active.id);
                  if (next) setSelectedId(next.id);
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
        >
          <Printer className="h-3.5 w-3.5" />
          Export PDF / Print
        </button>
      </div>

      {/* Editor + Live Preview */}
      <div className="print-block grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Editor */}
        <div className="no-print space-y-5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 lg:col-span-5">
          <div>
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

          {/* Header */}
          <div className="space-y-3 border-t border-zinc-800 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
              Header & Contact
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                value={active.fullName}
                onChange={(e) => updateActive({ fullName: e.target.value })}
                placeholder="Full Name"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={active.headline}
                onChange={(e) => updateActive({ headline: e.target.value })}
                placeholder="Role Headline"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={active.location}
                onChange={(e) => updateActive({ location: e.target.value })}
                placeholder="City, Country"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={active.phone}
                onChange={(e) => updateActive({ phone: e.target.value })}
                placeholder="Phone"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={active.email}
                onChange={(e) => updateActive({ email: e.target.value })}
                placeholder="Email"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={active.portfolioUrl}
                onChange={(e) => updateActive({ portfolioUrl: e.target.value })}
                placeholder="Portfolio URL"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={active.linkedinUrl}
                onChange={(e) => updateActive({ linkedinUrl: e.target.value })}
                placeholder="LinkedIn URL"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={active.githubUrl}
                onChange={(e) => updateActive({ githubUrl: e.target.value })}
                placeholder="GitHub URL"
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Summary */}
          <div className="space-y-2 border-t border-zinc-800 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
              Summary
            </h3>
            <textarea
              rows={3}
              value={active.summary}
              onChange={(e) => updateActive({ summary: e.target.value })}
              placeholder="Concise 2-3 sentence summary tailored to this track..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Skills */}
          <div className="space-y-2.5 border-t border-zinc-800 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
                Core Skills
              </h3>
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
              <div key={sk.id} className="space-y-1.5 rounded-lg bg-zinc-950/60 p-2.5">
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
                    onClick={() =>
                      updateActive({
                        skills: active.skills.filter((s) => s.id !== sk.id),
                      })
                    }
                    className="text-xs text-zinc-500 hover:text-rose-400"
                  >
                    Remove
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
            <input
              value={active.languages}
              onChange={(e) => updateActive({ languages: e.target.value })}
              placeholder="Languages (e.g. English (Fluent), Hindi (Native))"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Work Experience */}
          <div className="space-y-3 border-t border-zinc-800 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
                Work Experience
              </h3>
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
                  <button
                    type="button"
                    onClick={() =>
                      updateActive({
                        experience: active.experience.filter(
                          (item) => item.id !== exp.id
                        ),
                      })
                    }
                    className="text-[11px] text-zinc-500 hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...active.experience];
                      next[i] = { ...exp, company: e.target.value };
                      updateActive({ experience: next });
                    }}
                    placeholder="Company"
                    className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                  />
                  <input
                    value={exp.location}
                    onChange={(e) => {
                      const next = [...active.experience];
                      next[i] = { ...exp, location: e.target.value };
                      updateActive({ experience: next });
                    }}
                    placeholder="Location"
                    className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                  />
                  <input
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...active.experience];
                      next[i] = { ...exp, role: e.target.value };
                      updateActive({ experience: next });
                    }}
                    placeholder="Job Title"
                    className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                  />
                  <input
                    value={exp.period}
                    onChange={(e) => {
                      const next = [...active.experience];
                      next[i] = { ...exp, period: e.target.value };
                      updateActive({ experience: next });
                    }}
                    placeholder="Period (e.g. Jul 2022 – Present)"
                    className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100"
                  />
                </div>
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
                <textarea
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
                  placeholder="One bullet per line..."
                  className="w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
            ))}
          </div>

          {/* Education & Certifications */}
          <div className="space-y-3 border-t border-zinc-800 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
                Education & Certifications
              </h3>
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
              <div key={edu.id} className="grid grid-cols-3 gap-2">
                <input
                  value={edu.degree}
                  onChange={(e) => {
                    const next = [...active.education];
                    next[i] = { ...edu, degree: e.target.value };
                    updateActive({ education: next });
                  }}
                  placeholder="Degree"
                  className="rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                />
                <input
                  value={edu.school}
                  onChange={(e) => {
                    const next = [...active.education];
                    next[i] = { ...edu, school: e.target.value };
                    updateActive({ education: next });
                  }}
                  placeholder="School"
                  className="rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                />
                <input
                  value={edu.period}
                  onChange={(e) => {
                    const next = [...active.education];
                    next[i] = { ...edu, period: e.target.value };
                    updateActive({ education: next });
                  }}
                  placeholder="Years"
                  className="rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                />
              </div>
            ))}
            <textarea
              rows={2}
              value={active.certifications.join("\n")}
              onChange={(e) =>
                updateActive({
                  certifications: e.target.value.split("\n"),
                })
              }
              placeholder="Certifications (one per line)..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100"
            />
          </div>
        </div>

        {/* Right: Live Google Docs-Style A4 Resume Sheet */}
        <div className="print-block lg:col-span-7">
          <div className="no-print mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
            <div className="flex items-center gap-2">
              <span className="font-medium text-zinc-200">
                A4 Preview · {pageCount} {pageCount === 1 ? "Page" : "Pages"}
              </span>
              <span className="text-zinc-500">· Uncheck “Headers and footers” in Print</span>
            </div>
            <div className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
              {(["compact", "standard", "relaxed"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDensity(mode)}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-medium capitalize transition ${
                    density === mode
                      ? "bg-indigo-600 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={sheetRef}
            style={{
              minHeight: `${pageCount * A4_HEIGHT_PX}px`,
            }}
            className={`print-only-sheet relative mx-auto w-full max-w-[794px] rounded-md bg-white text-neutral-900 shadow-2xl ring-1 ring-black/10 ${
              density === "compact"
                ? "px-10 py-8 text-[10.5px] leading-[1.42]"
                : density === "relaxed"
                  ? "px-12 py-11 text-[12px] leading-[1.52]"
                  : "px-11 py-10 text-[11.25px] leading-[1.46]"
            }`}
          >
            {/* Google Docs-style A4 Page Break Dividers on Screen */}
            {Array.from({ length: Math.max(0, pageCount - 1) }).map((_, idx) => {
              const topPx = (idx + 1) * A4_HEIGHT_PX;
              return (
                <div
                  key={idx}
                  aria-hidden="true"
                  style={{ top: `${topPx}px` }}
                  className="no-print pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-indigo-400/60"
                >
                  <span className="absolute right-2 -top-2.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-700 shadow-xs ring-1 ring-indigo-200">
                    Page {idx + 2} (A4)
                  </span>
                </div>
              );
            })}
            {/* Repeating 14mm Print Margin Wrapper (keeps Page 1, 2, 3+ aligned with zero browser headers/footers) */}
            <table className="w-full border-collapse">
              <thead className="hidden print:table-header-group">
                <tr>
                  <td className="h-[14mm]" />
                </tr>
              </thead>
              <tfoot className="hidden print:table-footer-group">
                <tr>
                  <td className="h-[14mm]" />
                </tr>
              </tfoot>
              <tbody>
                <tr>
                  <td className="align-top print:px-[15mm]">
            {/* Header */}
            <header className="pb-1">
              <h1 className="text-[22px] font-bold tracking-tight text-neutral-950 uppercase leading-tight">
                {active.fullName || "YOUR NAME"}
              </h1>
              {active.headline && (
                <p className="mt-0.5 text-[12px] font-medium text-neutral-700">
                  {active.headline}
                </p>
              )}
              <div className="mt-1.5 flex flex-wrap items-center gap-y-0.5 text-[11px] text-neutral-600">
                {[
                  active.location ? { label: active.location, href: "" } : null,
                  active.phone ? { label: active.phone, href: "" } : null,
                  active.email ? { label: active.email, href: `mailto:${active.email}` } : null,
                  active.portfolioUrl ? { label: "Portfolio", href: active.portfolioUrl } : null,
                  active.linkedinUrl ? { label: "LinkedIn", href: active.linkedinUrl } : null,
                  active.githubUrl ? { label: "GitHub", href: active.githubUrl } : null,
                ]
                  .filter((x): x is { label: string; href: string } => Boolean(x))
                  .map((item, idx) => (
                    <span key={idx} className="inline-flex items-center">
                      {idx > 0 && <span className="mx-1.5 text-neutral-400">·</span>}
                      {item.href ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-700 underline decoration-blue-700/40 underline-offset-2"
                        >
                          {item.label}
                        </a>
                      ) : (
                        <span>{item.label}</span>
                      )}
                    </span>
                  ))}
              </div>
            </header>

            {/* Summary */}
            {active.summary && (
              <section className="mt-4">
                <h2 className="print-keep-heading border-b border-neutral-300 pb-1 text-[10.5px] font-bold tracking-[0.08em] text-neutral-900 uppercase">
                  Summary
                </h2>
                <p className="mt-1.5 text-neutral-800">{active.summary}</p>
              </section>
            )}

            {/* Core Skills */}
            {active.skills.some((s) => s.label || s.items) && (
              <section className="mt-4">
                <h2 className="print-keep-heading border-b border-neutral-300 pb-1 text-[10.5px] font-bold tracking-[0.08em] text-neutral-900 uppercase">
                  Core Skills
                </h2>
                <div className="mt-1.5 space-y-1 text-neutral-800">
                  {active.skills
                    .filter((s) => s.label || s.items)
                    .map((s) => (
                      <p key={s.id}>
                        {s.label && (
                          <span className="font-semibold text-neutral-950">
                            {s.label}:{" "}
                          </span>
                        )}
                        {s.items}
                      </p>
                    ))}
                </div>
              </section>
            )}

            {/* Languages */}
            {active.languages && (
              <section className="mt-4">
                <h2 className="print-keep-heading border-b border-neutral-300 pb-1 text-[10.5px] font-bold tracking-[0.08em] text-neutral-900 uppercase">
                  Languages
                </h2>
                <p className="mt-1.5 text-neutral-800">{active.languages}</p>
              </section>
            )}

            {/* Work Experience */}
            {active.experience.some((e) => e.company || e.role) && (
              <section className="mt-4">
                <h2 className="print-keep-heading border-b border-neutral-300 pb-1 text-[10.5px] font-bold tracking-[0.08em] text-neutral-900 uppercase">
                  Work Experience
                </h2>
                <div className="mt-2 space-y-3">
                  {active.experience
                    .filter((e) => e.company || e.role)
                    .map((exp) => (
                      <div key={exp.id}>
                        <div className="print-keep-heading">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-[12px] font-bold text-neutral-950">
                              {exp.company}
                            </span>
                            {exp.location && (
                              <span className="shrink-0 text-[11px] text-neutral-500">
                                {exp.location}
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold text-neutral-900">
                              {exp.role}
                            </span>
                            {exp.period && (
                              <span className="shrink-0 tabular-nums text-[11px] text-neutral-500">
                                {exp.period}
                              </span>
                            )}
                          </div>
                          {exp.subtitle && (
                            <p className="mt-0.5 text-[11px] italic text-neutral-600">
                              {exp.subtitle}
                            </p>
                          )}
                        </div>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-neutral-800 marker:text-neutral-500">
                          {exp.bullets
                            .filter((b) => b.trim())
                            .map((b, idx) => (
                              <li key={idx} className="print-avoid-break">
                                {b}
                              </li>
                            ))}
                        </ul>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* Projects */}
            {active.projects.some((p) => p.name || p.description) && (
              <section className="print-avoid-break mt-4">
                <h2 className="print-keep-heading border-b border-neutral-300 pb-1 text-[10.5px] font-bold tracking-[0.08em] text-neutral-900 uppercase">
                  {active.projectsHeader || "Projects"}
                </h2>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-neutral-800 marker:text-neutral-500">
                  {active.projects
                    .filter((p) => p.name || p.description)
                    .map((proj) => (
                      <li key={proj.id}>
                        <span className="font-semibold text-neutral-950">
                          {proj.name}
                        </span>
                        {proj.description ? ` · ${proj.description}` : ""}
                        {proj.linkUrl && (
                          <>
                            {" "}
                            <a
                              href={proj.linkUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-700 underline decoration-blue-700/40 underline-offset-2"
                            >
                              ({proj.linkLabel || "Link"})
                            </a>
                          </>
                        )}
                      </li>
                    ))}
                </ul>
              </section>
            )}

            {/* Education */}
            {active.education.some((e) => e.degree || e.school) && (
              <section className="print-avoid-break mt-4">
                <h2 className="print-keep-heading border-b border-neutral-300 pb-1 text-[10.5px] font-bold tracking-[0.08em] text-neutral-900 uppercase">
                  Education
                </h2>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-neutral-800 marker:text-neutral-500">
                  {active.education
                    .filter((e) => e.degree || e.school)
                    .map((edu) => (
                      <li key={edu.id}>
                        <span className="font-semibold text-neutral-950">
                          {edu.degree}
                        </span>
                        {edu.school ? ` · ${edu.school}` : ""}
                        {edu.period ? ` · ${edu.period}` : ""}
                      </li>
                    ))}
                </ul>
              </section>
            )}

            {/* Certifications */}
            {active.certifications.some((c) => c.trim()) && (
              <section className="print-avoid-break mt-4">
                <h2 className="print-keep-heading border-b border-neutral-300 pb-1 text-[10.5px] font-bold tracking-[0.08em] text-neutral-900 uppercase">
                  Certifications
                </h2>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-neutral-800 marker:text-neutral-500">
                  {active.certifications
                    .filter((c) => c.trim())
                    .map((cert, idx) => (
                      <li key={idx}>{cert}</li>
                    ))}
                </ul>
              </section>
            )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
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
                Extract & Create Resume
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
