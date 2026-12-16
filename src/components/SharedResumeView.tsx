import { useState } from "react";
import { Download, FilePlus2, Printer } from "lucide-react";
import type { ResumeDocument } from "../types";
import { ResumePreview } from "./ResumePreview";

interface SharedResumeViewProps {
  resume: ResumeDocument;
  onImportToWorkspace: (resume: ResumeDocument) => void;
  onOpenLadderX: () => void;
}

export function SharedResumeView({
  resume,
  onImportToWorkspace,
  onOpenLadderX,
}: SharedResumeViewProps) {
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pageCount, setPageCount] = useState(1);

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const { downloadResumePdf } = await import("../utils/pdfExport");
      await downloadResumePdf(resume);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="print-root min-h-[100dvh] bg-zinc-950 text-zinc-100">
      <header className="no-print sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/logo.png"
              alt="LadderX"
              className="h-8 w-8 shrink-0 rounded-lg border border-zinc-800 object-cover"
            />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-zinc-100">
                {resume.fullName || "Shared Resume"}
              </h1>
              <p className="truncate text-[11px] text-zinc-400">
                {resume.headline || "Shared via LadderX"} · {pageCount}{" "}
                {pageCount === 1 ? "Page" : "Pages"} (A4)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onImportToWorkspace(resume)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700 hover:text-white"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-indigo-400" />
              Save to My LadderX
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {exportingPdf ? "Generating..." : "Download PDF"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <ResumePreview
          resume={resume}
          zoom={1}
          onPageCountChange={setPageCount}
        />
        <div className="no-print mt-6 text-center text-xs text-zinc-500">
          Built with{" "}
          <button
            type="button"
            onClick={onOpenLadderX}
            className="text-indigo-400 hover:underline"
          >
            LadderX
          </button>
        </div>
      </main>
    </div>
  );
}
