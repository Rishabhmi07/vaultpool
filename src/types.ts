export type TabId = 'dashboard' | 'backup' | 'accounts' | 'gallery';

export type MediaKind = 'photo' | 'video';

export interface StorageQuota {
  limit: number; // bytes (0 means unlimited / workspace pool)
  usage: number; // total bytes used across Google account
  usageInDrive: number;
  usageInDriveTrash: number;
  remaining: number; // computed bytes remaining (Infinity if limit === 0)
  isUnlimited: boolean;
}

export interface AccountMetadata {
  email: string;
  displayName: string;
  photoLink?: string;
  priority: number; // 0 = first account tried, up to 4
  quota: StorageQuota | null;
  lastSyncedAt: string | null;
  colorHex: string;
}

export interface ConnectedAccount extends AccountMetadata {
  status: 'connected' | 'needs_reconnect' | 'error';
  statusMessage?: string;
  photosCount?: number;
  videosCount?: number;
}

export type QueueItemStatus =
  | 'queued'
  | 'waiting_rule'
  | 'uploading'
  | 'paused'
  | 'completed'
  | 'failed';

export interface BackupQueueItem {
  id: string;
  file: File;
  name: string;
  size: number;
  mimeType: string;
  kind: MediaKind;
  previewUrl?: string;
  status: QueueItemStatus;
  progress: number; // 0 - 100
  bytesUploaded: number;
  speedBps: number;
  targetAccountEmail: string | null;
  switchedReason?: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  errorMessage?: string;
  attempts: number;
  addedAt: number;
  completedAt?: number;
}

export interface BackupSettings {
  autoBackup: boolean;
  wifiOnly: boolean;
  chargingOnly: boolean;
  backupPhotos: boolean;
  backupVideos: boolean;
  originalQuality: boolean; // Kept true for lossless original bytes
  notificationsEnabled: boolean;
  reserveSpaceMB: number; // Switch to next account before hitting hard 0
  keepAwakeDuringUpload: boolean;
}

export interface DriveMediaItem {
  id: string;
  name: string;
  mimeType: string;
  kind: MediaKind;
  size: number;
  createdTime: string;
  thumbnailLink?: string;
  webViewLink?: string;
  accountEmail: string;
  accountColor: string;
  accountName: string;
}

export interface BackupHistoryEntry {
  id: string;
  name: string;
  size: number;
  kind: MediaKind;
  accountEmail: string;
  status: 'completed' | 'failed';
  driveFileId?: string;
  driveWebViewLink?: string;
  errorMessage?: string;
  timestamp: number;
}

export interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

export interface ToastNotice {
  id: string;
  title: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export const ACCOUNT_COLORS = [
  '#1D4ED8', // Royal Blue
  '#0D9488', // Deep Teal
  '#4F46E5', // Indigo
  '#D97706', // Amber
  '#BE123C', // Crimson Rose
] as const;

export const MAX_ACCOUNTS = 5;

export const DEFAULT_SETTINGS: BackupSettings = {
  autoBackup: true,
  wifiOnly: false,
  chargingOnly: false,
  backupPhotos: true,
  backupVideos: true,
  originalQuality: true,
  notificationsEnabled: true,
  reserveSpaceMB: 500,
  keepAwakeDuringUpload: true,
};
