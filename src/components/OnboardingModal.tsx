import { useEffect } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  FileText,
  Kanban,
  PlusCircle,
  Sparkles,
  X,
} from "lucide-react";

export type OnboardingDestination =
  | "resumes"
  | "new-app"
  | "board"
  | "watchlist"
  | "demo"
  | "dashboard";

interface OnboardingModalProps {
  onSelect: (dest: OnboardingDestination) => void;
}

const PATHS: {
  id: Exclude<OnboardingDestination, "demo" | "dashboard">;
  title: string;
  subtitle: string;
  badge?: string;
  Icon: typeof FileText;
  accent: string;
}[] = [
  {
    id: "resumes",
    title: "Build or Improve My Resume",
    subtitle:
      "Import PDF/DOCX, boost your ATS score, export A4 PDF, or share with HR.",
    badge: "Resume Only",
    Icon: FileText,
    accent: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300",
  },
  {
    id: "new-app",
    title: "Log & Track a Job Application",
    subtitle:
      "Paste a job post, scan a screenshot, or drop a link to auto-fill & score JD fit.",
    badge: "Quick Import",
    Icon: PlusCircle,
    accent: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  },
  {
    id: "board",
    title: "Organize Pipeline on Kanban Board",
    subtitle:
      "Drag & drop applications across stages from To Apply to Offer.",
    Icon: Kanban,
    accent: "border-violet-500/40 bg-violet-500/10 text-violet-300",
  },
  {
    id: "watchlist",
    title: "Save Dream Companies (Targets)",
    subtitle:
      "Keep direct career page links in one place with weekly check reminders.",
    Icon: Building2,
    accent: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  },
];

export function OnboardingModal({ onSelect }: OnboardingModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSelect("dashboard");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSelect]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={() => onSelect("dashboard")}
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-zinc-800 bg-zinc-950 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6"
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
                Welcome to LadderX
              </h2>
              <p className="text-xs text-zinc-400">
                What would you like to do first? Pick a path to jump right in.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelect("dashboard")}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-2.5">
          {PATHS.map(({ id, title, subtitle, badge, Icon, accent }) => (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => onSelect(id)}
              className="group flex w-full items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 text-left transition hover:border-indigo-500/50 hover:bg-zinc-900"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-100 sm:text-sm">
                      {title}
                    </span>
                    {badge && (
                      <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                        {badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
                    {subtitle}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-300" />
            </motion.button>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-4">
          <button
            type="button"
            onClick={() => onSelect("demo")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Explore with Demo Data
          </button>
          <button
            type="button"
            onClick={() => onSelect("dashboard")}
            className="text-xs text-zinc-400 hover:text-zinc-200"
          >
            Skip to Dashboard
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
