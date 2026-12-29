import type { DriveMediaItem, MediaKind, StorageQuota } from '../types';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export class DriveAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveAuthError';
    this.status = status;
  }
}

export interface DriveAboutResult {
  displayName: string;
  emailAddress: string;
  photoLink?: string;
  quota: StorageQuota;
}

export async function fetchDriveAbout(accessToken: string): Promise<DriveAboutResult> {
  const res = await fetch(
    `${DRIVE_API}/about?fields=user(displayName,emailAddress,photoLink),storageQuota(limit,usage,usageInDrive,usageInDriveTrash)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError('Session expired or permission missing. Please reconnect this account.', res.status);
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Failed to fetch Drive quota (${res.status}). ${errText.slice(0, 120)}`);
  }

  const data = await res.json();
  const limitRaw = Number(data.storageQuota?.limit || 0);
  const usageRaw = Number(data.storageQuota?.usage || 0);
  const usageInDrive = Number(data.storageQuota?.usageInDrive || 0);
  const usageInDriveTrash = Number(data.storageQuota?.usageInDriveTrash || 0);
  const isUnlimited = !limitRaw || limitRaw <= 0;

  return {
    displayName: data.user?.displayName || data.user?.emailAddress || 'Google Account',
    emailAddress: (data.user?.emailAddress || '').toLowerCase(),
    photoLink: data.user?.photoLink,
    quota: {
      limit: limitRaw,
      usage: usageRaw,
      usageInDrive,
      usageInDriveTrash,
      remaining: isUnlimited ? Number.POSITIVE_INFINITY : Math.max(0, limitRaw - usageRaw),
      isUnlimited,
    },
  };
}

// Cache folder IDs per account email in memory to minimize Drive API calls
const folderCache = new Map<string, { root?: string; photo?: string; video?: string }>();

async function findOrCreateFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<string> {
  const queryParts = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${name.replace(/'/g, "\\'")}'`,
    `trashed = false`,
  ];
  if (parentId) {
    queryParts.push(`'${parentId}' in parents`);
  }
  const q = encodeURIComponent(queryParts.join(' and '));
  const searchRes = await fetch(
    `${DRIVE_API}/files?q=${q}&fields=files(id,name)&pageSize=5&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (searchRes.status === 401 || searchRes.status === 403) {
    throw new DriveAuthError('Session expired. Please reconnect this account.', searchRes.status);
  }
  if (searchRes.ok) {
    const found = await searchRes.json();
    if (Array.isArray(found.files) && found.files.length > 0) {
      return found.files[0].id as string;
    }
  }

  const createRes = await fetch(`${DRIVE_API}/files?fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  if (createRes.status === 401 || createRes.status === 403) {
    throw new DriveAuthError('Session expired. Please reconnect this account.', createRes.status);
  }
  if (!createRes.ok) {
    throw new Error(`Could not create folder "${name}" (${createRes.status})`);
  }
  const created = await createRes.json();
  return created.id as string;
}

export async function ensureVaultFolder(
  accessToken: string,
  accountEmail: string,
  kind: MediaKind
): Promise<string> {
  const key = accountEmail.toLowerCase();
  const cached = folderCache.get(key) || {};
  if (cached[kind]) return cached[kind]!;

  const rootId = cached.root || (await findOrCreateFolder(accessToken, 'VaultPool'));
  const subName = kind === 'video' ? 'Videos' : 'Photos';
  const subId = await findOrCreateFolder(accessToken, subName, rootId);

  folderCache.set(key, {
    ...cached,
    root: rootId,
    [kind]: subId,
  });

  return subId;
}

export interface UploadResult {
  id: string;
  name: string;
  webViewLink?: string;
}

/**
 * Uploads raw original-quality bytes directly to Google Drive using resumable upload
 * so progress events reflect exact bytes sent and uploads can be aborted cleanly.
 */
export async function uploadFileOriginalQuality(params: {
  accessToken: string;
  file: File;
  folderId: string;
  onProgress: (loaded: number, total: number, speedBps: number) => void;
  signal?: AbortSignal;
}): Promise<UploadResult> {
  const { accessToken, file, folderId, onProgress, signal } = params;
  const mimeType = file.type || (file.name.toLowerCase().endsWith('.mp4') ? 'video/mp4' : 'application/octet-stream');

  // Step 1: Initiate resumable upload session
  const initRes = await fetch(`${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=id,name,webViewLink`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': mimeType,
      'X-Upload-Content-Length': String(file.size),
    },
    body: JSON.stringify({
      name: file.name,
      parents: [folderId],
      description: 'Uploaded in original quality by VaultPool',
    }),
    signal,
  });

  if (initRes.status === 401 || initRes.status === 403) {
    throw new DriveAuthError('Session expired or Drive write permission denied.', initRes.status);
  }
  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    if (errText.toLowerCase().includes('storagequotaexceeded') || initRes.status === 507) {
      throw new Error('QUOTA_EXCEEDED: This Google account has run out of storage space.');
    }
    throw new Error(`Upload init failed (${initRes.status}): ${errText.slice(0, 120)}`);
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive did not provide a resumable upload location.');
  }

  // Step 2: Upload raw File blob via XMLHttpRequest for live byte progress
  return new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const startTime = Date.now();
    let lastLoaded = 0;
    let lastTime = startTime;

    const handleAbort = () => {
      xhr.abort();
      reject(new DOMException('Upload paused by user', 'AbortError'));
    };

    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    xhr.upload.onprogress = (evt) => {
      if (!evt.lengthComputable) return;
      const now = Date.now();
      const dt = Math.max(0.1, (now - lastTime) / 1000);
      const instantSpeed = (evt.loaded - lastLoaded) / dt;
      const avgSpeed = evt.loaded / Math.max(0.2, (now - startTime) / 1000);
      lastLoaded = evt.loaded;
      lastTime = now;
      onProgress(evt.loaded, evt.total, instantSpeed > 0 ? instantSpeed * 0.4 + avgSpeed * 0.6 : avgSpeed);
    };

    xhr.onload = () => {
      signal?.removeEventListener('abort', handleAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText || '{}');
          resolve({
            id: parsed.id,
            name: parsed.name || file.name,
            webViewLink: parsed.webViewLink,
          });
        } catch {
          resolve({ id: '', name: file.name });
        }
      } else if (xhr.status === 401 || xhr.status === 403) {
        const text = xhr.responseText || '';
        if (text.toLowerCase().includes('storagequotaexceeded')) {
          reject(new Error('QUOTA_EXCEEDED: This Google account has run out of storage space.'));
        } else {
          reject(new DriveAuthError('Session expired or permission denied during upload.', xhr.status));
        }
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener('abort', handleAbort);
      reject(new Error('Network error during upload. Check your connection and retry.'));
    };

    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.send(file);
  });
}

export async function listDriveMedia(params: {
  accessToken: string;
  accountEmail: string;
  accountName: string;
  accountColor: string;
  pageSize?: number;
}): Promise<DriveMediaItem[]> {
  const { accessToken, accountEmail, accountName, accountColor, pageSize = 48 } = params;
  const q = encodeURIComponent(
    `(mimeType contains 'image/' or mimeType contains 'video/') and trashed = false`
  );
  const fields = encodeURIComponent(
    'files(id,name,mimeType,size,createdTime,thumbnailLink,webViewLink)'
  );

  const res = await fetch(
    `${DRIVE_API}/files?q=${q}&orderBy=createdTime desc&pageSize=${pageSize}&fields=${fields}&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError('Session expired. Please reconnect this account to view media.', res.status);
  }
  if (!res.ok) {
    throw new Error(`Could not load media (${res.status})`);
  }

  const data = await res.json();
  const files = Array.isArray(data.files) ? data.files : [];

  return files.map((f: Record<string, unknown>) => {
    const mime = String(f.mimeType || '');
    const kind: MediaKind = mime.startsWith('video/') ? 'video' : 'photo';
    return {
      id: String(f.id || ''),
      name: String(f.name || 'Untitled'),
      mimeType: mime,
      kind,
      size: Number(f.size || 0),
      createdTime: String(f.createdTime || new Date().toISOString()),
      thumbnailLink: f.thumbnailLink ? String(f.thumbnailLink) : undefined,
      webViewLink: f.webViewLink ? String(f.webViewLink) : undefined,
      accountEmail,
      accountColor,
      accountName,
    };
  });
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthError('Permission denied or session expired.', res.status);
  }
  if (!res.ok && res.status !== 404) {
    throw new Error(`Could not delete file (${res.status})`);
  }
}
