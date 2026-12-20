import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpDown, ChevronRight, GripVertical } from "lucide-react";
import { STATUS_ORDER, type ApplicationStatus, type JobApplication } from "../types";
import {
  ResumeBadge,
  STATUS_STYLES,
  STATUS_THEME,
  TierBadge,
} from "./StatusBadge";

interface BoardViewProps {
  applications: JobApplication[];
  onSelect: (app: JobApplication) => void;
  onUpdate: (id: string, patch: Partial<JobApplication>) => void;
}

type BoardSort = "newest" | "fit" | "tier" | "company";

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
  const [statusTab, setStatusTab] = useState<"ALL" | ApplicationStatus>("ALL");
  const [sortBy, setSortBy] = useState<BoardSort>("newest");

  const sortedApps = useMemo(() => {
    const copy = [...applications];
    copy.sort((a, b) => {
      if (sortBy === "fit") {
        return (b.fitScore ?? 0) - (a.fitScore ?? 0);
      }
      if (sortBy === "tier") {
        const tierOrder: Record<string, number> = {
          "Tier 1": 0,
          "Tier 2": 1,
          "Tier 3": 2,
        };
        const diff = (tierOrder[a.tier] ?? 9) - (tierOrder[b.tier] ?? 9);
        if (diff !== 0) return diff;
        return (b.dateApplied || "").localeCompare(a.dateApplied || "");
      }
      if (sortBy === "company") {
        return a.company.localeCompare(b.company);
      }
      return (b.dateApplied || "").localeCompare(a.dateApplied || "");
    });
    return copy;
  }, [applications, sortBy]);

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

  const activeTotal = applications.filter((a) =>
    BOARD_COLUMNS.includes(a.status)
  ).length;

  return (
    <div className="space-y-4">
      {/* Status Sub-Tabs & Sort Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
          <button
            type="button"
            onClick={() => setStatusTab("ALL")}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
              statusTab === "ALL"
                ? "border-indigo-500/50 bg-indigo-500/20 text-indigo-200"
                : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
            }`}
          >
            All Active
            <span className="rounded-full bg-zinc-950/70 px-1.5 py-0.2 text-[10px] tabular-nums">
              {activeTotal}
            </span>
          </button>
          {STATUS_ORDER.map((st) => {
            const count = applications.filter((a) => a.status === st).length;
            const isSelected = statusTab === st;
            const theme = STATUS_THEME[st];
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusTab(st)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  isSelected
                    ? STATUS_STYLES[st]
                    : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} />
                {st}
                <span className="rounded-full bg-zinc-950/60 px-1.5 text-[10px] tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <label className="inline-flex shrink-0 items-center gap-1.5 self-end rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-xs text-zinc-300 sm:self-auto">
          <ArrowUpDown className="h-3.5 w-3.5 text-zinc-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as BoardSort)}
            className="bg-transparent text-xs text-zinc-100 focus:outline-none"
          >
            <option value="newest">Newest Applied</option>
            <option value="fit">Highest JD Fit</option>
            <option value="tier">Tier 1 First</option>
            <option value="company">Company A–Z</option>
          </select>
        </label>
      </div>

      {statusTab !== "ALL" ? (
        (() => {
          const cards = sortedApps.filter((a) => a.status === statusTab);
          const theme = STATUS_THEME[statusTab];
          if (cards.length === 0) {
            return (
              <div className="rounded-xl border border-dashed border-zinc-800 py-12 text-center text-xs text-zinc-500">
                No applications in <strong>{statusTab}</strong>.
              </div>
            );
          }
          return (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((app) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  key={app.id}
                  onClick={() => onSelect(app)}
                  className={`cursor-pointer rounded-xl border border-l-2 border-zinc-800 bg-zinc-950/85 p-3.5 transition hover:border-zinc-700 ${theme.cardAccent}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate text-sm font-medium text-zinc-100">
                      {app.company}
                    </span>
                    <TierBadge tier={app.tier} />
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
                    {app.position}
                    {app.salary ? ` · ${app.salary}` : ""}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 overflow-hidden">
                      <ResumeBadge name={app.resumeName} />
                    </div>
                    <select
                      value={app.status}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onUpdate(app.id, {
                          status: e.target.value as ApplicationStatus,
                        })
                      }
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium focus:outline-none ${STATUS_STYLES[app.status]}`}
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </motion.div>
              ))}
            </div>
          );
        })()
      ) : (
    <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
      {BOARD_COLUMNS.map((col) => {
        const cards = sortedApps.filter((a) => a.status === col);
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
      )}
    </div>
  );
}
