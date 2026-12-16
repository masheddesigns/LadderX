import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Building2,
  Download,
  FileText,
  HelpCircle,
  Kanban,
  LayoutDashboard,
  Plus,
  Table2,
  Trash2,
  Upload,
} from "lucide-react";
import {
  DEMO_APPLICATIONS,
  DEMO_RESUMES,
  DEMO_WATCHLIST,
} from "./data/seed";
import type { JobApplication, ResumeDocument, TargetCompany } from "./types";
import { exportApplicationsCsv, importApplicationsCsv } from "./utils/csv";
import { DashboardView } from "./components/DashboardView";
import { TableView } from "./components/TableView";
import { BoardView } from "./components/BoardView";
import { WatchlistView } from "./components/WatchlistView";
import { ResumesView } from "./components/ResumesView";
import { ApplicationModal } from "./components/ApplicationModal";
import { SupportModal } from "./components/SupportModal";

const APPS_KEY = "ladderx_apps_v2";
const RESUMES_KEY = "ladderx_resumes_v2";
const WATCHLIST_KEY = "ladderx_watchlist_v2";

type Tab = "dashboard" | "table" | "board" | "watchlist" | "resumes";

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as T;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export default function App() {
  const [applications, setApplications] = useState<JobApplication[]>(() =>
    loadJson(APPS_KEY, [])
  );
  const [resumes, setResumes] = useState<ResumeDocument[]>(() =>
    loadJson(RESUMES_KEY, [])
  );
  const [watchlist, setWatchlist] = useState<TargetCompany[]>(() =>
    loadJson(WATCHLIST_KEY, [])
  );

  const [tab, setTab] = useState<Tab>("dashboard");
  const [editing, setEditing] = useState<JobApplication | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isNewDraft, setIsNewDraft] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(APPS_KEY, JSON.stringify(applications));
    } catch {
      // ignore storage errors
    }
  }, [applications]);

  useEffect(() => {
    try {
      localStorage.setItem(RESUMES_KEY, JSON.stringify(resumes));
    } catch {
      // ignore storage errors
    }
  }, [resumes]);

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

  const handleSaveResume = (resume: ResumeDocument) => {
    setResumes((prev) => {
      const exists = prev.some((r) => r.id === resume.id);
      return exists
        ? prev.map((r) => (r.id === resume.id ? resume : r))
        : [...prev, resume];
    });
  };

  const handleDeleteResume = (id: string) => {
    setResumes((prev) => prev.filter((r) => r.id !== id));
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
    const matchedResume = resumes.find(
      (r) => r.id === company.preferredResumeId
    );
    setIsNewDraft(true);
    setEditing({
      id: `app-${Date.now()}`,
      company: company.name,
      position: "",
      status: "Applied",
      tier: "Tier 1",
      resumeId: matchedResume?.id ?? company.preferredResumeId,
      resumeName: matchedResume?.name ?? company.preferredResumeName,
      portfolioLink: matchedResume?.portfolioUrl ?? "",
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

  const handleLoadDemo = () => {
    setResumes(DEMO_RESUMES);
    setApplications(DEMO_APPLICATIONS);
    setWatchlist(DEMO_WATCHLIST);
  };

  const handleClearAll = () => {
    if (
      window.confirm(
        "Clear all applications, resumes, and target companies from this browser?"
      )
    ) {
      setApplications([]);
      setResumes([]);
      setWatchlist([]);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (file.name.endsWith(".json")) {
      try {
        const data = JSON.parse(text);
        if (Array.isArray(data.applications)) setApplications(data.applications);
        if (Array.isArray(data.resumes)) setResumes(data.resumes);
        if (Array.isArray(data.watchlist)) setWatchlist(data.watchlist);
      } catch {
        // ignore invalid json
      }
    } else {
      const imported = importApplicationsCsv(text, resumes);
      if (imported.length > 0) {
        setApplications((prev) => [...imported, ...prev]);
      }
    }
    e.target.value = "";
  };

  const handleExportBackup = () => {
    const payload = JSON.stringify(
      { applications, resumes, watchlist },
      null,
      2
    );
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ladderx-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = exportApplicationsCsv(applications);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ladderx-apps-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="print-root min-h-screen bg-zinc-950 text-zinc-100">
      <header className="no-print sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-6 md:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/logo.png"
              alt="LadderX logo"
              className="h-9 w-9 shrink-0 rounded-lg border border-zinc-800 object-cover"
            />
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-zinc-100 md:text-lg">
                LadderX
              </h1>
              <p className="hidden text-xs text-zinc-400 sm:block">
                Resume Builder · JD Fit Scorer · Application Tracker
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white md:px-3"
              title="Import CSV or LadderX JSON backup"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white md:px-3"
              title="Download full JSON backup"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Backup</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white md:inline-flex"
              title="Export Applications CSV"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:border-zinc-700 hover:text-rose-300 sm:inline-flex"
              title="Clear workspace"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
              title="About, GitHub, Report Bug & Support"
              aria-label="About and Support"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => {
                setIsNewDraft(false);
                setIsCreating(true);
              }}
              className="inline-flex select-none items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Application</span>
              <span className="sm:hidden">Add</span>
            </motion.button>
          </div>
        </div>

        {/* Desktop Navigation Tabs with gliding indicator */}
        <div className="mx-auto hidden max-w-7xl gap-1 px-6 md:flex">
          {(
            [
              { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
              {
                id: "resumes",
                label: `Resumes (${resumes.length})`,
                icon: FileText,
              },
              {
                id: "table",
                label: `Applications (${applications.length})`,
                icon: Table2,
              },
              { id: "board", label: "Board", icon: Kanban },
              {
                id: "watchlist",
                label: `Targets (${watchlist.length})`,
                icon: Building2,
              },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const isActive = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative inline-flex select-none items-center gap-2 px-3 py-2.5 text-xs font-medium transition ${
                  isActive
                    ? "text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
                {isActive && (
                  <motion.span
                    layoutId="desktop-nav-indicator"
                    transition={{ type: "spring", stiffness: 450, damping: 34 }}
                    className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-indigo-400"
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 pb-24 md:px-6 md:py-6 md:pb-8 print:p-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            {tab === "dashboard" && (
              <DashboardView
                applications={applications}
                resumes={resumes}
                onSelect={(app) => {
                  setIsNewDraft(false);
                  setEditing(app);
                }}
                onQuickAction={handleQuickAction}
                onNewApplication={() => {
                  setIsNewDraft(false);
                  setIsCreating(true);
                }}
                onOpenResumes={() => setTab("resumes")}
                onLoadDemo={handleLoadDemo}
              />
            )}
            {tab === "resumes" && (
              <ResumesView
                resumes={resumes}
                onSaveResume={handleSaveResume}
                onDeleteResume={handleDeleteResume}
              />
            )}
            {tab === "table" && (
              <TableView
                applications={applications}
                resumes={resumes}
                onSelect={(app) => {
                  setIsNewDraft(false);
                  setEditing(app);
                }}
                onUpdate={handleUpdate}
              />
            )}
            {tab === "board" && (
              <BoardView
                applications={applications}
                onSelect={(app) => {
                  setIsNewDraft(false);
                  setEditing(app);
                }}
                onUpdate={handleUpdate}
              />
            )}
            {tab === "watchlist" && (
              <WatchlistView
                companies={watchlist}
                resumes={resumes}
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
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="no-print mx-auto hidden max-w-7xl items-center justify-between border-t border-zinc-800/70 px-6 py-4 text-xs text-zinc-500 md:flex">
        <span>LadderX · Local-first Resume Builder &amp; Job Tracker</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setSupportOpen(true)}
            className="hover:text-zinc-300"
          >
            About
          </button>
          <a
            href="https://github.com/masheddesigns/LadderX"
            target="_blank"
            rel="noreferrer"
            className="hover:text-zinc-300"
          >
            GitHub
          </a>
          <a
            href="https://github.com/masheddesigns/LadderX/issues/new"
            target="_blank"
            rel="noreferrer"
            className="hover:text-zinc-300"
          >
            Report Bug
          </a>
          <a
            href="mailto:mashingdesigns@gmail.com?subject=LadderX%20Support"
            className="hover:text-zinc-300"
          >
            Email Support
          </a>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-zinc-800 bg-zinc-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <button
          type="button"
          onClick={() => setTab("dashboard")}
          className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${
            tab === "dashboard" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          Home
        </button>
        <button
          type="button"
          onClick={() => setTab("resumes")}
          className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${
            tab === "resumes" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <FileText className="h-4 w-4" />
          Resumes
        </button>
        <button
          type="button"
          onClick={() => setTab("table")}
          className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${
            tab === "table" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <Table2 className="h-4 w-4" />
          Apps
        </button>
        <button
          type="button"
          onClick={() => setTab("board")}
          className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${
            tab === "board" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <Kanban className="h-4 w-4" />
          Board
        </button>
        <button
          type="button"
          onClick={() => setTab("watchlist")}
          className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${
            tab === "watchlist" ? "text-indigo-400" : "text-zinc-400"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Targets
        </button>
      </nav>

      <AnimatePresence>
        {supportOpen && (
          <SupportModal
            counts={{
              resumes: resumes.length,
              applications: applications.length,
              watchlist: watchlist.length,
            }}
            onClose={() => setSupportOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(isCreating || editing) && (
          <ApplicationModal
            initial={editing}
            resumes={resumes}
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
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
