import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { STATUS_ORDER, type ApplicationStatus, type JobApplication } from "../types";
import { ResumeBadge, TierBadge } from "./StatusBadge";

interface BoardViewProps {
  applications: JobApplication[];
  onSelect: (app: JobApplication) => void;
  onUpdate: (id: string, patch: Partial<JobApplication>) => void;
}

const BOARD_COLUMNS: ApplicationStatus[] = [
  "To Apply",
  "Applied",
  "Outreach Sent",
  "Screen",
  "Portfolio Review",
  "Final",
  "Offer",
];

export function BoardView({
  applications,
  onSelect,
  onUpdate,
}: BoardViewProps) {
  const moveNext = (app: JobApplication) => {
    const idx = STATUS_ORDER.indexOf(app.status);
    if (idx >= 0 && idx < STATUS_ORDER.length - 3) {
      onUpdate(app.id, { status: STATUS_ORDER[idx + 1] });
    }
  };

  return (
    <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
      {BOARD_COLUMNS.map((col) => {
        const cards = applications.filter((a) => a.status === col);
        return (
          <div
            key={col}
            className="flex w-[84vw] shrink-0 snap-center flex-col rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 sm:w-72"
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
                {col}
              </span>
              <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">
                {cards.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {cards.map((app) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  key={app.id}
                  onClick={() => onSelect(app)}
                  className="cursor-pointer rounded-lg border border-zinc-800 bg-zinc-950/80 p-3 transition hover:border-zinc-700"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-medium text-zinc-100 text-sm">
                      {app.company}
                    </div>
                    <TierBadge tier={app.tier} />
                  </div>
                  <p className="mt-1 text-xs text-zinc-400 line-clamp-2">
                    {app.position}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <ResumeBadge name={app.resumeName} />
                    {col !== "Offer" && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveNext(app);
                        }}
                        className="inline-flex items-center gap-0.5 rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300 hover:bg-zinc-700"
                        title="Advance to next stage"
                      >
                        Next
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
              {cards.length === 0 && (
                <div className="rounded-lg border border-dashed border-zinc-800/80 py-6 text-center text-xs text-zinc-600">
                  Empty
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
