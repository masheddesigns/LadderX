import type { JobApplication, ResumeDocument, TargetCompany } from "../types";

export interface GoogleUserProfile {
  name: string;
  email: string;
  picture?: string;
}

export interface LadderXCloudPayload {
  applications: JobApplication[];
  resumes: ResumeDocument[];
  watchlist: TargetCompany[];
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
const SYNC_FILE_NAME = "ladderx-sync.json";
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

async function findSyncFileId(accessToken: string): Promise<string | null> {
  const query = encodeURIComponent(
    `name='${SYNC_FILE_NAME}' and trashed=false`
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
  const data = await res.json();
  return data.files?.[0]?.id ?? null;
}

export async function loadFromGoogleDrive(
  accessToken: string
): Promise<LadderXCloudPayload | null> {
  const fileId = await findSyncFileId(accessToken);
  if (!fileId) return null;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    if (res.status === 401) throw new Error("TOKEN_EXPIRED");
    throw new Error("Failed to download LadderX backup from Google Drive.");
  }
  return (await res.json()) as LadderXCloudPayload;
}

export async function saveToGoogleDrive(
  accessToken: string,
  payload: LadderXCloudPayload
): Promise<void> {
  const existingId = await findSyncFileId(accessToken);
  const metadata = existingId
    ? { name: SYNC_FILE_NAME }
    : { name: SYNC_FILE_NAME, parents: ["appDataFolder"] };

  const boundary = `ladderx_boundary_${Date.now()}`;
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${JSON.stringify(payload)}\r\n` +
    `--${boundary}--`;

  const url = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

  const res = await fetch(url, {
    method: existingId ? "PATCH" : "POST",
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
}
