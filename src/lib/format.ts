import type { MediaKind } from '../types';

export function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes)) return 'Unlimited';
  if (bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  const val = bytes / Math.pow(k, i);
  const digits = i === 0 ? 0 : val >= 100 ? 1 : decimals;
  return `${val.toFixed(digits)} ${sizes[i]}`;
}

export function formatSpeed(bps: number): string {
  if (!bps || bps <= 0) return '—';
  return `${formatBytes(bps, 1)}/s`;
}

export function formatPercent(used: number, total: number): number {
  if (!total || total <= 0 || !Number.isFinite(total)) return 0;
  return Math.min(100, Math.max(0, (used / total) * 100));
}

export function formatRelativeTime(isoOrMs: string | number | null): string {
  if (!isoOrMs) return 'Never';
  const time = typeof isoOrMs === 'string' ? new Date(isoOrMs).getTime() : isoOrMs;
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(time).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function classifyMedia(file: { type?: string; name: string }): MediaKind {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('image/')) return 'photo';
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', '3gp'].includes(ext)) return 'video';
  return 'photo';
}

export function getShortEmail(email: string): string {
  const [name, domain] = email.split('@');
  if (!domain) return email;
  if (name.length > 14) return `${name.slice(0, 12)}…@${domain}`;
  return email;
}
