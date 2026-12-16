import { useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight, GripVertical } from "lucide-react";
import { STATUS_ORDER, type ApplicationStatus, type JobApplication } from "../types";
import { ResumeBadge, STATUS_THEME, TierBadge } from "./StatusBadge";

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
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ApplicationStatus | null>(null);

  const moveNext = (app: JobApplication) => {
    const idx = STATUS_ORDER.indexOf(app.status);
    if (idx >= 0 && idx < STATUS_ORDER.length - 3) {
      onUpdate(app.id, { status: STATUS_ORDER[idx + 1] });
    }
  };

  const handleDropOnColumn = (
    e: React.DragEvent<HTMLDivElement>,
    col: ApplicationStatus
  ) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData("text/plain") || draggingId;
    setDragOverCol(null);
    setDraggingId(null);
    if (!droppedId) return;
    const app = applications.find((a) => a.id === droppedId);
    if (app && app.status !== col) {
      onUpdate(app.id, { status: col });
    }
  };

  return (
    <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
      {BOARD_COLUMNS.map((col) => {
        const cards = applications.filter((a) => a.status === col);
        const theme = STATUS_THEME[col];
        const isOver = dragOverCol === col;

        return (
          <div
            key={col}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (dragOverCol !== col) setDragOverCol(col);
            }}
            onDragLeave={() => {
              if (dragOverCol === col) setDragOverCol(null);
            }}
            onDrop={(e) => handleDropOnColumn(e, col)}
            className={`flex w-[84vw] shrink-0 snap-center flex-col rounded-xl border border-t-2 p-3 transition-colors sm:w-72 ${
              theme.topBar
            } ${isOver ? theme.dropHighlight : `${theme.colBorder} bg-zinc-900/50`}`}
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <span
                className={`inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide ${theme.headerText}`}
              >
                <span className={`h-2 w-2 rounded-full ${theme.dot}`} />
                {col}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${theme.countPill}`}
              >
                {cards.length}
              </span>
            </div>

            <div className="min-h-[84px] space-y-2.5">
              {cards.map((app) => {
                const isDragging = draggingId === app.id;
                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: isDragging ? 0.45 : 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    key={app.id}
                    draggable
                    onDragStartCapture={(e) => {
                      e.dataTransfer.setData("text/plain", app.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDraggingId(app.id);
                    }}
                    onDragEndCapture={() => {
                      setDraggingId(null);
                      setDragOverCol(null);
                    }}
                    onClick={() => onSelect(app)}
                    className={`cursor-pointer rounded-lg border border-l-2 border-zinc-800 bg-zinc-950/85 p-3 transition hover:border-zinc-700 sm:cursor-grab sm:active:cursor-grabbing ${theme.cardAccent}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <GripVertical className="hidden h-3.5 w-3.5 shrink-0 text-zinc-600 sm:inline-block" />
                        <span className="truncate text-sm font-medium text-zinc-100">
                          {app.company}
                        </span>
                      </div>
                      <TierBadge tier={app.tier} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
                      {app.position}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <ResumeBadge name={app.resumeName} />
                      </div>
                      {col !== "Offer" && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveNext(app);
                          }}
                          className="inline-flex shrink-0 items-center gap-0.5 rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
                          title="Advance to next stage"
                        >
                          Next
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
              {cards.length === 0 && (
                <div
                  className={`rounded-lg border border-dashed py-6 text-center text-xs transition-colors ${
                    isOver
                      ? "border-indigo-400/70 bg-indigo-500/10 text-indigo-300"
                      : "border-zinc-800/80 text-zinc-500"
                  }`}
                >
                  {isOver ? `Drop to move to ${col}` : "Empty"}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
