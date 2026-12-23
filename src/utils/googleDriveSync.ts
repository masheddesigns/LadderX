import type {
  JobApplication,
  MasterProfile,
  ResumeDocument,
  TargetCompany,
} from "../types";

export interface GoogleUserProfile {
  name: string;
  email: string;
  picture?: string;
}

export interface DeletedTombstone {
  id: string;
  deletedAt: string;
}

export interface LadderXCloudPayload {
  applications: JobApplication[];
  resumes: ResumeDocument[];
  watchlist: TargetCompany[];
  masterProfile?: MasterProfile;
  deletedTombstones?: DeletedTombstone[];
  updatedAt: string;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            callback: (resp: TokenResponse) => void;
          }) => {
            requestAccessToken: (opts?: { prompt?: string }) => void;
          };
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

const DEFAULT_CLIENT_ID =
  "280746146817-k8vh1v9nscqc2s0irgh3egu9e34bh56i.apps.googleusercontent.com";

export function getGoogleClientId(): string {
  return import.meta.env.VITE_GOOGLE_CLIENT_ID || DEFAULT_CLIENT_ID;
}

const SCOPES =
  "https://www.googleapis.com/auth/drive.appdata openid email profile";
const SYNC_FILE_NAME_GZ = "ladderx-sync.json.gz";
const SYNC_FILE_NAME_LEGACY = "ladderx-sync.json";
const TOKEN_STORAGE_KEY = "ladderx_google_token";

export function saveStoredGoogleToken(
  token: string,
  expiresInSeconds = 3600
): void {
  try {
    const ttlMs = Math.max(expiresInSeconds - 60, 60) * 1000;
    localStorage.setItem(
      TOKEN_STORAGE_KEY,
      JSON.stringify({ token, expiresAt: Date.now() + ttlMs })
    );
  } catch {
    // ignore storage errors
  }
}

export function loadStoredGoogleToken(): string {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as { token?: string; expiresAt?: number };
    if (
      typeof parsed.token === "string" &&
      parsed.token &&
      typeof parsed.expiresAt === "number" &&
      Date.now() < parsed.expiresAt
    ) {
      return parsed.token;
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return "";
}

export function clearStoredGoogleToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function requestGoogleAccessToken(
  prompt = "",
  hint?: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(
        new Error(
          "Google Sign-In script is still loading or blocked. Please refresh and try again."
        )
      );
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: getGoogleClientId(),
      scope: SCOPES,
      ...(hint ? { hint } : {}),
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || "Google authorization cancelled."));
          return;
        }
        saveStoredGoogleToken(resp.access_token, resp.expires_in ?? 3600);
        resolve(resp.access_token);
      },
    });

    client.requestAccessToken({ prompt });
  });
}

export async function fetchGoogleUserProfile(
  accessToken: string
): Promise<GoogleUserProfile> {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error("Failed to fetch Google user profile.");
  const data = await res.json();
  return {
    name: data.name || data.email || "Google User",
    email: data.email || "",
    picture: data.picture,
  };
}

async function compressJsonGzip(json: string): Promise<Uint8Array | null> {
  if (typeof CompressionStream === "undefined") return null;
  try {
    const encoded = new TextEncoder().encode(json);
    const stream = new Blob([encoded])
      .stream()
      .pipeThrough(new CompressionStream("gzip"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function decompressIfGzip(buf: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buf);
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!isGzip || typeof DecompressionStream === "undefined") {
    return new TextDecoder().decode(bytes);
  }
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  const out = await new Response(stream).arrayBuffer();
  return new TextDecoder().decode(out);
}

async function findSyncFile(
  accessToken: string
): Promise<{ id: string; isLegacy: boolean } | null> {
  const query = encodeURIComponent(
    `(name='${SYNC_FILE_NAME_GZ}' or name='${SYNC_FILE_NAME_LEGACY}') and trashed=false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    if (res.status === 401) throw new Error("TOKEN_EXPIRED");
    throw new Error("Failed to query Google Drive.");
  }
  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string }>;
  };
  const files = data.files ?? [];
  const gzFile = files.find((f) => f.name === SYNC_FILE_NAME_GZ);
  if (gzFile) return { id: gzFile.id, isLegacy: false };
  const legacyFile = files.find((f) => f.name === SYNC_FILE_NAME_LEGACY);
  if (legacyFile) return { id: legacyFile.id, isLegacy: true };
  return null;
}

export async function loadFromGoogleDrive(
  accessToken: string
): Promise<LadderXCloudPayload | null> {
  const file = await findSyncFile(accessToken);
  if (!file) return null;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    if (res.status === 401) throw new Error("TOKEN_EXPIRED");
    throw new Error("Failed to download LadderX backup from Google Drive.");
  }
  const buf = await res.arrayBuffer();
  const jsonText = await decompressIfGzip(buf);
  return JSON.parse(jsonText) as LadderXCloudPayload;
}

export interface DriveRevisionInfo {
  fileId: string;
  revisionId: string;
  fileName: string;
  modifiedTime: string;
  size?: string;
}

export async function listGoogleDriveRevisions(
  accessToken: string
): Promise<DriveRevisionInfo[]> {
  const query = encodeURIComponent(
    `(name='${SYNC_FILE_NAME_GZ}' or name='${SYNC_FILE_NAME_LEGACY}') and trashed=false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    if (res.status === 401) throw new Error("TOKEN_EXPIRED");
    throw new Error("Failed to query Google Drive files.");
  }
  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string; modifiedTime?: string }>;
  };
  const files = data.files ?? [];
  const allRevisions: DriveRevisionInfo[] = [];

  for (const file of files) {
    const revRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${file.id}/revisions?fields=revisions(id,modifiedTime,size)`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!revRes.ok) {
      if (revRes.status === 401) throw new Error("TOKEN_EXPIRED");
      continue;
    }
    const revData = (await revRes.json()) as {
      revisions?: Array<{ id: string; modifiedTime?: string; size?: string }>;
    };
    for (const rev of revData.revisions ?? []) {
      allRevisions.push({
        fileId: file.id,
        revisionId: rev.id,
        fileName: file.name,
        modifiedTime: rev.modifiedTime || file.modifiedTime || "",
        size: rev.size,
      });
    }
  }

  return allRevisions.sort((a, b) =>
    (b.modifiedTime || "").localeCompare(a.modifiedTime || "")
  );
}

export async function loadGoogleDriveRevision(
  accessToken: string,
  fileId: string,
  revisionId: string
): Promise<LadderXCloudPayload> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}/revisions/${revisionId}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    if (res.status === 401) throw new Error("TOKEN_EXPIRED");
    throw new Error("Failed to download backup revision from Google Drive.");
  }
  const buf = await res.arrayBuffer();
  const jsonText = await decompressIfGzip(buf);
  return JSON.parse(jsonText) as LadderXCloudPayload;
}

export async function saveToGoogleDrive(
  accessToken: string,
  payload: LadderXCloudPayload
): Promise<void> {
  const existing = await findSyncFile(accessToken);
  const jsonStr = JSON.stringify(payload);
  const gzipped = await compressJsonGzip(jsonStr);

  // Only patch existing file if it's already the .gz file; otherwise create the compact .gz file
  const patchId = existing && !existing.isLegacy ? existing.id : null;
  const targetName = gzipped ? SYNC_FILE_NAME_GZ : SYNC_FILE_NAME_LEGACY;
  const metadata = patchId
    ? { name: targetName }
    : { name: targetName, parents: ["appDataFolder"] };

  const boundary = `ladderx_boundary_${Date.now()}`;
  const headerPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${gzipped ? "application/gzip" : "application/json"}\r\n\r\n`;
  const footerPart = `\r\n--${boundary}--`;

  const body = new Blob(
    [
      headerPart,
      gzipped ? new Blob([gzipped.slice()]) : jsonStr,
      footerPart,
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const url = patchId
    ? `https://www.googleapis.com/upload/drive/v3/files/${patchId}?uploadType=multipart`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

  const res = await fetch(url, {
    method: patchId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    if (res.status === 401) throw new Error("TOKEN_EXPIRED");
    throw new Error("Failed to sync data to Google Drive.");
  }

  // Clean up old uncompressed legacy file once the compact .gz backup is saved
  if (gzipped && existing?.isLegacy) {
    void fetch(`https://www.googleapis.com/drive/v3/files/${existing.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    }).catch(() => {});
  }
}
