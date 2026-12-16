import { useEffect } from "react";
import { motion } from "framer-motion";
import { FileText, X } from "lucide-react";

interface TermsModalProps {
  onClose: () => void;
}

export function TermsModal({ onClose }: TermsModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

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
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <FileText className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-semibold text-zinc-100">
              LadderX Terms of Service
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Close terms of service"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs leading-relaxed text-zinc-300">
          <p className="text-[11px] text-zinc-500">
            Effective Date: December 16, 2026 ·{" "}
            <a
              href="https://ladderx.vercel.app/terms"
              className="text-indigo-400 underline"
            >
              https://ladderx.vercel.app/terms
            </a>
          </p>

          <section className="space-y-1">
            <h3 className="font-semibold text-zinc-100">
              1. Acceptance of Terms
            </h3>
            <p>
              By accessing or using LadderX (
              <a
                href="https://ladderx.vercel.app"
                className="text-indigo-400 underline"
              >
                ladderx.vercel.app
              </a>
              ), you agree to these Terms of Service. If you do not agree,
              please discontinue use of the application.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-zinc-100">
              2. Description of Service
            </h3>
            <p>
              LadderX is an open-source, browser-based resume builder, ATS
              readiness checker, and job application tracker. You retain full
              ownership of all resumes, notes, and application records you
              create or import.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-zinc-100">
              3. Optional Google Drive Sync
            </h3>
            <p>
              If you connect your Google account, LadderX stores a private sync
              file (<code>ladderx-sync.json</code>) in your own Google Drive
              app-data folder. You are responsible for maintaining backups of
              your data (e.g., via JSON/CSV export) and managing your Google
              account permissions.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-zinc-100">
              4. Disclaimer &amp; No Warranty
            </h3>
            <p>
              LadderX is provided “as is” without warranties of any kind. ATS
              ratings, keyword matches, and cover letter drafts are
              informational tools only and do not guarantee interviews or
              employment outcomes.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-zinc-100">5. Contact</h3>
            <p>
              Questions about these Terms can be sent to{" "}
              <a
                href="mailto:mashingdesigns@gmail.com"
                className="text-indigo-400 underline"
              >
                mashingdesigns@gmail.com
              </a>
              .
            </p>
          </section>
        </div>

        <div className="flex justify-end border-t border-zinc-800 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
