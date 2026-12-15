import { useEffect, useRef, useState } from "react";
import {
  Building2,
  Download,
  Kanban,
  LayoutDashboard,
  Plus,
  RotateCcw,
  Table2,
  Upload,
} from "lucide-react";
import { INITIAL_APPLICATIONS, INITIAL_WATCHLIST } from "./data/seed";
import type { JobApplication, TargetCompany } from "./types";
import { exportApplicationsCsv, importNotionCsv } from "./utils/csv";
import { DashboardView } from "./components/DashboardView";
import { TableView } from "./components/TableView";
import { BoardView } from "./components/BoardView";
import { WatchlistView } from "./components/WatchlistView";
import { ApplicationModal } from "./components/ApplicationModal";

const STORAGE_KEY = "ladderx_job_tracker_v1";
const WATCHLIST_KEY = "ladderx_job_watchlist_v1";

type Tab = "dashboard" | "table" | "board" | "watchlist";

export default function App() {
  const [applications, setApplications] = useState<JobApplication[]>(() => {
    try {
      const saved =
        localStorage.getItem(STORAGE_KEY) ||
        localStorage.getItem("sivek_job_tracker_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_APPLICATIONS;
  });

  const [watchlist, setWatchlist] = useState<TargetCompany[]>(() => {
    try {
      const saved =
        localStorage.getItem(WATCHLIST_KEY) ||
        localStorage.getItem("sivek_job_watchlist_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_WATCHLIST;
  });

  const [tab, setTab] = useState<Tab>("dashboard");
  const [editing, setEditing] = useState<JobApplication | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isNewDraft, setIsNewDraft] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(applications));
    } catch {
      // ignore storage errors
    }
  }, [applications]);

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist));
    } catch {
      // ignore storage errors
    }
  }, [watchlist]);

  const handleSave = (app: JobApplication) => {
    setApplications((prev) => {
      const exists = prev.some((p) => p.id === app.id);
      return exists ? prev.map((p) => (p.id === app.id ? app : p)) : [app, ...prev];
    });
  };

  const handleUpdate = (id: string, patch: Partial<JobApplication>) => {
    setApplications((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const handleDelete = (id: string) => {
    setApplications((prev) => prev.filter((p) => p.id !== id));
  };

  const handleQuickAction = (app: JobApplication) => {
    const nextFollowUp = new Date(Date.now() + 5 * 86400000)
      .toISOString()
      .slice(0, 10);
    if (app.status === "To Apply") {
      handleUpdate(app.id, { status: "Applied", followUpDate: nextFollowUp });
    } else if (app.status === "Applied") {
      handleUpdate(app.id, {
        status: "Outreach Sent",
        followUpDate: nextFollowUp,
      });
    } else {
      handleUpdate(app.id, { followUpDate: nextFollowUp });
    }
  };

  const handleLogFromWatchlist = (company: TargetCompany) => {
    const today = new Date().toISOString().slice(0, 10);
    const followUp = new Date(Date.now() + 5 * 86400000)
      .toISOString()
      .slice(0, 10);
    setIsNewDraft(true);
    setEditing({
      id: `app-${Date.now()}`,
      company: company.name,
      position: "Product Designer",
      status: "Applied",
      tier: "Tier 1",
      resumeVersion: company.preferredTrack,
      caseStudy: company.preferredTrack === "Version B" ? "RoseApp" : "Prompt ERP",
      source: "Company Site",
      applicationUrl: company.careersUrl,
      dateApplied: today,
      followUpDate: followUp,
      contactPerson: "",
      contactEmail: "",
      jdNotes: "",
      outreachNote: "",
    });
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const imported = importNotionCsv(text);
    if (imported.length > 0) {
      setApplications((prev) => [...imported, ...prev]);
    }
    e.target.value = "";
  };

  const handleExportCsv = () => {
    const csv = exportApplicationsCsv(applications);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ladderx-tracker-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-6 md:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/logo.png"
              alt="LadderX logo"
              className="h-9 w-9 shrink-0 rounded-lg border border-zinc-800 object-cover"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-zinc-100 md:text-lg">
                LadderX · Job Tracker
              </h1>
              <p className="hidden text-xs text-zinc-400 sm:block">
                Sivek K Raveendran · Version A (Enterprise/AI) & Version B (Consumer/EdTech)
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleImportCsv}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white md:px-3"
              title="Import Notion CSV"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Import Notion CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white md:px-3"
              title="Export CSV"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Reset all applications to the default starter pipeline?"
                  )
                ) {
                  setApplications(INITIAL_APPLICATIONS);
                }
              }}
              className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 sm:inline-flex"
              title="Reset to default starter pipeline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Application</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <div className="mx-auto hidden max-w-7xl gap-1 px-6 md:flex">
          <button
            type="button"
            onClick={() => setTab("dashboard")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
              tab === "dashboard"
                ? "border-indigo-500 text-zinc-100"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => setTab("table")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
              tab === "table"
                ? "border-indigo-500 text-zinc-100"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            All Applications ({applications.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("board")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
              tab === "board"
                ? "border-indigo-500 text-zinc-100"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Kanban className="h-3.5 w-3.5" />
            Status Board
          </button>
          <button
            type="button"
            onClick={() => setTab("watchlist")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
              tab === "watchlist"
                ? "border-indigo-500 text-zinc-100"
                : "border-transparent text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Target Companies ({watchlist.length})
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 pb-24 md:px-6 md:py-6 md:pb-8">
        {tab === "dashboard" && (
          <DashboardView
            applications={applications}
            onSelect={(app) => {
              setIsNewDraft(false);
              setEditing(app);
            }}
            onQuickAction={handleQuickAction}
          />
        )}
        {tab === "table" && (
          <TableView
            applications={applications}
            onSelect={(app) => setEditing(app)}
            onUpdate={handleUpdate}
          />
        )}
        {tab === "board" && (
          <BoardView
            applications={applications}
            onSelect={(app) => setEditing(app)}
            onUpdate={handleUpdate}
          />
        )}
        {tab === "watchlist" && (
          <WatchlistView
            companies={watchlist}
            onAdd={(c) => setWatchlist((prev) => [c, ...prev])}
            onMarkChecked={(id) => {
              const today = new Date().toISOString().slice(0, 10);
              setWatchlist((prev) =>
                prev.map((c) =>
                  c.id === id ? { ...c, lastChecked: today } : c
                )
              );
            }}
            onDelete={(id) =>
              setWatchlist((prev) => prev.filter((c) => c.id !== id))
            }
            onLogApplication={handleLogFromWatchlist}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-zinc-800 bg-zinc-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <button
          type="button"
          onClick={() => setTab("dashboard")}
          className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
            tab === "dashboard" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          Dashboard
        </button>
        <button
          type="button"
          onClick={() => setTab("table")}
          className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
            tab === "table" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <Table2 className="h-4 w-4" />
          Apps ({applications.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("board")}
          className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
            tab === "board" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <Kanban className="h-4 w-4" />
          Board
        </button>
        <button
          type="button"
          onClick={() => setTab("watchlist")}
          className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
            tab === "watchlist" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Targets
        </button>
      </nav>

      {(isCreating || editing) && (
        <ApplicationModal
          initial={editing}
          isNew={isCreating || isNewDraft}
          onClose={() => {
            setIsCreating(false);
            setIsNewDraft(false);
            setEditing(null);
          }}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
