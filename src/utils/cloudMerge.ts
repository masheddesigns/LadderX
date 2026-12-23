import type {
  JobApplication,
  MasterProfile,
  ResumeDocument,
  TargetCompany,
} from "../types";
import type { DeletedTombstone } from "./googleDriveSync";
import { createEmptyMasterProfile } from "./profileGapAnalysis";

const TOMBSTONE_TTL_MS = 30 * 86400000;

export function pruneTombstones(
  list: DeletedTombstone[],
  now = Date.now()
): DeletedTombstone[] {
  const byId = new Map<string, DeletedTombstone>();
  for (const t of list) {
    if (!t?.id || !t?.deletedAt) continue;
    const ts = Date.parse(t.deletedAt);
    if (!Number.isFinite(ts) || now - ts > TOMBSTONE_TTL_MS) continue;
    const prev = byId.get(t.id);
    if (!prev || ts > Date.parse(prev.deletedAt)) {
      byId.set(t.id, t);
    }
  }
  return Array.from(byId.values());
}

function isDeletedByTombstone(
  id: string,
  sideTimestampMs: number,
  tombstoneMap: Map<string, number>
): boolean {
  const delTs = tombstoneMap.get(id);
  if (delTs === undefined) return false;
  if (!Number.isFinite(sideTimestampMs)) return true;
  return delTs > sideTimestampMs;
}

function mergeMasterProfiles(
  local: MasterProfile,
  cloud: MasterProfile | undefined,
  preferLocalScalars: boolean
): MasterProfile {
  if (!cloud) return local;
  const base = createEmptyMasterProfile();
  const primary = preferLocalScalars ? local : cloud;
  const secondary = preferLocalScalars ? cloud : local;

  const pickStr = (a?: string, b?: string) =>
    (a || "").trim() ? a! : (b || "").trim() ? b! : "";

  const skillMap = new Map<string, MasterProfile["skills"][number]>();
  for (const s of [...(secondary.skills || []), ...(primary.skills || [])]) {
    const key = s.name.trim().toLowerCase();
    if (key) skillMap.set(key, s);
  }

  const projMap = new Map<string, MasterProfile["projects"][number]>();
  for (const p of [...(secondary.projects || []), ...(primary.projects || [])]) {
    const key = p.name.trim().toLowerCase() || p.id;
    if (key) projMap.set(key, p);
  }

  const expMap = new Map<string, MasterProfile["experience"][number]>();
  for (const e of [
    ...(secondary.experience || []),
    ...(primary.experience || []),
  ]) {
    const key =
      `${e.company.trim().toLowerCase()}::${e.role.trim().toLowerCase()}` ||
      e.id;
    if (key) expMap.set(key, e);
  }

  const eduMap = new Map<string, MasterProfile["education"][number]>();
  for (const e of [
    ...(secondary.education || []),
    ...(primary.education || []),
  ]) {
    const key =
      `${e.degree.trim().toLowerCase()}::${e.school.trim().toLowerCase()}` ||
      e.id;
    if (key) eduMap.set(key, e);
  }

  const mergeStrList = (a: string[] = [], b: string[] = []) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of [...a, ...b]) {
      const cleaned = item.trim();
      const key = cleaned.toLowerCase();
      if (!cleaned || seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
    }
    return out;
  };

  return {
    ...base,
    fullName: pickStr(primary.fullName, secondary.fullName),
    headline: pickStr(primary.headline, secondary.headline),
    location: pickStr(primary.location, secondary.location),
    email: pickStr(primary.email, secondary.email),
    phone: pickStr(primary.phone, secondary.phone),
    portfolioUrl: pickStr(primary.portfolioUrl, secondary.portfolioUrl),
    linkedinUrl: pickStr(primary.linkedinUrl, secondary.linkedinUrl),
    githubUrl: pickStr(primary.githubUrl, secondary.githubUrl),
    summary: pickStr(primary.summary, secondary.summary),
    languages: pickStr(primary.languages, secondary.languages),
    skills: Array.from(skillMap.values()),
    projects: Array.from(projMap.values()),
    experience: Array.from(expMap.values()),
    education: Array.from(eduMap.values()),
    certifications: mergeStrList(
      primary.certifications,
      secondary.certifications
    ),
    hobbies: mergeStrList(primary.hobbies, secondary.hobbies),
    achievements: mergeStrList(primary.achievements, secondary.achievements),
    updatedAt: new Date().toISOString(),
  };
}

export interface SyncDataset {
  applications: JobApplication[];
  resumes: ResumeDocument[];
  watchlist: TargetCompany[];
  masterProfile: MasterProfile;
  deletedTombstones: DeletedTombstone[];
  updatedAt?: string;
}

export function mergeCloudAndLocal(
  local: SyncDataset,
  cloud: Partial<SyncDataset> & {
    applications: JobApplication[];
    resumes: ResumeDocument[];
    watchlist: TargetCompany[];
  }
): {
  merged: SyncDataset;
  changedLocal: boolean;
  changedCloud: boolean;
} {
  const localTs = Date.parse(local.updatedAt || "");
  const cloudTs = Date.parse(cloud.updatedAt || "");
  const localIsNewer =
    Number.isFinite(localTs) && Number.isFinite(cloudTs)
      ? localTs >= cloudTs
      : !Number.isFinite(cloudTs);

  const mergedTombstones = pruneTombstones([
    ...(local.deletedTombstones || []),
    ...(cloud.deletedTombstones || []),
  ]);
  const tombstoneMap = new Map<string, number>();
  for (const t of mergedTombstones) {
    const ts = Date.parse(t.deletedAt);
    if (Number.isFinite(ts)) tombstoneMap.set(t.id, ts);
  }

  // 1. Merge Applications (by id, then company+position+dateApplied)
  const localAliveApps = local.applications.filter(
    (a) => !isDeletedByTombstone(a.id, localTs, tombstoneMap)
  );
  const cloudAliveApps = cloud.applications.filter(
    (a) => !isDeletedByTombstone(a.id, cloudTs, tombstoneMap)
  );

  const primaryApps = localIsNewer ? localAliveApps : cloudAliveApps;
  const secondaryApps = localIsNewer ? cloudAliveApps : localAliveApps;

  const secondaryById = new Map<string, JobApplication>();
  const secondaryByKey = new Map<string, JobApplication>();
  for (const a of secondaryApps) {
    secondaryById.set(a.id, a);
    const k = `${a.company.trim().toLowerCase()}::${a.position.trim().toLowerCase()}::${a.dateApplied}`;
    secondaryByKey.set(k, a);
  }

  const matchedSecondaryIds = new Set<string>();
  const orderedPrimary: JobApplication[] = [];
  for (const a of primaryApps) {
    const existingById = secondaryById.get(a.id);
    const k = `${a.company.trim().toLowerCase()}::${a.position.trim().toLowerCase()}::${a.dateApplied}`;
    const existingByKey = existingById ?? secondaryByKey.get(k);
    if (existingByKey) {
      matchedSecondaryIds.add(existingByKey.id);
      orderedPrimary.push({
        ...existingByKey,
        ...a,
        jdNotes: a.jdNotes?.trim() ? a.jdNotes : existingByKey.jdNotes,
        outreachNote: a.outreachNote?.trim()
          ? a.outreachNote
          : existingByKey.outreachNote,
        applicationUrl: a.applicationUrl?.trim()
          ? a.applicationUrl
          : existingByKey.applicationUrl,
      });
    } else {
      orderedPrimary.push(a);
    }
  }
  const unmatchedSecondary = secondaryApps.filter(
    (a) => !matchedSecondaryIds.has(a.id)
  );
  const mergedApps = [...orderedPrimary, ...unmatchedSecondary];

  // 2. Merge Resumes (by id, preferring newer updatedAt)
  const resumeMap = new Map<string, ResumeDocument>();
  for (const r of cloud.resumes) {
    if (!isDeletedByTombstone(r.id, cloudTs, tombstoneMap)) {
      resumeMap.set(r.id, r);
    }
  }
  for (const r of local.resumes) {
    if (isDeletedByTombstone(r.id, localTs, tombstoneMap)) continue;
    const prev = resumeMap.get(r.id);
    if (!prev) {
      resumeMap.set(r.id, r);
      continue;
    }
    const rTs = Date.parse(r.updatedAt || "");
    const pTs = Date.parse(prev.updatedAt || "");
    const keepLocal =
      Number.isFinite(rTs) && Number.isFinite(pTs) ? rTs >= pTs : localIsNewer;
    resumeMap.set(r.id, keepLocal ? r : prev);
  }
  const mergedResumes = Array.from(resumeMap.values());

  // 3. Merge Watchlist (by id, fallback name)
  const watchMap = new Map<string, TargetCompany>();
  const watchByName = new Map<string, string>();
  for (const w of cloud.watchlist) {
    if (isDeletedByTombstone(w.id, cloudTs, tombstoneMap)) continue;
    watchMap.set(w.id, w);
    watchByName.set(w.name.trim().toLowerCase(), w.id);
  }
  for (const w of local.watchlist) {
    if (isDeletedByTombstone(w.id, localTs, tombstoneMap)) continue;
    const prevId = watchByName.get(w.name.trim().toLowerCase());
    const prev = watchMap.get(w.id) ?? (prevId ? watchMap.get(prevId) : undefined);
    if (!prev) {
      watchMap.set(w.id, w);
      continue;
    }
    if (prev.id !== w.id) watchMap.delete(prev.id);
    const wCheck = Date.parse(w.lastChecked || "");
    const pCheck = Date.parse(prev.lastChecked || "");
    const keepLocal =
      Number.isFinite(wCheck) && Number.isFinite(pCheck)
        ? wCheck >= pCheck
        : localIsNewer;
    watchMap.set(w.id, keepLocal ? w : prev);
  }
  const mergedWatchlist = Array.from(watchMap.values());

  // 4. Merge MasterProfile
  const localProfileTs = Date.parse(local.masterProfile?.updatedAt || "");
  const cloudProfileTs = Date.parse(cloud.masterProfile?.updatedAt || "");
  const preferLocalProfile =
    Number.isFinite(localProfileTs) && Number.isFinite(cloudProfileTs)
      ? localProfileTs >= cloudProfileTs
      : localIsNewer;
  const mergedProfile = mergeMasterProfiles(
    local.masterProfile,
    cloud.masterProfile,
    preferLocalProfile
  );

  const serialize = (d: {
    applications: JobApplication[];
    resumes: ResumeDocument[];
    watchlist: TargetCompany[];
    masterProfile?: MasterProfile;
  }) =>
    JSON.stringify({
      a: d.applications,
      r: d.resumes,
      w: d.watchlist,
      p: d.masterProfile ?? null,
    });

  const mergedCore = serialize({
    applications: mergedApps,
    resumes: mergedResumes,
    watchlist: mergedWatchlist,
    masterProfile: mergedProfile,
  });

  const changedLocal =
    mergedCore !==
    serialize({
      applications: local.applications,
      resumes: local.resumes,
      watchlist: local.watchlist,
      masterProfile: local.masterProfile,
    });

  const changedCloud =
    mergedCore !==
    serialize({
      applications: cloud.applications,
      resumes: cloud.resumes,
      watchlist: cloud.watchlist,
      masterProfile: cloud.masterProfile,
    });

  return {
    merged: {
      applications: mergedApps,
      resumes: mergedResumes,
      watchlist: mergedWatchlist,
      masterProfile: mergedProfile,
      deletedTombstones: mergedTombstones,
      updatedAt: new Date().toISOString(),
    },
    changedLocal,
    changedCloud,
  };
}
