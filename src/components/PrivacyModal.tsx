import { useEffect } from "react";
import { motion } from "framer-motion";
import { Shield, X } from "lucide-react";

interface PrivacyModalProps {
  onClose: () => void;
}

export function PrivacyModal({ onClose }: PrivacyModalProps) {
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
            <Shield className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-semibold text-zinc-100">
              LadderX Privacy Policy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Close privacy policy"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs leading-relaxed text-zinc-300">
          <p className="text-[11px] text-zinc-500">
            Effective Date: December 16, 2026 ·{" "}
            <a
              href="https://ladderx.vercel.app/privacy"
              className="text-indigo-400 underline"
            >
              https://ladderx.vercel.app/privacy
            </a>
          </p>

          <section className="space-y-1">
            <h3 className="font-semibold text-zinc-100">
              1. Local-First Data Storage
            </h3>
            <p>
              LadderX runs entirely in your browser. Your resumes, job
              applications, target companies, and ATS checks are stored locally
              in your device’s{" "}
              <code className="rounded bg-zinc-900 px-1 py-0.5 text-zinc-200">
                localStorage
              </code>
              . LadderX has no central database and never sells, rents, or
              shares your data with third parties.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-zinc-100">
              2. Google Sign-In &amp; Google Drive Sync (Optional)
            </h3>
            <p>
              If you choose to sign in with Google, LadderX requests only:
            </p>
            <ul className="list-disc space-y-1 pl-4 text-zinc-400">
              <li>
                <strong className="text-zinc-200">Profile &amp; Email</strong> (
                <code>openid</code>, <code>email</code>, <code>profile</code>):
                to display your name, email, and avatar in the app header.
              </li>
              <li>
                <strong className="text-zinc-200">Google Drive App Data</strong>{" "}
                (<code>drive.appdata</code>): to store and sync a single private{" "}
                <code>ladderx-sync.json</code> file inside your own Google
                Drive’s hidden app-only folder. LadderX cannot view, modify, or
                delete any other files in your Google Drive.
              </li>
            </ul>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-zinc-100">
              3. Google API Limited Use Disclosure
            </h3>
            <p>
              LadderX’s use and transfer of information received from Google
              APIs adheres to the{" "}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-400 underline"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-zinc-100">
              4. Deleting Your Data
            </h3>
            <p>
              You can clear your local workspace anytime via the trash icon in
              the header, revoke LadderX’s access in your{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-400 underline"
              >
                Google Account Permissions
              </a>
              , or email{" "}
              <a
                href="mailto:mashingdesigns@gmail.com"
                className="text-indigo-400 underline"
              >
                mashingdesigns@gmail.com
              </a>{" "}
              for support.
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
