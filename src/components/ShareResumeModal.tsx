import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  MessageSquareText,
  Share2,
  X,
} from "lucide-react";
import type { ResumeDocument } from "../types";
import { buildHrIntroMessage, encodeSharedResume } from "../utils/shareResume";

interface ShareResumeModalProps {
  resume: ResumeDocument;
  onDownloadPdf: () => Promise<void>;
  onClose: () => void;
}

export function ShareResumeModal({
  resume,
  onDownloadPdf,
  onClose,
}: ShareResumeModalProps) {
  const [shareUrl, setShareUrl] = useState("");
  const [hrMessage, setHrMessage] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPack, setCopiedPack] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const token = await encodeSharedResume(resume);
      if (cancelled) return;
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : "https://ladderx.vercel.app";
      const url = `${origin}/#share=${encodeURIComponent(token)}`;
      setShareUrl(url);
      setHrMessage(buildHrIntroMessage(resume, url));
    })();
    return () => {
      cancelled = true;
    };
  }, [resume]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const copyText = async (text: string, which: "link" | "pack") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "link") {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      } else {
        setCopiedPack(true);
        setTimeout(() => setCopiedPack(false), 1800);
      }
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyAndDownload = async () => {
    await copyText(hrMessage, "pack");
    setDownloading(true);
    try {
      await onDownloadPdf();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
              <Share2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Share with HR
              </h2>
              <p className="text-xs text-zinc-400">
                Copy a read-only resume link or full HR intro pack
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

        {/* 1. Read-Only Shareable Link */}
        <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
              <Link2 className="h-3.5 w-3.5 text-indigo-400" />
              Read-Only Resume Link
            </span>
            <span className="text-[10px] text-zinc-500">
              No login required for HR
            </span>
          </div>
          <p className="mt-1 text-[11px] text-zinc-400">
            Anyone with this link can view your formatted A4 resume and download
            the PDF directly.
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <input
              readOnly
              value={shareUrl || "Generating share link..."}
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] text-zinc-300 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={!shareUrl}
              onClick={() => void copyText(shareUrl, "link")}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700 disabled:opacity-50"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Link
                </>
              )}
            </button>
            {shareUrl && (
              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 hover:border-zinc-700 hover:text-white"
                title="Preview shared page"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* 2. HR Intro Pack */}
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
              <MessageSquareText className="h-3.5 w-3.5 text-emerald-400" />
              HR Intro Message
            </span>
            <button
              type="button"
              disabled={!hrMessage}
              onClick={() => void copyText(hrMessage, "pack")}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
            >
              {copiedPack ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy Intro
                </>
              )}
            </button>
          </div>
          <textarea
            rows={7}
            value={hrMessage}
            onChange={(e) => setHrMessage(e.target.value)}
            className="mt-2.5 w-full rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-xs leading-relaxed text-zinc-200 focus:border-indigo-500 focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={downloading || !hrMessage}
              onClick={() => void handleCopyAndDownload()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading
                ? "Preparing PDF..."
                : "Copy Intro + Download PDF"}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
