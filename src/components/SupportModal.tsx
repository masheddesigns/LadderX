import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Bug,
  Check,
  Copy,
  ExternalLink,
  Github,
  Mail,
  ShieldCheck,
  X,
} from "lucide-react";

interface SupportModalProps {
  counts: {
    resumes: number;
    applications: number;
    watchlist: number;
  };
  onClose: () => void;
}

const GITHUB_URL = "https://github.com/masheddesigns/LadderX";
const BUG_URL = "https://github.com/masheddesigns/LadderX/issues/new";
const SUPPORT_EMAIL = "mashingdesigns@gmail.com";

export function SupportModal({ counts, onClose }: SupportModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ type: "spring", stiffness: 400, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="LadderX"
              className="h-10 w-10 rounded-xl border border-zinc-800 object-cover"
            />
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                About LadderX
              </h2>
              <p className="text-xs text-zinc-400">
                ATS Resume Builder &amp; Job Application Tracker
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

        <p className="mt-4 text-xs leading-relaxed text-zinc-300">
          LadderX helps job seekers import old resumes, check ATS readiness
          against job descriptions, export clean multi-page A4 PDFs, and track
          applications—all stored privately in your browser.
        </p>

        {/* Local Storage Snapshot */}
        <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 text-xs text-zinc-300">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="tabular-nums">
            Local Workspace: <strong>{counts.resumes}</strong> resumes ·{" "}
            <strong>{counts.applications}</strong> applications ·{" "}
            <strong>{counts.watchlist}</strong> targets
          </span>
        </div>

        {/* Action Links */}
        <div className="mt-4 space-y-2">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs transition hover:border-zinc-700 hover:bg-zinc-900"
          >
            <span className="flex items-center gap-3">
              <Github className="h-4 w-4 text-zinc-200" />
              <span>
                <span className="block font-medium text-zinc-100">
                  GitHub Repository
                </span>
                <span className="text-[11px] text-zinc-400">
                  View source code, roadmap &amp; star LadderX
                </span>
              </span>
            </span>
            <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
          </a>

          <a
            href={BUG_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs transition hover:border-zinc-700 hover:bg-zinc-900"
          >
            <span className="flex items-center gap-3">
              <Bug className="h-4 w-4 text-amber-400" />
              <span>
                <span className="block font-medium text-zinc-100">
                  Report a Bug / Request Feature
                </span>
                <span className="text-[11px] text-zinc-400">
                  Open an issue on GitHub Issues
                </span>
              </span>
            </span>
            <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
          </a>

          <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs">
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=LadderX%20Support`}
              className="flex flex-1 items-center gap-3 hover:opacity-90"
            >
              <Mail className="h-4 w-4 text-indigo-400" />
              <span>
                <span className="block font-medium text-zinc-100">
                  Email Support
                </span>
                <span className="text-[11px] text-zinc-400">
                  {SUPPORT_EMAIL}
                </span>
              </span>
            </a>
            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
