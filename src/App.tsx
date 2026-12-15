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

const STORAGE_KEY = "sivek_job_tracker_v1";
const WATCHLIST_KEY = "sivek_job_watchlist_v1";

type Tab = "dashboard" | "table" | "board" | "watchlist";

export default function App() {
  const [applications, setApplications] = useState<JobApplication[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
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
      const saved = localStorage.getItem(WATCHLIST_KEY);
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

  const handleLogFromWatchlist = (company: TargetCompany) => {
    const today = new Date().toISOString().slice(0, 10);
    const followUp = new Date(Date.now() + 5 * 86400000)
      .toISOString()
      .slice(0, 10);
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
    a.download = `sivek-job-tracker-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-100">
              HireX · Job Application Tracker
            </h1>
            <p className="text-xs text-zinc-400">
              Sivek K Raveendran · Version A (Enterprise/AI) & Version B (Consumer/EdTech)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Notion CSV
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setApplications(INITIAL_APPLICATIONS)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
              title="Reset to default starter pipeline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              New Application
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-1 px-6">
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

      <main className="mx-auto max-w-7xl px-6 py-6">
        {tab === "dashboard" && (
          <DashboardView
            applications={applications}
            onSelect={(app) => setEditing(app)}
            onQuickStatus={(id, status) => handleUpdate(id, { status })}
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

      {(isCreating || editing) && (
        <ApplicationModal
          initial={editing}
          onClose={() => {
            setIsCreating(false);
            setEditing(null);
          }}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
