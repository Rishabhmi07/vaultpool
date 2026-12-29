import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  HardDrive,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ACCOUNT_COLORS,
  DEFAULT_SETTINGS,
  MAX_ACCOUNTS,
  type AccountMetadata,
  type BackupHistoryEntry,
  type BackupQueueItem,
  type BackupSettings,
  type ConfirmState,
  type ConnectedAccount,
  type DriveMediaItem,
  type TabId,
  type ToastNotice,
} from './types';
import {
  getAccountToken,
  googleSignIn,
  hasAccountToken,
  initAuth,
  logoutAll,
  removeAccountToken,
} from './lib/firebaseAuth';
import {
  DriveAuthError,
  deleteDriveFile,
  ensureVaultFolder,
  fetchDriveAbout,
  listDriveMedia,
  uploadFileOriginalQuality,
} from './lib/driveApi';
import { classifyMedia, formatBytes, getShortEmail } from './lib/format';
import { useDeviceConditions } from './hooks/useDeviceConditions';
import { SignedOutLanding } from './components/SignedOutLanding';
import { OverviewTab } from './components/OverviewTab';
import { AccountsTab } from './components/AccountsTab';
import { BackupQueueTab } from './components/BackupQueueTab';
import { GalleryTab } from './components/GalleryTab';
import { ConfirmDialog } from './components/ConfirmDialog';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { SetupGuideModal } from './components/SetupGuideModal';
import { LegalPage, type LegalDocType } from './components/LegalPage';

function resolveLegalRoute(): LegalDocType | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  const hash = window.location.hash.toLowerCase();
  const pageParam = new URLSearchParams(window.location.search).get('page')?.toLowerCase();

  if (
    path === '/privacy' ||
    path === '/privacy-policy' ||
    hash === '#/privacy' ||
    hash === '#/privacy-policy' ||
    pageParam === 'privacy'
  ) {
    return 'privacy';
  }
  if (
    path === '/terms' ||
    path === '/terms-and-conditions' ||
    hash === '#/terms' ||
    hash === '#/terms-and-conditions' ||
    pageParam === 'terms'
  ) {
    return 'terms';
  }
  return null;
}

const STORAGE_SETTINGS_KEY = 'vaultpool_settings_v1';
const STORAGE_ACCOUNTS_KEY = 'vaultpool_accounts_meta_v1';
const STORAGE_TAB_KEY = 'vaultpool_last_tab_v1';
const STORAGE_HISTORY_KEY = 'vaultpool_history_v1';
const STORAGE_GALLERY_CACHE_KEY = 'vaultpool_gallery_cache_v1';

function loadSavedTab(): TabId {
  try {
    const raw = localStorage.getItem(STORAGE_TAB_KEY);
    if (raw === 'dashboard' || raw === 'backup' || raw === 'accounts' || raw === 'gallery') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'dashboard';
}

function loadSavedHistory(): BackupHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 200) : [];
  } catch {
    return [];
  }
}

function loadSavedGalleryCache(): DriveMediaItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_GALLERY_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 120) : [];
  } catch {
    return [];
  }
}

function loadSavedSettings(): BackupSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw), originalQuality: true };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSavedAccountsMeta(): AccountMetadata[] {
  try {
    const raw = localStorage.getItem(STORAGE_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_ACCOUNTS);
  } catch {
    return [];
  }
}

export default function App() {
  const [legalRoute, setLegalRoute] = useState<LegalDocType | null>(resolveLegalRoute);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const syncRoute = () => setLegalRoute(resolveLegalRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const navigatePath = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setLegalRoute(resolveLegalRoute());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const [activeTab, setActiveTab] = useState<TabId>(loadSavedTab);
  const [settings, setSettings] = useState<BackupSettings>(loadSavedSettings);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>(() =>
    loadSavedAccountsMeta().map((meta) => ({
      ...meta,
      status: hasAccountToken(meta.email) ? 'connected' : 'needs_reconnect',
    }))
  );
  const [queue, setQueue] = useState<BackupQueueItem[]>([]);
  const [history, setHistory] = useState<BackupHistoryEntry[]>(loadSavedHistory);
  const [isPaused, setIsPaused] = useState(false);

  const [isRefreshingQuotas, setIsRefreshingQuotas] = useState(false);
  const [galleryItems, setGalleryItems] = useState<DriveMediaItem[]>(loadSavedGalleryCache);
  const [isGalleryLoading, setIsGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const conditions = useDeviceConditions();

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const mixedInputRef = useRef<HTMLInputElement | null>(null);

  const activeAbortRef = useRef<AbortController | null>(null);
  const uploadingRef = useRef(false);
  const batchCompletedRef = useRef(0);
  const batchFailedRef = useRef(0);

  // Persist non-secret user preferences
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Remember last active tab so reopening VaultPool resumes right where you left off
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TAB_KEY, activeTab);
    } catch {
      // Ignore storage quota errors
    }
  }, [activeTab]);

  // Persist backup history log (no tokens stored)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history.slice(0, 200)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  // Persist cached gallery metadata for instant startup display
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GALLERY_CACHE_KEY, JSON.stringify(galleryItems.slice(0, 120)));
    } catch {
      // Ignore storage quota errors
    }
  }, [galleryItems]);

  // Persist non-secret account metadata ONLY (never access tokens)
  useEffect(() => {
    try {
      const metadataOnly: AccountMetadata[] = accounts.map((a) => ({
        email: a.email,
        displayName: a.displayName,
        photoLink: a.photoLink,
        priority: a.priority,
        quota: a.quota,
        lastSyncedAt: a.lastSyncedAt,
        colorHex: a.colorHex,
      }));
      localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(metadataOnly));
    } catch {
      // Ignore storage quota errors
    }
  }, [accounts]);

  const pushToast = useCallback(
    (title: string, message: string, tone: ToastNotice['tone'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  // Sync a single account's live quota using its in-memory token
  const refreshAccountQuota = useCallback(
    async (email: string) => {
      const token = getAccountToken(email);
      if (!token) {
        setAccounts((prev) =>
          prev.map((a) =>
            a.email === email
              ? { ...a, status: 'needs_reconnect', statusMessage: 'Reconnect to refresh quota.' }
              : a
          )
        );
        return;
      }

      try {
        const about = await fetchDriveAbout(token);
        setAccounts((prev) =>
          prev.map((a) =>
            a.email === email
              ? {
                  ...a,
                  displayName: about.displayName,
                  photoLink: about.photoLink || a.photoLink,
                  quota: about.quota,
                  lastSyncedAt: new Date().toISOString(),
                  status: 'connected',
                  statusMessage: undefined,
                }
              : a
          )
        );
      } catch (err) {
        if (err instanceof DriveAuthError) {
          removeAccountToken(email);
          setAccounts((prev) =>
            prev.map((a) =>
              a.email === email
                ? { ...a, status: 'needs_reconnect', statusMessage: err.message }
                : a
            )
          );
        } else {
          setAccounts((prev) =>
            prev.map((a) =>
              a.email === email
                ? {
                    ...a,
                    status: 'error',
                    statusMessage: err instanceof Error ? err.message : 'Quota fetch failed.',
                  }
                : a
            )
          );
        }
      }
    },
    []
  );

  const refreshAllQuotas = useCallback(async () => {
    setIsRefreshingQuotas(true);
    try {
      const activeEmails = accounts
        .filter((a) => hasAccountToken(a.email))
        .map((a) => a.email);
      await Promise.all(activeEmails.map((email) => refreshAccountQuota(email)));
    } finally {
      setIsRefreshingQuotas(false);
    }
  }, [accounts, refreshAccountQuota]);

  const fetchLiveGallery = useCallback(async () => {
    const activeAccounts = accounts.filter((a) => hasAccountToken(a.email));
    if (activeAccounts.length === 0) {
      setGalleryError('Showing last saved items. Reconnect at least one Google account to refresh live media.');
      return;
    }

    setIsGalleryLoading(true);
    setGalleryError(null);
    try {
      const results = await Promise.allSettled(
        activeAccounts.map(async (acc) => {
          const token = getAccountToken(acc.email);
          if (!token) return [];
          return listDriveMedia({
            accessToken: token,
            accountEmail: acc.email,
            accountName: acc.displayName,
            accountColor: acc.colorHex,
            pageSize: 40,
          });
        })
      );

      const merged: DriveMediaItem[] = [];
      let hadAuthIssue = false;

      results.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          merged.push(...res.value);
        } else if (res.reason instanceof DriveAuthError) {
          hadAuthIssue = true;
          const failedEmail = activeAccounts[idx]?.email;
          if (failedEmail) {
            removeAccountToken(failedEmail);
            setAccounts((prev) =>
              prev.map((a) =>
                a.email === failedEmail
                  ? { ...a, status: 'needs_reconnect', statusMessage: res.reason.message }
                  : a
              )
            );
          }
        }
      });

      merged.sort(
        (a, b) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime()
      );
      setGalleryItems(merged);
      if (hadAuthIssue) {
        setGalleryError('One or more accounts need to be reconnected to load their files.');
      }
    } catch (err) {
      setGalleryError(err instanceof Error ? err.message : 'Failed to load Drive gallery.');
    } finally {
      setIsGalleryLoading(false);
    }
  }, [accounts]);

  // Initialize auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        const email = (user.email || '').toLowerCase();
        if (email && hasAccountToken(email)) {
          setNeedsAuth(false);
        } else {
          setNeedsAuth(true);
        }
        setIsCheckingAuth(false);
      },
      () => {
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Load live gallery whenever user switches to Gallery tab
  useEffect(() => {
    if (!needsAuth && activeTab === 'gallery') {
      fetchLiveGallery();
    }
  }, [activeTab, needsAuth, fetchLiveGallery]);

  // Connect a Google account (primary sign-in or adding accounts 2..5)
  const connectGoogleAccount = useCallback(
    async (loginHint?: string) => {
      if (!loginHint && accounts.length >= MAX_ACCOUNTS && !needsAuth) {
        pushToast(
          'Maximum reached',
          `You can manage up to ${MAX_ACCOUNTS} Google accounts in VaultPool.`,
          'warning'
        );
        return;
      }

      setIsSigningIn(true);
      setAuthNotice(null);
      try {
        const { accessToken, email } = await googleSignIn({
          forceAccountPicker: !loginHint,
          loginHint,
        });

        const about = await fetchDriveAbout(accessToken);
        const normalizedEmail = about.emailAddress || email;

        setAccounts((prev) => {
          const existingIdx = prev.findIndex((a) => a.email === normalizedEmail);
          if (existingIdx !== -1) {
            return prev.map((a, idx) =>
              idx === existingIdx
                ? {
                    ...a,
                    displayName: about.displayName,
                    photoLink: about.photoLink || a.photoLink,
                    quota: about.quota,
                    lastSyncedAt: new Date().toISOString(),
                    status: 'connected',
                    statusMessage: undefined,
                  }
                : a
            );
          }

          if (prev.length >= MAX_ACCOUNTS) {
            return prev;
          }

          const usedColors = new Set(prev.map((a) => a.colorHex));
          const nextColor =
            ACCOUNT_COLORS.find((c) => !usedColors.has(c)) ||
            ACCOUNT_COLORS[prev.length % ACCOUNT_COLORS.length];

          return [
            ...prev,
            {
              email: normalizedEmail,
              displayName: about.displayName,
              photoLink: about.photoLink,
              priority: prev.length,
              quota: about.quota,
              lastSyncedAt: new Date().toISOString(),
              colorHex: nextColor,
              status: 'connected',
            },
          ];
        });

        setNeedsAuth(false);
        pushToast(
          'Account connected',
          `${normalizedEmail} is ready (${
            about.quota.isUnlimited ? 'Unlimited' : formatBytes(about.quota.remaining, 1) + ' free'
          }).`,
          'success'
        );
      } catch (err) {
        const rawMsg =
          err instanceof Error
            ? err.message
            : 'Sign-in was cancelled or blocked. Allow pop-ups and try again.';
        const lower = rawMsg.toLowerCase();
        let friendlyMsg = rawMsg;

        if (lower.includes('access_denied') || lower.includes('verification')) {
          friendlyMsg =
            'Access blocked (Error 403): Add this Google account under Test users in Google Cloud Console, or publish the app. Open the Setup Guide below for exact steps.';
        } else if (lower.includes('unauthorized-domain')) {
          friendlyMsg =
            'This app domain is not yet allowed in Firebase Auth / Google Cloud Authorized origins. Open the Setup Guide to copy this URL and add it.';
        } else if (lower.includes('popup-blocked')) {
          friendlyMsg =
            'Pop-up was blocked by your browser. Please allow pop-ups for VaultPool and try again.';
        } else if (lower.includes('popup-closed-by-user')) {
          friendlyMsg = 'Sign-in window was closed before completing login.';
        }

        if (needsAuth) {
          setAuthNotice(friendlyMsg);
        } else {
          pushToast('Could not connect account', friendlyMsg, 'error');
          if (lower.includes('access_denied') || lower.includes('unauthorized-domain')) {
            setShowSetupGuide(true);
          }
        }
      } finally {
        setIsSigningIn(false);
      }
    },
    [accounts.length, needsAuth, pushToast]
  );

  // Move priority up/down for failover routing
  const handleMovePriority = useCallback((email: string, direction: 'up' | 'down') => {
    setAccounts((prev) => {
      const sorted = [...prev].sort((a, b) => a.priority - b.priority);
      const idx = sorted.findIndex((a) => a.email === email);
      if (idx === -1) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
      [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
      return sorted.map((a, i) => ({ ...a, priority: i }));
    });
  }, []);

  const handleRemoveAccount = useCallback(
    (email: string) => {
      setConfirmState({
        title: `Disconnect ${getShortEmail(email)}?`,
        description:
          'VaultPool will stop uploading new files to this Google Drive account and clear its session token. Files already saved inside Google Drive will not be deleted.',
        confirmLabel: 'Disconnect Account',
        destructive: true,
        onConfirm: () => {
          removeAccountToken(email);
          setAccounts((prev) => {
            const remaining = prev
              .filter((a) => a.email !== email)
              .sort((a, b) => a.priority - b.priority)
              .map((a, i) => ({ ...a, priority: i }));
            if (remaining.every((a) => !hasAccountToken(a.email))) {
              setNeedsAuth(true);
            }
            return remaining;
          });
          pushToast('Account removed', `${email} disconnected from VaultPool.`, 'info');
        },
      });
    },
    [pushToast]
  );

  const handleSignOutAll = useCallback(() => {
    setConfirmState({
      title: 'Sign out of all Google accounts?',
      description:
        'Active uploads will be paused and all in-memory access tokens will be cleared. Your backups in Google Drive remain safe.',
      confirmLabel: 'Sign Out',
      destructive: false,
      onConfirm: async () => {
        activeAbortRef.current?.abort();
        await logoutAll();
        setAccounts((prev) => prev.map((a) => ({ ...a, status: 'needs_reconnect' })));
        setNeedsAuth(true);
      },
    });
  }, []);

  // Compute current backup rule blocker (returns null when uploads are allowed)
  const ruleBlockReason = useMemo(() => {
    if (!conditions.isOnline) return 'Waiting for internet connection';
    if (settings.wifiOnly && conditions.connectionType === 'cellular') {
      return 'Paused · Waiting for Wi-Fi connection';
    }
    if (settings.chargingOnly && conditions.batterySupported && conditions.isCharging === false) {
      return 'Paused · Waiting for device to charge';
    }
    const hasConnected = accounts.some((a) => a.status === 'connected' && hasAccountToken(a.email));
    if (!hasConnected) return 'Reconnect a Google account to resume';
    return null;
  }, [accounts, conditions, settings.chargingOnly, settings.wifiOnly]);

  // Smart failover account picker
  const selectTargetAccount = useCallback(
    (
      fileSize: number,
      excludeEmails: Set<string> = new Set()
    ): { account: ConnectedAccount | null; switchedReason?: string } => {
      const reserveBytes = settings.reserveSpaceMB * 1024 * 1024;
      const ordered = [...accounts].sort((a, b) => a.priority - b.priority);

      let skippedReason: string | undefined;
      for (let i = 0; i < ordered.length; i++) {
        const acc = ordered[i];
        if (excludeEmails.has(acc.email)) {
          skippedReason = `Switched to next account · ${getShortEmail(acc.email)} full`;
          continue;
        }
        if (acc.status !== 'connected' || !hasAccountToken(acc.email)) {
          continue;
        }
        if (!acc.quota || acc.quota.isUnlimited) {
          return { account: acc, switchedReason: skippedReason };
        }
        const usableRemaining = acc.quota.remaining - reserveBytes;
        if (usableRemaining >= fileSize) {
          return { account: acc, switchedReason: skippedReason };
        }
        skippedReason = `Switched from Account ${i + 1} · below ${settings.reserveSpaceMB} MB reserve`;
      }

      return { account: null, switchedReason: skippedReason };
    },
    [accounts, settings.reserveSpaceMB]
  );

  const activeTargetAccount = useMemo(() => {
    return selectTargetAccount(1).account;
  }, [selectTargetAccount]);

  // Add selected phone/computer files to queue
  const enqueueFiles = useCallback(
    (fileList: FileList | null, forcedKind?: 'photo' | 'video') => {
      if (!fileList || fileList.length === 0) return;
      const incoming: BackupQueueItem[] = [];
      let skippedByRule = 0;

      Array.from(fileList).forEach((file) => {
        const kind = forcedKind || classifyMedia(file);
        if (kind === 'photo' && !settings.backupPhotos) {
          skippedByRule++;
          return;
        }
        if (kind === 'video' && !settings.backupVideos) {
          skippedByRule++;
          return;
        }
        const previewUrl = kind === 'photo' ? URL.createObjectURL(file) : undefined;
        incoming.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          file,
          name: file.name,
          size: file.size,
          mimeType: file.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg'),
          kind,
          previewUrl,
          status: 'queued',
          progress: 0,
          bytesUploaded: 0,
          speedBps: 0,
          targetAccountEmail: null,
          attempts: 0,
          addedAt: Date.now(),
        });
      });

      if (incoming.length > 0) {
        setQueue((prev) => [...incoming, ...prev]);
        pushToast(
          `Added ${incoming.length} file${incoming.length > 1 ? 's' : ''}`,
          settings.autoBackup
            ? 'Backup starting automatically in original quality.'
            : 'Queued — resume backup when ready.',
          'info'
        );
      } else if (skippedByRule > 0) {
        pushToast(
          'Skipped by backup rules',
          'Enable Photos or Videos backup in Backup Rules to queue those files.',
          'warning'
        );
      }
    },
    [pushToast, settings.autoBackup, settings.backupPhotos, settings.backupVideos]
  );

  // Automatic queue processor with failover, pause/resume, wake lock, and completion notifications
  useEffect(() => {
    if (needsAuth || isPaused || !settings.autoBackup || ruleBlockReason || uploadingRef.current) {
      return;
    }

    const nextItem = queue.find((q) => {
      if (q.status !== 'queued' && q.status !== 'waiting_rule' && q.status !== 'paused') {
        return false;
      }
      if (q.kind === 'photo' && !settings.backupPhotos) return false;
      if (q.kind === 'video' && !settings.backupVideos) return false;
      return true;
    });

    if (!nextItem) return;

    const runUpload = async () => {
      uploadingRef.current = true;
      const excludeEmails = new Set<string>();
      let uploaded = false;
      let wakeLockSentinel: { release?: () => Promise<void> } | null = null;

      try {
        if (settings.keepAwakeDuringUpload && 'wakeLock' in navigator) {
          wakeLockSentinel = await (
            navigator as unknown as { wakeLock: { request: (type: string) => Promise<{ release?: () => Promise<void> }> } }
          ).wakeLock
            .request('screen')
            .catch(() => null);
        }

        while (!uploaded && excludeEmails.size < MAX_ACCOUNTS) {
          const { account, switchedReason } = selectTargetAccount(nextItem.size, excludeEmails);
          if (!account) {
            setQueue((prev) =>
              prev.map((q) =>
                q.id === nextItem.id
                  ? {
                      ...q,
                      status: 'failed',
                      attempts: q.attempts + 1,
                      errorMessage:
                        'All connected Google accounts are full or below your reserve threshold. Add another account or free space.',
                    }
                  : q
              )
            );
            batchFailedRef.current += 1;
            break;
          }

          const token = getAccountToken(account.email);
          if (!token) {
            excludeEmails.add(account.email);
            continue;
          }

          const controller = new AbortController();
          activeAbortRef.current = controller;

          setQueue((prev) =>
            prev.map((q) =>
              q.id === nextItem.id
                ? {
                    ...q,
                    status: 'uploading',
                    targetAccountEmail: account.email,
                    switchedReason: switchedReason || q.switchedReason,
                    errorMessage: undefined,
                    attempts: q.attempts + 1,
                  }
                : q
            )
          );

          try {
            const folderId = await ensureVaultFolder(token, account.email, nextItem.kind);
            const result = await uploadFileOriginalQuality({
              accessToken: token,
              file: nextItem.file,
              folderId,
              signal: controller.signal,
              onProgress: (loaded, total, speedBps) => {
                const pct = total > 0 ? Math.min(100, (loaded / total) * 100) : 0;
                setQueue((prev) =>
                  prev.map((q) =>
                    q.id === nextItem.id
                      ? { ...q, bytesUploaded: loaded, progress: pct, speedBps }
                      : q
                  )
                );
              },
            });

            uploaded = true;
            batchCompletedRef.current += 1;

            setHistory((prev) => [
              {
                id: `${nextItem.id}-${Date.now()}`,
                name: nextItem.name,
                size: nextItem.size,
                kind: nextItem.kind,
                accountEmail: account.email,
                status: 'completed',
                driveFileId: result.id,
                driveWebViewLink: result.webViewLink,
                timestamp: Date.now(),
              },
              ...prev.slice(0, 199),
            ]);

            setQueue((prev) => {
              const updated = prev.map((q) =>
                q.id === nextItem.id
                  ? {
                      ...q,
                      status: 'completed' as const,
                      progress: 100,
                      bytesUploaded: nextItem.size,
                      driveFileId: result.id,
                      driveWebViewLink: result.webViewLink,
                      completedAt: Date.now(),
                    }
                  : q
              );

              // Check if the entire active queue just finished
              const stillPending = updated.some(
                (q) =>
                  q.status === 'queued' ||
                  q.status === 'waiting_rule' ||
                  q.status === 'uploading' ||
                  q.status === 'paused'
              );
              if (!stillPending && batchCompletedRef.current > 0) {
                const doneCount = batchCompletedRef.current;
                const failCount = batchFailedRef.current;
                batchCompletedRef.current = 0;
                batchFailedRef.current = 0;

                const title = 'VaultPool backup complete';
                const body =
                  failCount > 0
                    ? `${doneCount} file(s) backed up in original quality · ${failCount} failed.`
                    : `All ${doneCount} file(s) backed up in original quality.`;

                pushToast(title, body, failCount > 0 ? 'warning' : 'success');
                if (settings.notificationsEnabled) {
                  conditions.sendSystemNotification(title, body);
                }
              }

              return updated;
            });

            // Refresh quota for the account we just uploaded to
            refreshAccountQuota(account.email);
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
              setQueue((prev) =>
                prev.map((q) =>
                  q.id === nextItem.id ? { ...q, status: 'paused', speedBps: 0 } : q
                )
              );
              break;
            }

            if (err instanceof Error && err.message.startsWith('QUOTA_EXCEEDED')) {
              excludeEmails.add(account.email);
              // Update quota remaining to 0 so future items immediately skip this account
              setAccounts((prev) =>
                prev.map((a) =>
                  a.email === account.email && a.quota
                    ? { ...a, quota: { ...a.quota, remaining: 0, usage: a.quota.limit } }
                    : a
                )
              );
              continue;
            }

            if (err instanceof DriveAuthError) {
              removeAccountToken(account.email);
              setAccounts((prev) =>
                prev.map((a) =>
                  a.email === account.email
                    ? { ...a, status: 'needs_reconnect', statusMessage: err.message }
                    : a
                )
              );
              excludeEmails.add(account.email);
              continue;
            }

            const failMsg = err instanceof Error ? err.message : 'Upload failed.';
            setHistory((prev) => [
              {
                id: `${nextItem.id}-fail-${Date.now()}`,
                name: nextItem.name,
                size: nextItem.size,
                kind: nextItem.kind,
                accountEmail: account.email,
                status: 'failed',
                errorMessage: failMsg,
                timestamp: Date.now(),
              },
              ...prev.slice(0, 199),
            ]);
            setQueue((prev) =>
              prev.map((q) =>
                q.id === nextItem.id
                  ? {
                      ...q,
                      status: 'failed',
                      speedBps: 0,
                      errorMessage: failMsg,
                    }
                  : q
              )
            );
            batchFailedRef.current += 1;
            break;
          }
        }
      } finally {
        activeAbortRef.current = null;
        uploadingRef.current = false;
        wakeLockSentinel?.release?.().catch(() => {});
      }
    };

    runUpload();
  }, [
    queue,
    isPaused,
    needsAuth,
    ruleBlockReason,
    settings,
    selectTargetAccount,
    refreshAccountQuota,
    pushToast,
    conditions,
  ]);

  const handleTogglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      if (next && activeAbortRef.current) {
        activeAbortRef.current.abort();
      } else if (!next) {
        setQueue((items) =>
          items.map((q) => (q.status === 'paused' ? { ...q, status: 'queued' } : q))
        );
      }
      return next;
    });
  }, []);

  const handleRetryItem = useCallback((id: string) => {
    setIsPaused(false);
    setQueue((prev) =>
      prev.map((q) =>
        q.id === id ? { ...q, status: 'queued', errorMessage: undefined, progress: 0 } : q
      )
    );
  }, []);

  const handleRetryAllFailed = useCallback(() => {
    setIsPaused(false);
    setQueue((prev) =>
      prev.map((q) =>
        q.status === 'failed' ? { ...q, status: 'queued', errorMessage: undefined, progress: 0 } : q
      )
    );
  }, []);

  const handleRemoveQueueItem = useCallback((id: string) => {
    setQueue((prev) => {
      const item = prev.find((q) => q.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  }, []);

  const handleClearCompleted = useCallback(() => {
    setQueue((prev) => {
      prev.forEach((q) => {
        if (q.status === 'completed' && q.previewUrl) URL.revokeObjectURL(q.previewUrl);
      });
      return prev.filter((q) => q.status !== 'completed');
    });
  }, []);

  const handleDeleteGalleryItem = useCallback(
    (item: DriveMediaItem) => {
      setConfirmState({
        title: `Delete "${item.name}"?`,
        description: `This permanently deletes this file from ${item.accountEmail}'s Google Drive storage. This action cannot be undone.`,
        confirmLabel: 'Delete Permanently',
        destructive: true,
        onConfirm: async () => {
          const token = getAccountToken(item.accountEmail);
          if (!token) {
            pushToast('Reconnect needed', `Reconnect ${item.accountEmail} to delete files.`, 'warning');
            return;
          }
          try {
            await deleteDriveFile(token, item.id);
            setGalleryItems((prev) =>
              prev.filter((g) => !(g.id === item.id && g.accountEmail === item.accountEmail))
            );
            refreshAccountQuota(item.accountEmail);
            pushToast('File deleted', `${item.name} was deleted from Google Drive.`, 'info');
          } catch (err) {
            pushToast(
              'Delete failed',
              err instanceof Error ? err.message : 'Could not delete file.',
              'error'
            );
          }
        },
      });
    },
    [pushToast, refreshAccountQuota]
  );

  const handleEnableNotifications = useCallback(async () => {
    const perm = await conditions.requestNotificationPermission();
    if (perm === 'granted') {
      pushToast('Notifications enabled', 'You will be alerted when backups finish.', 'success');
    } else if (perm === 'denied') {
      pushToast(
        'Notifications blocked',
        'Enable notifications in your browser settings to receive system alerts.',
        'warning'
      );
    }
  }, [conditions, pushToast]);

  const handleTestNotification = useCallback(() => {
    pushToast('VaultPool test alert', 'Backup complete notifications are working.', 'success');
    conditions.sendSystemNotification(
      'VaultPool test alert',
      'You will see this notification when your photo & video backup finishes.'
    );
  }, [conditions, pushToast]);

  // Legal pages are always public and never gated behind sign-in
  if (legalRoute) {
    return <LegalPage type={legalRoute} onNavigate={navigatePath} />;
  }

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <img src="/icon.svg" alt="VaultPool" className="h-10 w-10 rounded-xl" />
          <p className="text-sm font-medium text-slate-600">Loading VaultPool...</p>
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <>
        <SignedOutLanding
          onSignIn={() => connectGoogleAccount()}
          onOpenSetupGuide={() => setShowSetupGuide(true)}
          onNavigate={navigatePath}
          isSigningIn={isSigningIn}
          notice={authNotice}
        />
        <SetupGuideModal
          isOpen={showSetupGuide}
          onClose={() => setShowSetupGuide(false)}
          defaultTab="owner"
        />
      </>
    );
  }

  const navItems: { id: TabId; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'backup', label: 'Backup', icon: Upload },
    { id: 'accounts', label: 'Accounts', icon: Users },
    { id: 'gallery', label: 'Gallery', icon: ImageIcon },
  ];

  const activeUploadsCount = queue.filter(
    (q) => q.status === 'uploading' || q.status === 'queued'
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Hidden native file pickers */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          enqueueFiles(e.target.files, 'photo');
          e.target.value = '';
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          enqueueFiles(e.target.files, 'video');
          e.target.value = '';
        }}
      />
      <input
        ref={mixedInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          enqueueFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
          <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
            <img src="/icon.svg" alt="VaultPool" className="h-8 w-8 rounded-lg" />
            <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              VaultPool
            </span>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex h-11 w-full items-center justify-between rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'backup' && activeUploadsCount > 0 && (
                    <span className="font-mono text-xs text-blue-700 tabular-nums">
                      {activeUploadsCount}
                    </span>
                  )}
                  {item.id === 'accounts' && (
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {accounts.length}/{MAX_ACCOUNTS}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-100 p-4 space-y-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-500">
              <HardDrive className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {accounts.filter((a) => a.status === 'connected').length} active session(s)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowSetupGuide(true)}
              className="flex h-10 w-full items-center gap-2.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <BookOpen className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              <span>Console Setup Guide</span>
            </button>
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={handleSignOutAll}
              className="flex h-10 w-full items-center gap-2.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  navigatePath('/privacy');
                }}
                className="hover:text-slate-700"
              >
                Privacy Policy
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  navigatePath('/terms');
                }}
                className="hover:text-slate-700"
              >
                Terms
              </a>
            </div>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Top Bar (<= 56px on mobile) */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <img src="/icon.svg" alt="VaultPool" className="h-7 w-7 rounded-lg shrink-0" />
              <span className="truncate text-base font-bold tracking-tight text-slate-900">
                VaultPool
              </span>
            </div>

            <div className="hidden lg:flex lg:items-center lg:gap-2 lg:text-sm">
              <span className="text-slate-400">VaultPool</span>
              <span className="text-slate-300">/</span>
              <span className="font-medium text-slate-900">
                {navItems.find((n) => n.id === activeTab)?.label}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="lg:hidden">
                <PWAInstallButton compact />
              </div>
              <button
                type="button"
                onClick={() => connectGoogleAccount()}
                disabled={accounts.length >= MAX_ACCOUNTS || isSigningIn}
                className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {accounts.length >= MAX_ACCOUNTS ? '5/5 Accounts' : '+ Add Account'}
              </button>
            </div>
          </header>

          {/* Main scrollable viewport */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
            {activeTab === 'dashboard' && (
              <OverviewTab
                accounts={accounts}
                queue={queue}
                settings={settings}
                isPaused={isPaused}
                isLoadingQuota={isRefreshingQuotas}
                activeTargetAccount={activeTargetAccount}
                conditions={conditions}
                ruleBlockReason={ruleBlockReason}
                onTogglePause={handleTogglePause}
                onPickPhotos={() => photoInputRef.current?.click()}
                onPickVideos={() => videoInputRef.current?.click()}
                onAddAccount={() => connectGoogleAccount()}
                onReconnectAccount={(email) => connectGoogleAccount(email)}
                onRefreshAllQuotas={refreshAllQuotas}
                onRetryFailed={handleRetryAllFailed}
                onNavigate={setActiveTab}
                onToggleAutoBackup={() =>
                  setSettings((prev) => ({ ...prev, autoBackup: !prev.autoBackup }))
                }
              />
            )}

            {activeTab === 'backup' && (
              <BackupQueueTab
                queue={queue}
                history={history}
                settings={settings}
                isPaused={isPaused}
                conditions={conditions}
                ruleBlockReason={ruleBlockReason}
                onUpdateSettings={(patch) =>
                  setSettings((prev) => ({ ...prev, ...patch, originalQuality: true }))
                }
                onPickPhotos={() => photoInputRef.current?.click()}
                onPickVideos={() => videoInputRef.current?.click()}
                onPickMixed={() => mixedInputRef.current?.click()}
                onTogglePause={handleTogglePause}
                onRetryItem={handleRetryItem}
                onRetryAllFailed={handleRetryAllFailed}
                onRemoveItem={handleRemoveQueueItem}
                onClearCompleted={handleClearCompleted}
                onClearHistory={() => {
                  setConfirmState({
                    title: 'Clear saved backup history?',
                    description:
                      'This only clears the local log on this device. Your uploaded files inside Google Drive stay untouched.',
                    confirmLabel: 'Clear History',
                    destructive: false,
                    onConfirm: () => setHistory([]),
                  });
                }}
                onEnableNotifications={handleEnableNotifications}
                onTestNotification={handleTestNotification}
              />
            )}

            {activeTab === 'accounts' && (
              <AccountsTab
                accounts={accounts}
                activeTargetEmail={activeTargetAccount?.email || null}
                settings={settings}
                isConnecting={isSigningIn}
                isRefreshing={isRefreshingQuotas}
                onAddAccount={() => connectGoogleAccount()}
                onReconnectAccount={(email) => connectGoogleAccount(email)}
                onRefreshAccount={refreshAccountQuota}
                onRefreshAll={refreshAllQuotas}
                onMovePriority={handleMovePriority}
                onRemoveAccount={handleRemoveAccount}
                onUpdateReserveMB={(mb) =>
                  setSettings((prev) => ({ ...prev, reserveSpaceMB: mb }))
                }
                onOpenSetupGuide={() => setShowSetupGuide(true)}
              />
            )}

            {activeTab === 'gallery' && (
              <GalleryTab
                accounts={accounts}
                items={galleryItems}
                isLoading={isGalleryLoading}
                error={galleryError}
                onRefresh={fetchLiveGallery}
                onDeleteItem={handleDeleteGalleryItem}
                onPickMedia={() => mixedInputRef.current?.click()}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (60px height, <=15% total sticky budget with 56px header) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md lg:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid h-[60px] grid-cols-4 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex h-full flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? 'text-blue-700' : 'text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toasts */}
      <div className="pointer-events-none fixed right-4 top-16 z-50 flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lg ${
              toast.tone === 'success'
                ? 'border-emerald-200'
                : toast.tone === 'warning'
                ? 'border-amber-200'
                : toast.tone === 'error'
                ? 'border-rose-200'
                : 'border-slate-200'
            }`}
          >
            <CheckCircle2
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                toast.tone === 'success'
                  ? 'text-emerald-600'
                  : toast.tone === 'warning'
                  ? 'text-amber-600'
                  : toast.tone === 'error'
                  ? 'text-rose-600'
                  : 'text-blue-700'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900">{toast.title}</p>
              <p className="mt-0.5 text-xs text-slate-600">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <OfflineBanner isOnline={conditions.isOnline} />
      <ConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />
      <SetupGuideModal
        isOpen={showSetupGuide}
        onClose={() => setShowSetupGuide(false)}
        defaultTab="self"
      />
    </div>
  );
}
