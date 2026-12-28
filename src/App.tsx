import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Building2,
  CheckCircle2,
  Cloud,
  Download,
  FileText,
  HelpCircle,
  LayoutDashboard,
  Loader2,
  Plus,
  Table2,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import {
  DEMO_APPLICATIONS,
  DEMO_RESUMES,
  DEMO_WATCHLIST,
} from "./data/seed";
import {
  normalizeApplicationStatus,
  type ApplicationStatus,
  type JobApplication,
  type MasterProfile,
  type ResumeDocument,
  type TargetCompany,
} from "./types";
import { exportApplicationsCsv, importApplicationsCsv } from "./utils/csv";
import {
  clearStoredGoogleToken,
  fetchGoogleUserProfile,
  listGoogleDriveRevisions,
  loadFromGoogleDrive,
  loadGoogleDriveRevision,
  loadStoredGoogleToken,
  requestGoogleAccessToken,
  saveToGoogleDrive,
  type DeletedTombstone,
  type DriveRevisionInfo,
  type GoogleUserProfile,
} from "./utils/googleDriveSync";
import { mergeCloudAndLocal, pruneTombstones } from "./utils/cloudMerge";
import { DashboardView } from "./components/DashboardView";
import { TableView } from "./components/TableView";
import { WatchlistView } from "./components/WatchlistView";
import { ResumesView } from "./components/ResumesView";
import { ProfileView } from "./components/ProfileView";
import {
  createEmptyMasterProfile,
  mergeAllResumesIntoMasterProfile,
} from "./utils/profileGapAnalysis";
import {
  ApplicationModal,
  type PasteImportPayload,
} from "./components/ApplicationModal";
import { SupportModal } from "./components/SupportModal";
import { PrivacyModal } from "./components/PrivacyModal";
import { TermsModal } from "./components/TermsModal";
import { GoogleIcon } from "./components/GoogleIcon";
import { SharedResumeView } from "./components/SharedResumeView";
import {
  OnboardingModal,
  type OnboardingDestination,
} from "./components/OnboardingModal";
import {
  decodeSharedResume,
  getShareTokenFromLocation,
} from "./utils/shareResume";
import {
  findDuplicateApplication,
  inferAppLocationAndMode,
  parseApplicationText,
} from "./utils/applicationParser";

const APPS_KEY = "ladderx_apps_v2";
const RESUMES_KEY = "ladderx_resumes_v2";
const WATCHLIST_KEY = "ladderx_watchlist_v2";
const MASTER_PROFILE_KEY = "ladderx_master_profile_v1";
const TOMBSTONES_KEY = "ladderx_deleted_tombstones_v1";

type Tab = "dashboard" | "table" | "watchlist" | "resumes" | "profile";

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
    loadJson<JobApplication[]>(APPS_KEY, []).map((app) => ({
      ...app,
      status: normalizeApplicationStatus(app.status),
    }))
  );
  const [resumes, setResumes] = useState<ResumeDocument[]>(() =>
    loadJson(RESUMES_KEY, [])
  );
  const [watchlist, setWatchlist] = useState<TargetCompany[]>(() =>
    loadJson(WATCHLIST_KEY, [])
  );
  const [masterProfile, setMasterProfile] = useState<MasterProfile>(() => {
    try {
      const raw = localStorage.getItem(MASTER_PROFILE_KEY);
      if (raw) {
        return {
          ...createEmptyMasterProfile(),
          ...(JSON.parse(raw) as Partial<MasterProfile>),
        };
      }
    } catch {
      // ignore storage errors
    }
    const base = createEmptyMasterProfile();
    const existingResumes = loadJson<ResumeDocument[]>(RESUMES_KEY, []);
    return existingResumes.length > 0
      ? mergeAllResumesIntoMasterProfile(base, existingResumes)
      : base;
  });

  const [tab, setTab] = useState<Tab>("dashboard");
  const [tableStatusFilter, setTableStatusFilter] = useState<
    "ALL" | ApplicationStatus
  >("ALL");
  const [editing, setEditing] = useState<JobApplication | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isNewDraft, setIsNewDraft] = useState(false);
  const [globalPastePayload, setGlobalPastePayload] =
    useState<PasteImportPayload | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState("");
  const [onboardingOpen, setOnboardingOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const done = localStorage.getItem("ladderx_onboarded");
      const hasData =
        loadJson(APPS_KEY, []).length > 0 ||
        loadJson(RESUMES_KEY, []).length > 0;
      const params = new URLSearchParams(window.location.search);
      const isIncoming =
        Boolean(getShareTokenFromLocation()) ||
        params.has("url") ||
        params.has("text") ||
        params.has("title");
      return !done && !hasData && !isIncoming;
    } catch {
      return false;
    }
  });

  const [privacyOpen, setPrivacyOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      window.location.pathname === "/privacy" ||
      window.location.hash === "#privacy"
    );
  });
  const [termsOpen, setTermsOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      window.location.pathname === "/terms" || window.location.hash === "#terms"
    );
  });

  useEffect(() => {
    const onGlobalPaste = (e: ClipboardEvent) => {
      if (
        isCreating ||
        editing ||
        supportOpen ||
        privacyOpen ||
        termsOpen ||
        onboardingOpen
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isEditable) return;

      const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith("image/")
      );
      if (files.length > 0) {
        e.preventDefault();
        setGlobalPastePayload({ id: Date.now(), files });
        setEditing(null);
        setIsNewDraft(false);
        setIsCreating(true);
        return;
      }

      const text = e.clipboardData?.getData("text/plain")?.trim();
      if (text) {
        e.preventDefault();
        setGlobalPastePayload({ id: Date.now(), text });
        setEditing(null);
        setIsNewDraft(false);
        setIsCreating(true);
      }
    };
    window.addEventListener("paste", onGlobalPaste);
    return () => window.removeEventListener("paste", onGlobalPaste);
  }, [isCreating, editing, supportOpen, privacyOpen, termsOpen, onboardingOpen]);
  const [googleToken, setGoogleToken] = useState<string>(() =>
    loadStoredGoogleToken()
  );
  const [googleUser, setGoogleUser] = useState<GoogleUserProfile | null>(() => {
    try {
      const raw = localStorage.getItem("ladderx_google_user");
      return raw ? (JSON.parse(raw) as GoogleUserProfile) : null;
    } catch {
      return null;
    }
  });
  const [syncStatus, setSyncStatus] = useState<
    "idle" | "syncing" | "synced" | "error"
  >("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState("");
  const [syncError, setSyncError] = useState("");
  const [cloudBackupInfo, setCloudBackupInfo] = useState<{
    applications: number;
    resumes: number;
    watchlist: number;
    updatedAt: string;
    inSync: boolean;
  } | null>(null);
  const [sharedResume, setSharedResume] = useState<ResumeDocument | null>(null);
  const [autoExpireDays, setAutoExpireDays] = useState<number>(() => {
    try {
      const raw = localStorage.getItem("ladderx_auto_expire_ghosted");
      if (raw === "0") return 0;
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : 21;
    } catch {
      return 21;
    }
  });
  const [statusToast, setStatusToast] = useState<{
    id: number;
    company: string;
    status: string;
    phase: "updating" | "done";
  } | null>(null);
  const toastTimersRef = useRef<{ done?: number; clear?: number }>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const skipNextAutoSync = useRef(false);
  const hasMountedDataRef = useRef(false);
  const hasMountedTimestampRef = useRef(false);
  const skipNextTimestampUpdate = useRef(false);
  const syncInFlightRef = useRef(false);
  const [deletedTombstones, setDeletedTombstones] = useState<
    DeletedTombstone[]
  >(() => pruneTombstones(loadJson<DeletedTombstone[]>(TOMBSTONES_KEY, [])));
  const lastPullCheckRef = useRef(0);
  const googleTokenRef = useRef(googleToken);
  googleTokenRef.current = googleToken;
  const latestDataRef = useRef({
    applications,
    resumes,
    watchlist,
    masterProfile,
    deletedTombstones,
  });
  latestDataRef.current = {
    applications,
    resumes,
    watchlist,
    masterProfile,
    deletedTombstones,
  };

  useEffect(() => {
    const loadShare = async () => {
      const token = getShareTokenFromLocation();
      if (!token) {
        setSharedResume(null);
        return;
      }
      const decoded = await decodeSharedResume(token);
      setSharedResume(decoded);
    };
    void loadShare();
    window.addEventListener("hashchange", loadShare);
    return () => window.removeEventListener("hashchange", loadShare);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.has("share")) return;
    const sharedText = [
      params.get("title"),
      params.get("text"),
      params.get("url"),
    ]
      .filter(Boolean)
      .join("\n")
      .trim();
    if (!sharedText) return;

    window.history.replaceState(null, "", "/");
    void (async () => {
      const parsed = await parseApplicationText(sharedText);
      const today = new Date().toISOString().slice(0, 10);
      const followUp = new Date(Date.now() + 5 * 86400000)
        .toISOString()
        .slice(0, 10);
      const defaultRes = resumes[0];
      setTab("table");
      setIsNewDraft(true);
      setEditing({
        id: `app-${Date.now()}`,
        company: parsed.company ?? "",
        position: parsed.position ?? "",
        status: parsed.status ?? "Saved",
        tier: "Tier 1",
        resumeId: defaultRes?.id ?? "",
        resumeName: defaultRes?.name ?? "Default Resume",
        portfolioLink: defaultRes?.portfolioUrl ?? "",
        source: parsed.source ?? "LinkedIn",
        applicationUrl: parsed.applicationUrl ?? "",
        dateApplied: today,
        followUpDate: parsed.followUpDate ?? followUp,
        contactPerson: parsed.contactPerson ?? "",
        contactEmail: parsed.contactEmail ?? "",
        jdNotes: parsed.jdNotes ?? sharedText,
        outreachNote: "",
      });
    })();
  }, []);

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

  useEffect(() => {
    try {
      localStorage.setItem(MASTER_PROFILE_KEY, JSON.stringify(masterProfile));
    } catch {
      // ignore storage errors
    }
  }, [masterProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(deletedTombstones));
    } catch {
      // ignore storage errors
    }
  }, [deletedTombstones]);

  const recordDeletedIds = (ids: string[]) => {
    const nowIso = new Date().toISOString();
    setDeletedTombstones((prev) =>
      pruneTombstones([
        ...prev,
        ...ids.map((id) => ({ id, deletedAt: nowIso })),
      ])
    );
  };

  useEffect(() => {
    if (!hasMountedTimestampRef.current) {
      hasMountedTimestampRef.current = true;
      return;
    }
    if (skipNextTimestampUpdate.current) {
      skipNextTimestampUpdate.current = false;
      return;
    }
    try {
      localStorage.setItem("ladderx_local_updated_at", new Date().toISOString());
    } catch {
      // ignore storage errors
    }
  }, [applications, resumes, watchlist, masterProfile]);

  const formatSyncTime = () =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const applyCloudBackup = (
    cloudApps: JobApplication[],
    cloudResumes: ResumeDocument[],
    cloudWatchlist: TargetCompany[],
    cloudUpdatedAt?: string,
    cloudProfile?: MasterProfile,
    cloudTombstones?: DeletedTombstone[]
  ) => {
    skipNextAutoSync.current = true;
    skipNextTimestampUpdate.current = true;
    setApplications(
      cloudApps.map((app) => ({
        ...app,
        status: normalizeApplicationStatus(app.status),
      }))
    );
    setResumes(cloudResumes);
    setWatchlist(cloudWatchlist);
    if (cloudTombstones) {
      setDeletedTombstones(pruneTombstones(cloudTombstones));
    }
    if (cloudProfile) {
      setMasterProfile({
        ...createEmptyMasterProfile(),
        ...cloudProfile,
      });
    } else if (cloudResumes.length > 0) {
      setMasterProfile((prev) =>
        prev.skills.length === 0 &&
        prev.projects.length === 0 &&
        prev.experience.length === 0
          ? mergeAllResumesIntoMasterProfile(prev, cloudResumes)
          : prev
      );
    }
    try {
      localStorage.setItem(
        "ladderx_local_updated_at",
        cloudUpdatedAt || new Date().toISOString()
      );
    } catch {
      // ignore storage errors
    }
    setSyncStatus("synced");
    setLastSyncedAt(formatSyncTime());
  };

  const handleDriveError = (err: unknown, fallback: string) => {
    const msg = err instanceof Error ? err.message : fallback;
    if (msg === "TOKEN_EXPIRED") {
      clearStoredGoogleToken();
      setGoogleToken("");
      setSyncError("Session expired — click Reconnect to sync.");
    } else {
      setSyncError(msg);
    }
    setSyncStatus("error");
  };

  const performDriveSave = async (
    token: string,
    overrideData?: {
      applications: JobApplication[];
      resumes: ResumeDocument[];
      watchlist: TargetCompany[];
      masterProfile: MasterProfile;
      deletedTombstones: DeletedTombstone[];
      updatedAt?: string;
    }
  ) => {
    setSyncStatus("syncing");
    setSyncError("");
    const nowIso = overrideData?.updatedAt || new Date().toISOString();
    const current = overrideData ?? latestDataRef.current;
    try {
      await saveToGoogleDrive(token, {
        applications: current.applications,
        resumes: current.resumes,
        watchlist: current.watchlist,
        masterProfile: current.masterProfile,
        deletedTombstones: current.deletedTombstones,
        updatedAt: nowIso,
      });
      try {
        localStorage.setItem("ladderx_local_updated_at", nowIso);
      } catch {
        // ignore storage errors
      }
      setSyncStatus("synced");
      setLastSyncedAt(formatSyncTime());
      setCloudBackupInfo({
        applications: current.applications.length,
        resumes: current.resumes.length,
        watchlist: current.watchlist.length,
        updatedAt: nowIso,
        inSync: true,
      });
    } catch (err) {
      handleDriveError(err, "Sync failed");
    }
  };

  const handleForcePullFromDrive = async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setSyncStatus("syncing");
    setSyncError("");
    try {
      let token = googleTokenRef.current;
      if (!token) {
        token = await requestGoogleAccessToken(
          googleUser ? "" : "consent",
          googleUser?.email
        );
        const profile = await fetchGoogleUserProfile(token);
        setGoogleToken(token);
        setGoogleUser(profile);
        localStorage.setItem("ladderx_google_user", JSON.stringify(profile));
      }
      const cloud = await loadFromGoogleDrive(token);
      if (!cloud) {
        setSyncError("No backup found in Google Drive yet.");
        setSyncStatus("error");
        return;
      }
      const cloudApps = Array.isArray(cloud.applications)
        ? cloud.applications
        : [];
      const cloudResumes = Array.isArray(cloud.resumes) ? cloud.resumes : [];
      const cloudWatchlist = Array.isArray(cloud.watchlist)
        ? cloud.watchlist
        : [];
      applyCloudBackup(
        cloudApps,
        cloudResumes,
        cloudWatchlist,
        cloud.updatedAt,
        cloud.masterProfile
      );
      setCloudBackupInfo({
        applications: cloudApps.length,
        resumes: cloudResumes.length,
        watchlist: cloudWatchlist.length,
        updatedAt: cloud.updatedAt || new Date().toISOString(),
        inSync: true,
      });
    } catch (err) {
      handleDriveError(err, "Failed to pull backup from Google Drive");
    } finally {
      syncInFlightRef.current = false;
    }
  };

  const handleHardRefreshApp = async () => {
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cache cleanup errors
    }
    window.location.reload();
  };

  const ensureGoogleToken = async (): Promise<string> => {
    let token = googleTokenRef.current;
    if (!token) {
      token = await requestGoogleAccessToken(
        googleUser ? "" : "consent",
        googleUser?.email
      );
      const profile = await fetchGoogleUserProfile(token);
      setGoogleToken(token);
      setGoogleUser(profile);
      localStorage.setItem("ladderx_google_user", JSON.stringify(profile));
    }
    return token;
  };

  const handleListDriveRevisions = async (): Promise<DriveRevisionInfo[]> => {
    try {
      const token = await ensureGoogleToken();
      return await listGoogleDriveRevisions(token);
    } catch (err) {
      handleDriveError(err, "Failed to load Drive version history");
      return [];
    }
  };

  const handleRestoreDriveRevision = async (rev: DriveRevisionInfo) => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setSyncStatus("syncing");
    setSyncError("");
    try {
      const token = await ensureGoogleToken();
      const payload = await loadGoogleDriveRevision(
        token,
        rev.fileId,
        rev.revisionId
      );
      const cloudApps = Array.isArray(payload.applications)
        ? payload.applications
        : [];
      const cloudResumes = Array.isArray(payload.resumes)
        ? payload.resumes
        : [];
      const cloudWatchlist = Array.isArray(payload.watchlist)
        ? payload.watchlist
        : [];

      const ok = window.confirm(
        `Restore backup from ${
          rev.modifiedTime
            ? new Date(rev.modifiedTime).toLocaleString()
            : "this version"
        }?\n\nContains: ${cloudResumes.length} resumes, ${cloudApps.length} apps, ${cloudWatchlist.length} targets.`
      );
      if (!ok) {
        setSyncStatus("synced");
        return;
      }

      applyCloudBackup(
        cloudApps,
        cloudResumes,
        cloudWatchlist,
        payload.updatedAt,
        payload.masterProfile
      );
      setCloudBackupInfo({
        applications: cloudApps.length,
        resumes: cloudResumes.length,
        watchlist: cloudWatchlist.length,
        updatedAt: payload.updatedAt || rev.modifiedTime || "",
        inSync: true,
      });
      await saveToGoogleDrive(token, {
        applications: cloudApps,
        resumes: cloudResumes,
        watchlist: cloudWatchlist,
        masterProfile: payload.masterProfile ?? latestDataRef.current.masterProfile,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleDriveError(err, "Failed to restore Drive backup version");
    } finally {
      syncInFlightRef.current = false;
    }
  };

  const syncWithDrive = async (
    token: string,
    options: { interactive: boolean; wasReconnecting: boolean }
  ) => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    lastPullCheckRef.current = Date.now();
    setSyncStatus("syncing");
    setSyncError("");
    try {
      const cloud = await loadFromGoogleDrive(token);
      const current = latestDataRef.current;
      const localEmpty =
        current.applications.length === 0 &&
        current.resumes.length === 0 &&
        current.watchlist.length === 0;

      if (!cloud) {
        await performDriveSave(token);
        return;
      }

      const cloudApps = Array.isArray(cloud.applications)
        ? cloud.applications
        : [];
      const cloudResumes = Array.isArray(cloud.resumes) ? cloud.resumes : [];
      const cloudWatchlist = Array.isArray(cloud.watchlist)
        ? cloud.watchlist
        : [];
      const cloudTombstones = Array.isArray(cloud.deletedTombstones)
        ? cloud.deletedTombstones
        : [];

      if (localEmpty) {
        applyCloudBackup(
          cloudApps,
          cloudResumes,
          cloudWatchlist,
          cloud.updatedAt,
          cloud.masterProfile,
          cloudTombstones
        );
        setCloudBackupInfo({
          applications: cloudApps.length,
          resumes: cloudResumes.length,
          watchlist: cloudWatchlist.length,
          updatedAt: cloud.updatedAt || "",
          inSync: true,
        });
        return;
      }

      let localUpdatedAt = "";
      try {
        localUpdatedAt =
          localStorage.getItem("ladderx_local_updated_at") || "";
      } catch {
        // ignore storage errors
      }

      const { merged, changedLocal, changedCloud } = mergeCloudAndLocal(
        {
          applications: current.applications,
          resumes: current.resumes,
          watchlist: current.watchlist,
          masterProfile: current.masterProfile,
          deletedTombstones: current.deletedTombstones,
          updatedAt: localUpdatedAt,
        },
        {
          applications: cloudApps,
          resumes: cloudResumes,
          watchlist: cloudWatchlist,
          masterProfile: cloud.masterProfile,
          deletedTombstones: cloudTombstones,
          updatedAt: cloud.updatedAt,
        }
      );

      if (!changedLocal && !changedCloud) {
        setSyncStatus("synced");
        setLastSyncedAt(formatSyncTime());
        setCloudBackupInfo({
          applications: cloudApps.length,
          resumes: cloudResumes.length,
          watchlist: cloudWatchlist.length,
          updatedAt: cloud.updatedAt || "",
          inSync: true,
        });
        return;
      }

      if (changedLocal) {
        applyCloudBackup(
          merged.applications,
          merged.resumes,
          merged.watchlist,
          merged.updatedAt,
          merged.masterProfile,
          merged.deletedTombstones
        );
      }

      if (changedCloud) {
        await performDriveSave(token, merged);
      } else {
        setSyncStatus("synced");
        setLastSyncedAt(formatSyncTime());
        setCloudBackupInfo({
          applications: merged.applications.length,
          resumes: merged.resumes.length,
          watchlist: merged.watchlist.length,
          updatedAt: merged.updatedAt || "",
          inSync: true,
        });
      }
    } catch (err) {
      handleDriveError(err, "Google Drive sync failed");
    } finally {
      syncInFlightRef.current = false;
    }
  };

  useEffect(() => {
    if (!hasMountedDataRef.current) {
      hasMountedDataRef.current = true;
      return;
    }
    const token = googleTokenRef.current;
    if (!token) return;
    if (skipNextAutoSync.current) {
      skipNextAutoSync.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void performDriveSave(token);
    }, 1400);
    return () => clearTimeout(timer);
  }, [applications, resumes, watchlist, masterProfile]);

  useEffect(() => {
    if (!googleToken) return;
    void syncWithDrive(googleToken, {
      interactive: false,
      wasReconnecting: true,
    });
  }, []);

  useEffect(() => {
    if (!googleToken) return;
    const checkCloudOnResume = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastPullCheckRef.current < 15000) return;
      void syncWithDrive(googleToken, {
        interactive: false,
        wasReconnecting: true,
      });
    };
    window.addEventListener("focus", checkCloudOnResume);
    document.addEventListener("visibilitychange", checkCloudOnResume);
    return () => {
      window.removeEventListener("focus", checkCloudOnResume);
      document.removeEventListener("visibilitychange", checkCloudOnResume);
    };
  }, [googleToken]);

  const handleGoogleSignIn = async () => {
    const wasReconnecting = Boolean(googleUser);
    setSyncStatus("syncing");
    setSyncError("");
    try {
      const token = await requestGoogleAccessToken(
        googleUser ? "" : "consent",
        googleUser?.email
      );
      const profile = await fetchGoogleUserProfile(token);
      setGoogleToken(token);
      setGoogleUser(profile);
      localStorage.setItem("ladderx_google_user", JSON.stringify(profile));
      await syncWithDrive(token, { interactive: true, wasReconnecting });
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Google Sign-In failed");
      setSyncStatus("error");
    }
  };

  const handleGoogleSignOut = () => {
    if (googleToken) {
      window.google?.accounts?.oauth2?.revoke?.(googleToken);
    }
    clearStoredGoogleToken();
    setGoogleToken("");
    setGoogleUser(null);
    setSyncStatus("idle");
    setLastSyncedAt("");
    setSyncError("");
    localStorage.removeItem("ladderx_google_user");
  };

  const notifyStatusUpdate = (company: string, status: string) => {
    if (toastTimersRef.current.done) {
      window.clearTimeout(toastTimersRef.current.done);
    }
    if (toastTimersRef.current.clear) {
      window.clearTimeout(toastTimersRef.current.clear);
    }
    const id = Date.now();
    setStatusToast({ id, company, status, phase: "updating" });
    toastTimersRef.current.done = window.setTimeout(() => {
      setStatusToast((prev) =>
        prev && prev.id === id ? { ...prev, phase: "done" } : prev
      );
    }, 280);
    toastTimersRef.current.clear = window.setTimeout(() => {
      setStatusToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2600);
  };

  const handleSave = (app: JobApplication) => {
    const today = new Date().toISOString().slice(0, 10);
    const existing = applications.find((p) => p.id === app.id);
    const baseHistory = existing?.statusHistory ?? app.statusHistory ?? [];
    const nextHistory =
      !existing || existing.status !== app.status
        ? [...baseHistory, { status: app.status, date: today }]
        : baseHistory;
    const enriched: JobApplication = {
      ...app,
      statusHistory: nextHistory,
      ghostedAt:
        app.status === "Ghosted"
          ? existing?.ghostedAt || app.ghostedAt || today
          : undefined,
    };
    setApplications((prev) => {
      const exists = prev.some((p) => p.id === enriched.id);
      return exists
        ? prev.map((p) => (p.id === enriched.id ? enriched : p))
        : [enriched, ...prev];
    });
    if (!existing || existing.status !== enriched.status) {
      notifyStatusUpdate(enriched.company || "Application", enriched.status);
    }
  };

  const handleUpdate = (id: string, patch: Partial<JobApplication>) => {
    const today = new Date().toISOString().slice(0, 10);
    if (patch.status) {
      const target = applications.find((p) => p.id === id);
      notifyStatusUpdate(target?.company || "Application", patch.status);
    }
    setApplications((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const nextStatus = patch.status ?? p.status;
        const nextHistory =
          patch.status && patch.status !== p.status
            ? [...(p.statusHistory ?? []), { status: patch.status, date: today }]
            : p.statusHistory;
        return {
          ...p,
          ...patch,
          statusHistory: nextHistory,
          ghostedAt:
            nextStatus === "Ghosted"
              ? p.ghostedAt || today
              : patch.status
                ? undefined
                : p.ghostedAt,
        };
      })
    );
  };

  const handleBulkUpdate = (
    ids: string[],
    patch: Partial<JobApplication>
  ) => {
    const idSet = new Set(ids);
    const today = new Date().toISOString().slice(0, 10);
    setApplications((prev) =>
      prev.map((p) => {
        if (!idSet.has(p.id)) return p;
        const nextStatus = patch.status ?? p.status;
        const nextHistory =
          patch.status && patch.status !== p.status
            ? [...(p.statusHistory ?? []), { status: patch.status, date: today }]
            : p.statusHistory;
        return {
          ...p,
          ...patch,
          statusHistory: nextHistory,
          ghostedAt:
            nextStatus === "Ghosted"
              ? p.ghostedAt || today
              : patch.status
                ? undefined
                : p.ghostedAt,
        };
      })
    );
    if (patch.status) {
      notifyStatusUpdate(`${ids.length} apps`, patch.status);
    }
  };

  const handleBulkDelete = (ids: string[]) => {
    const idSet = new Set(ids);
    recordDeletedIds(ids);
    setApplications((prev) => prev.filter((p) => !idSet.has(p.id)));
  };

  useEffect(() => {
    if (autoExpireDays <= 0) return;
    const cutoffMs = autoExpireDays * 86400000;
    const now = Date.now();
    const today = new Date().toISOString().slice(0, 10);
    setApplications((prev) => {
      let ghostedCount = 0;
      const next = prev.map((app) => {
        if (app.status !== "Applied" || !app.dateApplied) return app;
        const ageMs = now - new Date(app.dateApplied).getTime();
        if (Number.isNaN(ageMs) || ageMs < cutoffMs) return app;
        ghostedCount += 1;
        return {
          ...app,
          status: "Ghosted" as const,
          ghostedAt: app.ghostedAt || today,
          statusHistory: [
            ...(app.statusHistory ?? []),
            { status: "Ghosted" as const, date: today },
          ],
        };
      });
      if (ghostedCount > 0) {
        notifyStatusUpdate(
          `Marked ${ghostedCount} ghosted`,
          `>${autoExpireDays}d`
        );
      }
      return ghostedCount > 0 ? next : prev;
    });
  }, [autoExpireDays]);

  const handleScanLocations = (silent = false) => {
    let updatedCount = 0;
    setApplications((prev) => {
      const next = prev.map((app) => {
        if (app.workMode && app.location?.trim()) return app;
        const inferred = inferAppLocationAndMode(app);
        const nextMode = app.workMode ?? inferred.workMode;
        const nextLoc = app.location?.trim() || inferred.location;
        if (nextMode !== app.workMode || nextLoc !== (app.location || undefined)) {
          updatedCount += 1;
          return {
            ...app,
            ...(nextMode ? { workMode: nextMode } : {}),
            ...(nextLoc ? { location: nextLoc } : {}),
          };
        }
        return app;
      });
      return updatedCount > 0 ? next : prev;
    });
    if (!silent) {
      notifyStatusUpdate(
        updatedCount > 0 ? `${updatedCount} apps` : "Locations",
        updatedCount > 0 ? "Location detected" : "Up to date"
      );
    }
  };

  useEffect(() => {
    handleScanLocations(true);
  }, []);

  const handleDelete = (id: string) => {
    recordDeletedIds([id]);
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
    recordDeletedIds([id]);
    setResumes((prev) => prev.filter((r) => r.id !== id));
  };

  const handleQuickAction = (app: JobApplication) => {
    const nextFollowUp = new Date(Date.now() + 5 * 86400000)
      .toISOString()
      .slice(0, 10);
    if (app.status === "Saved") {
      handleUpdate(app.id, { status: "Applied", followUpDate: nextFollowUp });
    } else if (app.status === "Applied") {
      handleUpdate(app.id, {
        status: "Replied",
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

  const handleOnboardingSelect = (dest: OnboardingDestination) => {
    setOnboardingOpen(false);
    try {
      localStorage.setItem("ladderx_onboarded", "1");
    } catch {
      // ignore storage errors
    }
    if (dest === "resumes") {
      setTab("resumes");
    } else if (dest === "new-app") {
      setTab("table");
      setIsNewDraft(false);
      setIsCreating(true);
    } else if (dest === "watchlist") {
      setTab("watchlist");
    } else if (dest === "demo") {
      handleLoadDemo();
    }
  };

  const handleLoadDemo = () => {
    setResumes(DEMO_RESUMES);
    setApplications(DEMO_APPLICATIONS);
    setWatchlist(DEMO_WATCHLIST);
  };

  const handleClearAll = () => {
    setClearConfirmText("");
    setClearConfirmOpen(true);
  };

  const confirmClearAll = () => {
    if (clearConfirmText.trim().toUpperCase() !== "DELETE") return;
    setApplications([]);
    setResumes([]);
    setWatchlist([]);
    setMasterProfile(createEmptyMasterProfile());
    setClearConfirmOpen(false);
    setClearConfirmText("");
    setSupportOpen(false);
    notifyStatusUpdate("Workspace", "Cleared");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".json") || lower.endsWith(".json.gz") || lower.endsWith(".gz")) {
      try {
        let text = "";
        if (lower.endsWith(".gz") && typeof DecompressionStream !== "undefined") {
          const stream = file
            .stream()
            .pipeThrough(new DecompressionStream("gzip"));
          text = await new Response(stream).text();
        } else {
          text = await file.text();
        }
        const data = JSON.parse(text);
        if (Array.isArray(data.applications)) setApplications(data.applications);
        if (Array.isArray(data.resumes)) setResumes(data.resumes);
        if (Array.isArray(data.watchlist)) setWatchlist(data.watchlist);
        if (data.masterProfile) {
          setMasterProfile({
            ...createEmptyMasterProfile(),
            ...data.masterProfile,
          });
        }
        notifyStatusUpdate("Backup", "Restored");
      } catch {
        window.alert("Could not read this backup file. Make sure it is a valid LadderX .json backup.");
      }
    } else {
      const text = await file.text();
      const imported = importApplicationsCsv(text, resumes);
      if (imported.length > 0) {
        setApplications((prev) => {
          const fresh = imported.filter(
            (row) => !findDuplicateApplication(row, prev)
          );
          return fresh.length > 0 ? [...fresh, ...prev] : prev;
        });
        notifyStatusUpdate(`${imported.length} CSV rows`, "Imported");
      }
    }
    e.target.value = "";
  };

  const handleExportBackup = () => {
    const payload = JSON.stringify({
      applications,
      resumes,
      watchlist,
      masterProfile,
    });
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ladderx-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notifyStatusUpdate("JSON Backup", "Exported");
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

  const clearShareFromUrl = () => {
    setSharedResume(null);
    window.history.replaceState(null, "", "/");
  };

  if (sharedResume) {
    return (
      <MotionConfig reducedMotion="user">
        <SharedResumeView
          resume={sharedResume}
          onImportToWorkspace={(doc) => {
            const copy: ResumeDocument = {
              ...doc,
              id: `res-${Date.now()}`,
              updatedAt: new Date().toISOString().slice(0, 10),
            };
            handleSaveResume(copy);
            clearShareFromUrl();
            setTab("resumes");
          }}
          onOpenLadderX={clearShareFromUrl}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="print-root min-h-[100dvh] overflow-x-clip bg-zinc-950 text-zinc-100">
      <header className="no-print sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-6 md:py-4">
          <button
            type="button"
            onClick={() => {
              setTab("dashboard");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex min-w-0 cursor-pointer items-center gap-3 rounded-lg text-left transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Go to Dashboard home"
          >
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
          </button>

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
              className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white sm:inline-flex"
              title="Import CSV or LadderX JSON backup"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import</span>
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white sm:inline-flex"
              title="Download full JSON backup"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Backup</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="hidden items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white md:inline-flex"
              title="Export Applications CSV"
            >
              CSV
            </button>
            {googleUser ? (
              <button
                type="button"
                onClick={() =>
                  googleToken
                    ? setSupportOpen(true)
                    : void handleGoogleSignIn()
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-700"
                title={
                  googleToken
                    ? `Signed in as ${googleUser.email}`
                    : `Signed in as ${googleUser.email} — click to reconnect Drive sync`
                }
              >
                {googleUser.picture ? (
                  <span className="relative inline-flex shrink-0">
                    <img
                      src={googleUser.picture}
                      alt={googleUser.name}
                      className="h-4 w-4 rounded-full"
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-1 ring-zinc-900 ${
                        !googleToken
                          ? "bg-amber-400"
                          : syncStatus === "error"
                            ? "bg-rose-400"
                            : syncStatus === "syncing"
                              ? "animate-pulse bg-indigo-400"
                              : "bg-emerald-400"
                      }`}
                    />
                  </span>
                ) : (
                  <Cloud
                    className={`h-3.5 w-3.5 ${
                      !googleToken
                        ? "text-amber-400"
                        : syncStatus === "error"
                          ? "text-rose-400"
                          : "text-emerald-400"
                    }`}
                  />
                )}
                <span className={!googleToken ? "inline text-amber-300" : "hidden sm:inline"}>
                  {!googleToken
                    ? "Reconnect"
                    : syncStatus === "syncing"
                      ? "Syncing..."
                      : "Synced"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-indigo-500/50 hover:text-white"
                title="Sign in with Google to sync via Google Drive"
              >
                <GoogleIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Sign in</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-white sm:min-h-0"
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
              className="inline-flex min-h-[38px] select-none items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 sm:min-h-0"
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
                id: "table",
                label: `Applications (${applications.length})`,
                icon: Table2,
              },
              {
                id: "resumes",
                label: `Resumes (${resumes.length})`,
                icon: FileText,
              },
              {
                id: "profile",
                label: "Profile & Gaps",
                icon: User,
              },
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
                onAddSkillToResume={(resumeId, skill) => {
                  const target = resumes.find((r) => r.id === resumeId);
                  if (!target) return;
                  const formatted = skill.charAt(0).toUpperCase() + skill.slice(1);
                  const nextSkills =
                    target.skills.length > 0
                      ? target.skills.map((grp, i) =>
                          i === 0
                            ? {
                                ...grp,
                                items: grp.items.trim()
                                  ? `${grp.items.trim()}, ${formatted}`
                                  : formatted,
                              }
                            : grp
                        )
                      : [
                          {
                            id: `sk-${Date.now()}`,
                            label: "Core Skills",
                            items: formatted,
                          },
                        ];
                  handleSaveResume({
                    ...target,
                    skills: nextSkills,
                    updatedAt: new Date().toISOString().slice(0, 10),
                  });
                }}
                onNavigate={(t) => {
                  if (t === "table") setTableStatusFilter("ALL");
                  setTab(t);
                }}
                onFilterByStatus={(st) => {
                  setTableStatusFilter(st);
                  setTab("table");
                }}
                onLoadDemo={handleLoadDemo}
              />
            )}
            {tab === "resumes" && (
              <ResumesView
                resumes={resumes}
                applications={applications}
                onSaveResume={handleSaveResume}
                onDeleteResume={handleDeleteResume}
              />
            )}
            {tab === "profile" && (
              <ProfileView
                profile={masterProfile}
                resumes={resumes}
                applications={applications}
                onChangeProfile={setMasterProfile}
                onPushToResume={(resumeId, profile) => {
                  const target = resumes.find((r) => r.id === resumeId);
                  if (!target) return;
                  const existingSkills = new Set(
                    target.skills
                      .flatMap((g) =>
                        g.items.split(/[,•|/\n]+/).map((s) => s.trim().toLowerCase())
                      )
                      .filter(Boolean)
                  );
                  const newSkillNames = profile.skills
                    .filter((s) => s.level !== "Learning")
                    .map((s) => s.name.trim())
                    .filter((n) => n && !existingSkills.has(n.toLowerCase()));
                  const nextSkills =
                    newSkillNames.length === 0
                      ? target.skills
                      : target.skills.length > 0
                        ? target.skills.map((grp, i) =>
                            i === 0
                              ? {
                                  ...grp,
                                  items: grp.items.trim()
                                    ? `${grp.items.trim()}, ${newSkillNames.join(", ")}`
                                    : newSkillNames.join(", "),
                                }
                              : grp
                          )
                        : [
                            {
                              id: `sk-${Date.now()}`,
                              label: "Core Skills",
                              items: newSkillNames.join(", "),
                            },
                          ];

                  const existingProjKeys = new Set(
                    target.projects.map((p) => p.name.trim().toLowerCase())
                  );
                  const newProjs = profile.projects.filter(
                    (p) =>
                      p.name.trim() &&
                      !existingProjKeys.has(p.name.trim().toLowerCase())
                  );

                  const existingExpKeys = new Set(
                    target.experience.map(
                      (e) =>
                        `${e.company.trim().toLowerCase()}::${e.role.trim().toLowerCase()}`
                    )
                  );
                  const newExps = profile.experience.filter(
                    (e) =>
                      (e.company.trim() || e.role.trim()) &&
                      !existingExpKeys.has(
                        `${e.company.trim().toLowerCase()}::${e.role.trim().toLowerCase()}`
                      )
                  );

                  handleSaveResume({
                    ...target,
                    skills: nextSkills,
                    projects: [...target.projects, ...newProjs],
                    experience: [...target.experience, ...newExps],
                    updatedAt: new Date().toISOString().slice(0, 10),
                  });
                }}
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
                onBulkUpdate={handleBulkUpdate}
                onBulkDelete={handleBulkDelete}
                onScanLocations={() => handleScanLocations(false)}
                initialStatusFilter={tableStatusFilter}
                autoExpireDays={autoExpireDays}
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
                onDelete={(id) => {
                  recordDeletedIds([id]);
                  setWatchlist((prev) => prev.filter((c) => c.id !== id));
                }}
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
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              setPrivacyOpen(true);
            }}
            className="hover:text-zinc-300"
          >
            Privacy Policy
          </a>
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              setTermsOpen(true);
            }}
            className="hover:text-zinc-300"
          >
            Terms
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
        {(
          [
            { id: "dashboard", label: "Home", Icon: LayoutDashboard },
            { id: "table", label: "Apps", Icon: Table2 },
            { id: "resumes", label: "Resumes", Icon: FileText },
            { id: "profile", label: "Profile", Icon: User },
            { id: "watchlist", label: "Targets", Icon: Building2 },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setTab(id)}
              className={`relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
                active ? "text-indigo-400" : "text-zinc-400"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-pill"
                  transition={{ type: "spring", stiffness: 500, damping: 36 }}
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-indigo-400"
                />
              )}
              <Icon className="h-4 w-4" />
              {label}
            </motion.button>
          );
        })}
      </nav>

      <AnimatePresence>
        {supportOpen && (
          <SupportModal
            counts={{
              resumes: resumes.length,
              applications: applications.length,
              watchlist: watchlist.length,
            }}
            user={googleUser}
            isTokenValid={Boolean(googleToken)}
            cloudBackupInfo={cloudBackupInfo}
            syncStatus={syncStatus}
            lastSyncedAt={lastSyncedAt}
            syncError={syncError}
            onSignIn={() => void handleGoogleSignIn()}
            onSyncNow={() => {
              if (googleToken) {
                void syncWithDrive(googleToken, {
                  interactive: true,
                  wasReconnecting: true,
                });
              } else {
                void handleGoogleSignIn();
              }
            }}
            onForcePull={() => void handleForcePullFromDrive()}
            onListRevisions={handleListDriveRevisions}
            onRestoreRevision={(rev) => void handleRestoreDriveRevision(rev)}
            onHardRefresh={() => void handleHardRefreshApp()}
            onSignOut={handleGoogleSignOut}
            onImportBackup={() => fileInputRef.current?.click()}
            onExportBackup={handleExportBackup}
            onClearAll={handleClearAll}
            autoExpireDays={autoExpireDays}
            onChangeAutoExpireDays={(days) => {
              setAutoExpireDays(days);
              try {
                localStorage.setItem(
                  "ladderx_auto_expire_ghosted",
                  String(days)
                );
              } catch {
                // ignore
              }
            }}
            onOpenOnboarding={() => {
              setSupportOpen(false);
              setOnboardingOpen(true);
            }}
            onOpenPrivacy={() => setPrivacyOpen(true)}
            onOpenTerms={() => setTermsOpen(true)}
            onClose={() => setSupportOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {privacyOpen && (
          <PrivacyModal
            onClose={() => {
              setPrivacyOpen(false);
              if (
                window.location.pathname === "/privacy" ||
                window.location.hash === "#privacy"
              ) {
                window.history.replaceState(null, "", "/");
              }
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {termsOpen && (
          <TermsModal
            onClose={() => {
              setTermsOpen(false);
              if (
                window.location.pathname === "/terms" ||
                window.location.hash === "#terms"
              ) {
                window.history.replaceState(null, "", "/");
              }
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {(isCreating || editing) && (
          <ApplicationModal
            initial={editing}
            resumes={resumes}
            masterProfile={masterProfile}
            existingApplications={applications}
            isNew={isCreating || isNewDraft}
            initialPastePayload={globalPastePayload}
            onSelectExisting={(app) => {
              setIsCreating(false);
              setIsNewDraft(false);
              setEditing(app);
            }}
            onMergeExisting={(existing, draft) => {
              const today = new Date().toISOString().slice(0, 10);
              const nextStatus =
                draft.status !== "Saved" ? draft.status : existing.status;
              const nextHistory =
                nextStatus !== existing.status
                  ? [
                      ...(existing.statusHistory ?? []),
                      { status: nextStatus, date: today },
                    ]
                  : existing.statusHistory;
              handleSave({
                ...existing,
                status: nextStatus,
                statusHistory: nextHistory,
                salary: draft.salary?.trim() || existing.salary,
                applicationUrl:
                  draft.applicationUrl.trim() || existing.applicationUrl,
                contactPerson:
                  draft.contactPerson.trim() || existing.contactPerson,
                contactEmail:
                  draft.contactEmail.trim() || existing.contactEmail,
                jdNotes: draft.jdNotes.trim() || existing.jdNotes,
                fitScore: draft.fitScore ?? existing.fitScore,
                followUpDate: draft.followUpDate || existing.followUpDate,
              });
              setIsCreating(false);
              setIsNewDraft(false);
              setEditing(null);
            }}
            onClose={() => {
              setIsCreating(false);
              setIsNewDraft(false);
              setEditing(null);
              setGlobalPastePayload(null);
            }}
            onSave={handleSave}
            onSaveMany={(apps) => {
              const today = new Date().toISOString().slice(0, 10);
              const prepared = apps.map((a) => ({
                ...a,
                statusHistory: [{ status: a.status, date: today }],
              }));
              setApplications((prev) => [...prepared, ...prev]);
              notifyStatusUpdate(`${prepared.length} apps`, "Added");
            }}
            onDelete={handleDelete}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {onboardingOpen && (
          <OnboardingModal onSelect={handleOnboardingSelect} />
        )}
      </AnimatePresence>

      {clearConfirmOpen && (
        <div
          onClick={() => setClearConfirmOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl border border-rose-500/30 bg-zinc-950 p-5 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-rose-500/15 p-2 text-rose-400">
                <Trash2 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  Delete All Workspace Data?
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  This will permanently remove{" "}
                  <strong className="text-zinc-200">
                    {applications.length} applications
                  </strong>
                  ,{" "}
                  <strong className="text-zinc-200">
                    {resumes.length} resumes
                  </strong>
                  ,{" "}
                  <strong className="text-zinc-200">
                    {watchlist.length} targets
                  </strong>
                  , and your{" "}
                  <strong className="text-zinc-200">Master Profile</strong> from
                  this browser.
                </p>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400">
                Type <code className="text-rose-300">DELETE</code> to confirm:
              </label>
              <input
                type="text"
                autoFocus
                value={clearConfirmText}
                onChange={(e) => setClearConfirmText(e.target.value)}
                placeholder="DELETE"
                className="mt-1.5 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClearConfirmOpen(false)}
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmClearAll}
                disabled={clearConfirmText.trim().toUpperCase() !== "DELETE"}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Delete Everything
              </button>
            </div>
          </div>
        </div>
      )}
      <AnimatePresence>
        {statusToast && (
          <motion.div
            key={statusToast.id}
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 460, damping: 32 }}
            className="no-print pointer-events-none fixed bottom-20 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full border border-zinc-700/80 bg-zinc-900/95 px-3.5 py-2 text-xs font-medium text-zinc-100 shadow-2xl backdrop-blur-md sm:bottom-6"
          >
            {statusToast.phase === "updating" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-400" />
                <span className="truncate">
                  Updating {statusToast.company}…
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">
                  {statusToast.company}{" "}
                  <span className="text-zinc-400">→</span>{" "}
                  <span className="text-emerald-300">{statusToast.status}</span>
                </span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
