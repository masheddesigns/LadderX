import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Bug,
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Github,
  Globe,
  History,
  LogOut,
  Mail,
  Pencil,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import pkg from "../../package.json";
import type {
  DriveRevisionInfo,
  GoogleUserProfile,
} from "../utils/googleDriveSync";
import { GoogleIcon } from "./GoogleIcon";

interface SupportModalProps {
  counts: {
    resumes: number;
    applications: number;
    watchlist: number;
  };
  user: GoogleUserProfile | null;
  isTokenValid: boolean;
  cloudBackupInfo: {
    applications: number;
    resumes: number;
    watchlist: number;
    updatedAt: string;
    inSync: boolean;
  } | null;
  syncStatus: "idle" | "syncing" | "synced" | "error";
  lastSyncedAt: string;
  syncError: string;
  onSignIn: () => void;
  onSyncNow: () => void;
  onForcePull: () => void;
  onListRevisions: () => Promise<DriveRevisionInfo[]>;
  onRestoreRevision: (rev: DriveRevisionInfo) => void;
  onHardRefresh: () => void;
  onSignOut: () => void;
  onImportBackup: () => void;
  onExportBackup: () => void;
  onClearAll: () => void;
  autoExpireDays?: number;
  onChangeAutoExpireDays?: (days: number) => void;
  onOpenOnboarding?: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
  onClose: () => void;
}

const GITHUB_URL = "https://github.com/masheddesigns/LadderX";
const BUG_URL = "https://github.com/masheddesigns/LadderX/issues/new";
const DEVELOPER_WEBSITE_URL = "https://sivek.vercel.app/";
const SUPPORT_EMAIL = "mashingdesigns@gmail.com";
const VERSION_KEY = "ladderx_app_version";
const DEFAULT_VERSION = `v${pkg.version}`;

export function SupportModal({
  counts,
  user,
  isTokenValid,
  cloudBackupInfo,
  syncStatus,
  lastSyncedAt,
  syncError,
  onSignIn,
  onSyncNow,
  onForcePull,
  onListRevisions,
  onRestoreRevision,
  onHardRefresh,
  onSignOut,
  onImportBackup,
  onExportBackup,
  onClearAll,
  autoExpireDays = 21,
  onChangeAutoExpireDays,
  onOpenOnboarding,
  onOpenPrivacy,
  onOpenTerms,
  onClose,
}: SupportModalProps) {
  const [copied, setCopied] = useState(false);
  const [version, setVersion] = useState<string>(() => {
    try {
      return localStorage.getItem(VERSION_KEY) || DEFAULT_VERSION;
    } catch {
      return DEFAULT_VERSION;
    }
  });
  const [editingVersion, setEditingVersion] = useState(false);
  const [versionDraft, setVersionDraft] = useState(version);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [loadingRevisions, setLoadingRevisions] = useState(false);
  const [revisions, setRevisions] = useState<DriveRevisionInfo[]>([]);

  const handleToggleHistory = async () => {
    if (revisionsOpen) {
      setRevisionsOpen(false);
      return;
    }
    setRevisionsOpen(true);
    setLoadingRevisions(true);
    try {
      const list = await onListRevisions();
      setRevisions(list);
    } finally {
      setLoadingRevisions(false);
    }
  };

  const saveVersion = (next: string) => {
    const cleaned = next.trim() || DEFAULT_VERSION;
    setVersion(cleaned);
    setVersionDraft(cleaned);
    setEditingVersion(false);
    try {
      if (cleaned === DEFAULT_VERSION) {
        localStorage.removeItem(VERSION_KEY);
      } else {
        localStorage.setItem(VERSION_KEY, cleaned);
      }
    } catch {
      // ignore storage errors
    }
  };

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
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="LadderX"
              className="h-10 w-10 rounded-xl border border-zinc-800 object-cover"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-zinc-100">
                  About LadderX
                </h2>
                {editingVersion ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveVersion(versionDraft);
                    }}
                    className="inline-flex items-center gap-1"
                  >
                    <input
                      autoFocus
                      value={versionDraft}
                      onChange={(e) => setVersionDraft(e.target.value)}
                      placeholder={DEFAULT_VERSION}
                      className="w-24 rounded-md border border-indigo-500/60 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-100 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-indigo-500"
                    >
                      Save
                    </button>
                    {version !== DEFAULT_VERSION && (
                      <button
                        type="button"
                        onClick={() => saveVersion(DEFAULT_VERSION)}
                        className="rounded-md border border-zinc-700 p-1 text-zinc-400 hover:text-zinc-200"
                        title={`Reset to ${DEFAULT_VERSION}`}
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setVersionDraft(version);
                      setEditingVersion(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300 hover:border-zinc-700 hover:text-white"
                    title="Edit version"
                  >
                    <span>{version}</span>
                    <Pencil className="h-2.5 w-2.5 text-zinc-400" />
                  </button>
                )}
              </div>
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

        {/* Google Drive Sync / Account Card */}
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 text-xs">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  {user.picture ? (
                    <img
                      src={user.picture}
                      alt={user.name}
                      className="h-8 w-8 rounded-full border border-zinc-700"
                    />
                  ) : (
                    <Cloud className="h-5 w-5 text-indigo-400" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-medium text-zinc-100">
                      {user.name}
                    </div>
                    <div className="truncate text-[11px] text-zinc-400">
                      {user.email}
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    !isTokenValid
                      ? "bg-amber-500/15 text-amber-300"
                      : syncStatus === "syncing"
                        ? "bg-indigo-500/15 text-indigo-300"
                        : syncStatus === "error"
                          ? "bg-rose-500/15 text-rose-300"
                          : "bg-emerald-500/15 text-emerald-300"
                  }`}
                >
                  {!isTokenValid
                    ? "Reconnect needed"
                    : syncStatus === "syncing"
                      ? "Checking..."
                      : syncStatus === "error"
                        ? "Sync issue"
                        : cloudBackupInfo?.inSync
                          ? "Up to date"
                          : "Drive Connected"}
                </span>
              </div>
              {cloudBackupInfo && (
                <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-2 text-[11px] text-zinc-300">
                  <span>
                    Drive:{" "}
                    <strong>{cloudBackupInfo.resumes}</strong> resumes ·{" "}
                    <strong>{cloudBackupInfo.applications}</strong> apps ·{" "}
                    <strong>{cloudBackupInfo.watchlist}</strong> targets
                    {cloudBackupInfo.updatedAt
                      ? ` (${new Date(cloudBackupInfo.updatedAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })})`
                      : ""}
                  </span>
                  <span
                    className={`font-medium ${
                      cloudBackupInfo.inSync
                        ? "text-emerald-400"
                        : "text-amber-300"
                    }`}
                  >
                    {cloudBackupInfo.inSync ? "Matches device" : "Differs"}
                  </span>
                </div>
              )}
              {syncError && (
                <p className="text-[11px] text-rose-300">{syncError}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-2.5">
                <span className="text-[11px] text-zinc-500">
                  {lastSyncedAt
                    ? `Checked: ${lastSyncedAt}`
                    : !isTokenValid
                      ? "Tap Check & Sync to reconnect"
                      : "Auto-syncs to Google Drive"}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onSyncNow}
                    disabled={syncStatus === "syncing"}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
                    title="Check Drive for newer backup or upload local changes"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${syncStatus === "syncing" ? "animate-spin" : ""}`}
                    />
                    Check &amp; Sync
                  </button>
                  <button
                    type="button"
                    onClick={onForcePull}
                    disabled={syncStatus === "syncing"}
                    className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] text-indigo-300 hover:bg-indigo-500/20 disabled:opacity-50"
                    title="Download and load the latest backup from Google Drive onto this device"
                  >
                    <Download className="h-3 w-3" />
                    Pull Latest
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleHistory()}
                    disabled={syncStatus === "syncing" || loadingRevisions}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"
                    title="View and restore previous Drive backup versions"
                  >
                    <History className="h-3 w-3" />
                    History
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-800 px-2 py-1 text-[11px] text-zinc-400 hover:text-rose-300"
                    title="Sign out"
                  >
                    <LogOut className="h-3 w-3" />
                  </button>
                </div>
              </div>
              {revisionsOpen && (
                <div className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-950/80 p-2.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-zinc-300">
                    <span>Drive Version History</span>
                    {loadingRevisions && (
                      <span className="text-zinc-500">Loading...</span>
                    )}
                  </div>
                  {!loadingRevisions && revisions.length === 0 ? (
                    <p className="text-[11px] text-zinc-500">
                      No previous backup revisions found in Google Drive.
                    </p>
                  ) : (
                    <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                      {revisions.slice(0, 15).map((rev, idx) => (
                        <div
                          key={`${rev.fileId}-${rev.revisionId}`}
                          className="flex items-center justify-between gap-2 rounded-md border border-zinc-800/70 bg-zinc-900/60 px-2 py-1.5 text-[11px]"
                        >
                          <div className="min-w-0 truncate text-zinc-300">
                            {rev.modifiedTime
                              ? new Date(rev.modifiedTime).toLocaleString([], {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "Unknown time"}
                            {idx === 0 && (
                              <span className="ml-1.5 text-[10px] text-zinc-500">
                                (latest)
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onRestoreRevision(rev)}
                            disabled={syncStatus === "syncing"}
                            className="shrink-0 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-medium text-zinc-100">
                  Google Drive Cloud Sync
                </div>
                <div className="text-[11px] text-zinc-400">
                  Sync resumes &amp; tracker privately across devices
                </div>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-neutral-100"
              >
                <GoogleIcon className="h-3.5 w-3.5 shrink-0" />
                Sign in
              </button>
            </div>
          )}
        </div>

        {/* Local Storage Snapshot & Mobile Data Controls */}
        <div className="mt-4 space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 text-xs text-zinc-300">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="truncate tabular-nums">
                Local: <strong>{counts.resumes}</strong> resumes ·{" "}
                <strong>{counts.applications}</strong> apps ·{" "}
                <strong>{counts.watchlist}</strong> targets
              </span>
            </div>
            {(counts.resumes > 0 ||
              counts.applications > 0 ||
              counts.watchlist > 0) && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                title="Delete all resumes, applications, and targets"
              >
                <Trash2 className="h-3 w-3" />
                Delete All
              </button>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-2.5 text-[11px]">
            <span className="text-zinc-400">
              Auto-mark Applied as Ghosted
            </span>
            <select
              value={autoExpireDays}
              onChange={(e) =>
                onChangeAutoExpireDays?.(Number(e.target.value))
              }
              className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value={14}>After 14 days</option>
              <option value={21}>After 21 days (Recommended)</option>
              <option value={30}>After 30 days</option>
              <option value={60}>After 60 days</option>
              <option value={0}>Never (Keep all)</option>
            </select>
          </div>
          <div className="flex items-center gap-2 border-t border-zinc-800/80 pt-2.5 sm:hidden">
            <button
              type="button"
              onClick={onImportBackup}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-zinc-700"
            >
              <Upload className="h-3.5 w-3.5" />
              Import CSV/JSON
            </button>
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-zinc-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export Backup
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-2.5 text-[11px]">
            <span className="text-zinc-400">
              Stuck on an older cached version?
            </span>
            <button
              type="button"
              onClick={onHardRefresh}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
              title="Clear PWA cache and reload the latest version of LadderX"
            >
              <RotateCcw className="h-3 w-3" />
              Hard Refresh App
            </button>
          </div>
        </div>

        {/* Action Links */}
        <div className="mt-4 space-y-2">
          <a
            href={DEVELOPER_WEBSITE_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs transition hover:border-zinc-700 hover:bg-zinc-900"
          >
            <span className="flex items-center gap-3">
              <Globe className="h-4 w-4 text-emerald-400" />
              <span>
                <span className="block font-medium text-zinc-100">
                  Developer Website
                </span>
                <span className="text-[11px] text-zinc-400">
                  Sivek K Raveendran · sivek.vercel.app
                </span>
              </span>
            </span>
            <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
          </a>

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
        <div className="mt-4 flex items-center justify-between border-t border-zinc-800/80 pt-3 text-[11px] text-zinc-500">
          <div className="flex items-center gap-3">
            <span>Privacy-first</span>
            {onOpenOnboarding && (
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="text-indigo-400 hover:underline"
              >
                Quick Start Guide
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPrivacy();
              }}
              className="text-indigo-400 hover:underline"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTerms();
              }}
              className="text-indigo-400 hover:underline"
            >
              Terms
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
