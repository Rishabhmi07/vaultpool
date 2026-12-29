import {
  BatteryCharging,
  Bell,
  Film,
  HardDrive,
  Image as ImageIcon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Upload,
  Wifi,
} from 'lucide-react';
import type {
  BackupQueueItem,
  BackupSettings,
  ConnectedAccount,
  TabId,
} from '../types';
import { MAX_ACCOUNTS } from '../types';
import { formatBytes, formatPercent, formatSpeed, getShortEmail } from '../lib/format';
import type { DeviceConditions } from '../hooks/useDeviceConditions';

interface OverviewTabProps {
  accounts: ConnectedAccount[];
  queue: BackupQueueItem[];
  settings: BackupSettings;
  isPaused: boolean;
  isLoadingQuota: boolean;
  activeTargetAccount: ConnectedAccount | null;
  conditions: DeviceConditions;
  ruleBlockReason: string | null;
  onTogglePause: () => void;
  onPickPhotos: () => void;
  onPickVideos: () => void;
  onAddAccount: () => void;
  onReconnectAccount: (email: string) => void;
  onRefreshAllQuotas: () => void;
  onRetryFailed: () => void;
  onNavigate: (tab: TabId) => void;
  onToggleAutoBackup: () => void;
}

export function OverviewTab({
  accounts,
  queue,
  settings,
  isPaused,
  isLoadingQuota,
  activeTargetAccount,
  conditions,
  ruleBlockReason,
  onTogglePause,
  onPickPhotos,
  onPickVideos,
  onAddAccount,
  onReconnectAccount,
  onRefreshAllQuotas,
  onRetryFailed,
  onNavigate,
  onToggleAutoBackup,
}: OverviewTabProps) {
  const ordered = [...accounts].sort((a, b) => a.priority - b.priority);
  const quotaAccounts = ordered.filter((a) => a.quota && !a.quota.isUnlimited);
  const hasUnlimited = ordered.some((a) => a.quota?.isUnlimited);

  const totalLimit = quotaAccounts.reduce((acc, a) => acc + (a.quota?.limit || 0), 0);
  const totalUsed = quotaAccounts.reduce((acc, a) => acc + (a.quota?.usage || 0), 0);
  const totalRemaining = Math.max(0, totalLimit - totalUsed);
  const totalPct = formatPercent(totalUsed, totalLimit);

  const uploadingCount = queue.filter((q) => q.status === 'uploading').length;
  const queuedCount = queue.filter(
    (q) => q.status === 'queued' || q.status === 'waiting_rule' || q.status === 'paused'
  ).length;
  const completedCount = queue.filter((q) => q.status === 'completed').length;
  const failedItems = queue.filter((q) => q.status === 'failed');
  const activeUpload = queue.find((q) => q.status === 'uploading') || null;
  const previewQueue = queue.slice(0, 5);

  const connectedCount = ordered.filter((a) => a.status === 'connected').length;

  return (
    <div className="space-y-6">
      {/* Header row with quick upload triggers */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Storage &amp; Backup Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {connectedCount} of {MAX_ACCOUNTS} accounts active · Original quality enabled
            {activeTargetAccount ? ` · Next target: ${getShortEmail(activeTargetAccount.email)}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onPickPhotos}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            <span>Add Photos</span>
          </button>
          <button
            type="button"
            onClick={onPickVideos}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Film className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Add Videos</span>
          </button>
        </div>
      </div>

      {/* Unified Storage Pool Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-600">Combined Storage Pool</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
              <span className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {hasUnlimited ? 'Unlimited' : formatBytes(totalUsed, 2)}
              </span>
              {!hasUnlimited && (
                <span className="font-mono text-sm text-slate-500 tabular-nums">
                  of {formatBytes(totalLimit, 1)} used ({totalPct.toFixed(1)}%)
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onRefreshAllQuotas}
            disabled={isLoadingQuota || connectedCount === 0}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoadingQuota ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh Quota</span>
          </button>
        </div>

        {/* Segmented multi-account storage bar */}
        <div className="mt-5">
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
            {totalLimit > 0 ? (
              ordered.map((acc) => {
                if (!acc.quota || acc.quota.isUnlimited) return null;
                const widthPct = (acc.quota.usage / totalLimit) * 100;
                if (widthPct <= 0) return null;
                return (
                  <div
                    key={acc.email}
                    style={{
                      width: `${Math.max(widthPct, 0.8)}%`,
                      backgroundColor: acc.colorHex,
                    }}
                    title={`${acc.email}: ${formatBytes(acc.quota.usage)} used`}
                    className="h-full transition-all duration-300"
                  />
                );
              })
            ) : (
              <div className="h-full w-0 bg-blue-600" />
            )}
          </div>

          {/* Account color legend — unboxed clean inline text */}
          <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
            {ordered.map((acc, idx) => (
              <div key={acc.email} className="inline-flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: acc.colorHex }}
                  aria-hidden="true"
                />
                <span className="font-medium text-slate-800">Account {idx + 1}</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {acc.quota
                    ? acc.quota.isUnlimited
                      ? 'Unlimited'
                      : `${formatBytes(acc.quota.remaining, 1)} free`
                    : 'Quota pending'}
                </span>
              </div>
            ))}
            {ordered.length === 0 && (
              <span className="text-slate-500">Connect a Google Drive account to view live storage.</span>
            )}
          </div>
        </div>

        {/* 4-column metric strip separated by hairline */}
        <div className="mt-6 grid grid-cols-2 gap-6 border-t border-slate-100 pt-5 lg:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Free Available</p>
            <p className="mt-1 font-mono text-lg font-semibold text-emerald-700 tabular-nums">
              {hasUnlimited ? 'Unlimited' : formatBytes(totalRemaining, 2)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Reserve Threshold</p>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {settings.reserveSpaceMB >= 1024
                ? `${(settings.reserveSpaceMB / 1024).toFixed(1)} GB`
                : `${settings.reserveSpaceMB} MB`}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Queue Status</p>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {uploadingCount > 0
                ? `${uploadingCount} active`
                : queuedCount > 0
                ? `${queuedCount} queued`
                : `${completedCount} done`}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Failed Uploads</p>
            <p
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                failedItems.length > 0 ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {failedItems.length}
            </p>
          </div>
        </div>
      </section>

      {/* Two-column workspace: Live Backup Engine + 5-Account Slots */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Active Engine & Queue Preview */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Backup Engine</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isPaused
                  ? 'Paused manually — tap Resume to continue uploading.'
                  : ruleBlockReason
                  ? ruleBlockReason
                  : settings.autoBackup
                  ? 'Auto-backup active while VaultPool is open.'
                  : 'Manual backup mode — start uploads when ready.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {failedItems.length > 0 && (
                <button
                  type="button"
                  onClick={onRetryFailed}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-medium text-rose-700 hover:bg-rose-100 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry {failedItems.length}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onTogglePause}
                className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isPaused
                    ? 'bg-blue-700 text-white hover:bg-blue-800'
                    : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                {isPaused ? (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Live readiness strip — unboxed inline metadata */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-slate-100 py-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Wifi
                className={`h-3.5 w-3.5 ${
                  conditions.isOnline ? 'text-emerald-600' : 'text-rose-600'
                }`}
                aria-hidden="true"
              />
              {conditions.isOnline
                ? conditions.connectionType === 'wifi'
                  ? 'Wi-Fi connected'
                  : conditions.connectionType === 'cellular'
                  ? 'Mobile data'
                  : 'Online'
                : 'Offline'}
              {settings.wifiOnly ? ' (Wi-Fi only)' : ''}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BatteryCharging
                className={`h-3.5 w-3.5 ${
                  conditions.isCharging ? 'text-emerald-600' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              {conditions.batterySupported && conditions.batteryLevel !== null
                ? `${conditions.batteryLevel}% ${conditions.isCharging ? 'Charging' : 'On battery'}`
                : 'Battery info unavailable'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Bell
                className={`h-3.5 w-3.5 ${
                  conditions.notificationPermission === 'granted' && settings.notificationsEnabled
                    ? 'text-blue-700'
                    : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              {conditions.notificationPermission === 'granted' && settings.notificationsEnabled
                ? 'Alerts enabled'
                : 'Alerts off'}
            </span>
            <button
              type="button"
              onClick={onToggleAutoBackup}
              className="ml-auto text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Auto-backup: {settings.autoBackup ? 'On' : 'Off'}
            </button>
          </div>

          {/* Active Upload Highlight */}
          {activeUpload && (
            <div className="mt-4 pb-4 border-b border-slate-100">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate font-medium text-slate-900">{activeUpload.name}</span>
                <span className="font-mono text-xs text-blue-700 tabular-nums shrink-0">
                  {activeUpload.progress.toFixed(0)}% · {formatSpeed(activeUpload.speedBps)}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-blue-600 transition-all duration-150"
                  style={{ width: `${activeUpload.progress}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                {formatBytes(activeUpload.bytesUploaded, 1)} of {formatBytes(activeUpload.size, 1)} ·
                Uploading to {activeUpload.targetAccountEmail || 'Google Drive'}
                {activeUpload.switchedReason ? ` · ${activeUpload.switchedReason}` : ''}
              </p>
            </div>
          )}

          {/* Queue list preview */}
          <div className="mt-2 flex-1">
            {previewQueue.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                  <Upload className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-900">
                  No photos or videos queued yet
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                  Select photos or videos from your phone or computer. VaultPool uploads them in
                  original quality and automatically switches accounts when storage gets low.
                </p>
                <div className="mt-4 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onPickPhotos}
                    className="h-10 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Select Photos
                  </button>
                  <button
                    type="button"
                    onClick={onPickVideos}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    Select Videos
                  </button>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {previewQueue.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {item.kind === 'video' ? 'Video' : 'Photo'} ·{' '}
                        <span className="font-mono tabular-nums">{formatBytes(item.size, 1)}</span>
                        {item.targetAccountEmail
                          ? ` · ${getShortEmail(item.targetAccountEmail)}`
                          : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-medium ${
                        item.status === 'completed'
                          ? 'text-emerald-700'
                          : item.status === 'failed'
                          ? 'text-rose-600'
                          : item.status === 'uploading'
                          ? 'text-blue-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {item.status === 'uploading'
                        ? `${item.progress.toFixed(0)}%`
                        : item.status === 'completed'
                        ? 'Backed up'
                        : item.status === 'failed'
                        ? 'Failed'
                        : item.status === 'waiting_rule'
                        ? 'Waiting'
                        : item.status === 'paused'
                        ? 'Paused'
                        : 'Queued'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('backup')}
              className="mt-3 self-start text-xs font-semibold text-blue-700 hover:underline"
            >
              Manage full backup queue ({queue.length})
            </button>
          )}
        </section>

        {/* Right: 5-Account Priority Capacity */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">5-Account Slots</h2>
              <p className="mt-0.5 text-xs text-slate-500">Failover order from top to bottom</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
            >
              Manage all
            </button>
          </div>

          <ul className="mt-4 divide-y divide-slate-100">
            {Array.from({ length: MAX_ACCOUNTS }).map((_, idx) => {
              const acc = ordered[idx];
              if (!acc) {
                return (
                  <li key={`empty-${idx}`} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                        <HardDrive className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-500">Slot {idx + 1} available</p>
                        <p className="text-xs text-slate-400">Add another Google account</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onAddAccount}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Connect</span>
                    </button>
                  </li>
                );
              }

              const pct =
                acc.quota && !acc.quota.isUnlimited
                  ? formatPercent(acc.quota.usage, acc.quota.limit)
                  : 0;
              const isTarget = activeTargetAccount?.email === acc.email;

              return (
                <li key={acc.email} className="py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-white"
                        style={{ backgroundColor: acc.colorHex }}
                      >
                        {idx + 1}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {acc.displayName}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {getShortEmail(acc.email)}
                          {isTarget ? ' · Active target' : ''}
                          {acc.status === 'needs_reconnect' ? ' · Reconnect needed' : ''}
                        </p>
                      </div>
                    </div>

                    {acc.status === 'needs_reconnect' ? (
                      <button
                        type="button"
                        onClick={() => onReconnectAccount(acc.email)}
                        className="h-9 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-medium text-amber-800 hover:bg-amber-100 whitespace-nowrap shrink-0"
                      >
                        Reconnect
                      </button>
                    ) : (
                      <span className="font-mono text-xs font-medium text-slate-700 tabular-nums shrink-0">
                        {acc.quota
                          ? acc.quota.isUnlimited
                            ? '∞'
                            : `${formatBytes(acc.quota.remaining, 1)} left`
                          : '—'}
                      </span>
                    )}
                  </div>

                  {acc.quota && !acc.quota.isUnlimited && (
                    <div className="mt-2.5 flex items-center gap-2.5 pl-12">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pct >= 95 ? '#DC2626' : pct >= 85 ? '#D97706' : acc.colorHex,
                          }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums w-10 text-right">
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
