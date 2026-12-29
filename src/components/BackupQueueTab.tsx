import { useState } from 'react';
import {
  BatteryCharging,
  Bell,
  CheckCircle2,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import type { BackupHistoryEntry, BackupQueueItem, BackupSettings } from '../types';
import { formatBytes, formatRelativeTime, formatSpeed, getShortEmail } from '../lib/format';
import type { DeviceConditions } from '../hooks/useDeviceConditions';

interface BackupQueueTabProps {
  queue: BackupQueueItem[];
  history: BackupHistoryEntry[];
  settings: BackupSettings;
  isPaused: boolean;
  conditions: DeviceConditions;
  ruleBlockReason: string | null;
  onUpdateSettings: (patch: Partial<BackupSettings>) => void;
  onPickPhotos: () => void;
  onPickVideos: () => void;
  onPickMixed: () => void;
  onTogglePause: () => void;
  onRetryItem: (id: string) => void;
  onRetryAllFailed: () => void;
  onRemoveItem: (id: string) => void;
  onClearCompleted: () => void;
  onClearHistory: () => void;
  onEnableNotifications: () => void;
  onTestNotification: () => void;
}

interface ToggleRowProps {
  icon: typeof Wifi;
  title: string;
  description: string;
  checked: boolean;
  locked?: boolean;
  meta?: string;
  onChange: (next: boolean) => void;
}

function ToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  locked = false,
  meta,
  onChange,
}: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-medium text-slate-900">{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{description}</p>
          {meta && <p className="mt-1 text-xs font-medium text-slate-600">{meta}</p>}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={locked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
          checked ? 'bg-blue-700' : 'bg-slate-200'
        } ${locked ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'}`}
        aria-label={title}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

type QueueFilter = 'all' | 'active' | 'photos' | 'videos' | 'failed' | 'completed';

export function BackupQueueTab({
  queue,
  history,
  settings,
  isPaused,
  conditions,
  ruleBlockReason,
  onUpdateSettings,
  onPickPhotos,
  onPickVideos,
  onPickMixed,
  onTogglePause,
  onRetryItem,
  onRetryAllFailed,
  onRemoveItem,
  onClearCompleted,
  onClearHistory,
  onEnableNotifications,
  onTestNotification,
}: BackupQueueTabProps) {
  const [filter, setFilter] = useState<QueueFilter>('all');

  const failedCount = queue.filter((q) => q.status === 'failed').length;
  const completedCount = queue.filter((q) => q.status === 'completed').length;

  const filtered = queue.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'active') {
      return (
        item.status === 'uploading' ||
        item.status === 'queued' ||
        item.status === 'waiting_rule' ||
        item.status === 'paused'
      );
    }
    if (filter === 'photos') return item.kind === 'photo';
    if (filter === 'videos') return item.kind === 'video';
    if (filter === 'failed') return item.status === 'failed';
    if (filter === 'completed') return item.status === 'completed';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Backup Rules &amp; Queue
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure separate Photos and Videos backups, Wi-Fi/charging rules, and retry failed
            transfers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onPickPhotos}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            <span>Backup Photos</span>
          </button>
          <button
            type="button"
            onClick={onPickVideos}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Film className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Backup Videos</span>
          </button>
          <button
            type="button"
            onClick={onPickMixed}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Mixed</span>
          </button>
        </div>
      </div>

      {/* Rules + Queue grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Backup Settings */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 pb-2">
            <h2 className="text-base font-semibold text-slate-900">Backup Preferences</h2>
            <span className="text-xs font-medium text-emerald-700">Original Quality</span>
          </div>

          <div className="divide-y divide-slate-100">
            <ToggleRow
              icon={Upload}
              title="Automatic background backup"
              description="Processes newly queued files automatically while VaultPool stays open. Web browsers pause background tabs when closed."
              checked={settings.autoBackup}
              onChange={(v) => onUpdateSettings({ autoBackup: v })}
            />

            <ToggleRow
              icon={Wifi}
              title="Wi-Fi only upload"
              description="Pauses uploads when the device reports a cellular mobile data connection."
              checked={settings.wifiOnly}
              meta={
                conditions.connectionType === 'wifi'
                  ? 'Currently on Wi-Fi'
                  : conditions.connectionType === 'cellular'
                  ? 'Currently on mobile data'
                  : 'Browser does not expose network type — uploading allowed while online'
              }
              onChange={(v) => onUpdateSettings({ wifiOnly: v })}
            />

            <ToggleRow
              icon={BatteryCharging}
              title="Backup while charging only"
              description="Starts and resumes the upload queue only when your phone or laptop is plugged in."
              checked={settings.chargingOnly}
              meta={
                conditions.batterySupported && conditions.batteryLevel !== null
                  ? `Battery ${conditions.batteryLevel}% · ${
                      conditions.isCharging ? 'Charging now' : 'Not charging'
                    }`
                  : 'Battery API unavailable in this browser — ignored until supported'
              }
              onChange={(v) => onUpdateSettings({ chargingOnly: v })}
            />

            <ToggleRow
              icon={ImageIcon}
              title="Backup photos separately"
              description="Uploads images into dedicated VaultPool/Photos folders across your connected accounts."
              checked={settings.backupPhotos}
              onChange={(v) => onUpdateSettings({ backupPhotos: v })}
            />

            <ToggleRow
              icon={Film}
              title="Backup videos separately"
              description="Uploads videos into dedicated VaultPool/Videos folders so you can pause large videos independently."
              checked={settings.backupVideos}
              onChange={(v) => onUpdateSettings({ backupVideos: v })}
            />

            <ToggleRow
              icon={Shield}
              title="Original quality backup"
              description="Locked on — uploads exact raw bytes, resolution, and filename with zero compression."
              checked={true}
              locked={true}
              onChange={() => {}}
            />

            <ToggleRow
              icon={Bell}
              title="Backup complete notification"
              description="Shows an in-app alert and browser notification once your upload batch finishes."
              checked={settings.notificationsEnabled}
              meta={
                conditions.notificationPermission === 'granted'
                  ? 'Browser notifications allowed'
                  : conditions.notificationPermission === 'denied'
                  ? 'Browser notifications blocked — enable in browser settings'
                  : conditions.notificationPermission === 'unsupported'
                  ? 'Browser notifications unavailable — in-app alerts still work'
                  : 'Permission not requested yet'
              }
              onChange={(v) => {
                onUpdateSettings({ notificationsEnabled: v });
                if (v && conditions.notificationPermission === 'default') {
                  onEnableNotifications();
                }
              }}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            {conditions.notificationPermission === 'default' && (
              <button
                type="button"
                onClick={onEnableNotifications}
                className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                Allow Notifications
              </button>
            )}
            <button
              type="button"
              onClick={onTestNotification}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Test Alert
            </button>
          </div>
        </section>

        {/* Queue Manager */}
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Upload Queue</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isPaused
                  ? 'Queue paused — resume anytime.'
                  : ruleBlockReason
                  ? ruleBlockReason
                  : `${queue.length} item(s) tracked in this session`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onTogglePause}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium whitespace-nowrap ${
                  isPaused
                    ? 'bg-blue-700 text-white hover:bg-blue-800'
                    : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                {isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Resume All</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause All</span>
                  </>
                )}
              </button>

              {failedCount > 0 && (
                <button
                  type="button"
                  onClick={onRetryAllFailed}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-medium text-rose-700 hover:bg-rose-100 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry Failed ({failedCount})</span>
                </button>
              )}

              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={onClearCompleted}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear Done</span>
                </button>
              )}
            </div>
          </div>

          {/* Segmented filter tabs */}
          <div className="mt-4 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['all', 'All'],
                ['active', 'Active'],
                ['photos', 'Photos'],
                ['videos', 'Videos'],
                ['failed', `Failed (${failedCount})`],
                ['completed', `Done (${completedCount})`],
              ] as [QueueFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Queue Rows */}
          {filtered.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-900">
                {queue.length === 0 ? 'Queue is empty' : 'No items match this filter'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Add photos or videos above to upload them directly to Google Drive in original
                quality.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {filtered.map((item) => (
                <li key={item.id} className="py-4">
                  <div className="flex items-start gap-3">
                    {/* Thumbnail or clean type tile */}
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-500">
                      {item.previewUrl && item.kind === 'photo' ? (
                        <img
                          src={item.previewUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : item.kind === 'video' ? (
                        <Film className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <ImageIcon className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.status === 'failed' && (
                            <button
                              type="button"
                              onClick={() => onRetryItem(item.id)}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>Retry</span>
                            </button>
                          )}
                          {item.driveWebViewLink && item.status === 'completed' && (
                            <a
                              href={item.driveWebViewLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                              title="Open in Google Drive"
                              aria-label={`Open ${item.name} in Google Drive`}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          {item.status !== 'uploading' && (
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="Remove from queue"
                              aria-label={`Remove ${item.name}`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.kind === 'video' ? 'Video' : 'Photo'} ·{' '}
                        <span className="font-mono tabular-nums">{formatBytes(item.size, 1)}</span>
                        {item.targetAccountEmail
                          ? ` · ${getShortEmail(item.targetAccountEmail)}`
                          : ''}
                        {item.status === 'uploading' && item.speedBps > 0
                          ? ` · ${formatSpeed(item.speedBps)}`
                          : ''}
                      </p>

                      {item.switchedReason && (
                        <p className="mt-1 text-xs font-medium text-blue-700">
                          {item.switchedReason}
                        </p>
                      )}

                      {item.errorMessage && item.status === 'failed' && (
                        <p className="mt-1 text-xs text-rose-600">{item.errorMessage}</p>
                      )}

                      {/* Progress bar */}
                      {(item.status === 'uploading' || item.status === 'paused') && (
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full transition-all duration-150 ${
                              item.status === 'paused' ? 'bg-amber-500' : 'bg-blue-600'
                            }`}
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      )}

                      <p
                        className={`mt-1 text-xs font-medium ${
                          item.status === 'completed'
                            ? 'text-emerald-700'
                            : item.status === 'failed'
                            ? 'text-rose-600'
                            : item.status === 'uploading'
                            ? 'text-blue-700'
                            : item.status === 'waiting_rule'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {item.status === 'completed'
                          ? 'Uploaded in original quality'
                          : item.status === 'uploading'
                          ? `Uploading ${item.progress.toFixed(0)}%`
                          : item.status === 'failed'
                          ? `Failed (attempt ${item.attempts})`
                          : item.status === 'paused'
                          ? 'Paused'
                          : item.status === 'waiting_rule'
                          ? ruleBlockReason || 'Waiting for backup rules'
                          : 'Waiting in queue'}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Saved Backup History — persists across app restarts */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Saved Backup History</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Kept saved on this device so you see past uploads right when you reopen VaultPool.
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="mt-4 py-6 text-center text-xs text-slate-500">
            Completed and failed backups will automatically be logged here across sessions.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {history.slice(0, 25).map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{entry.name}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {entry.kind === 'video' ? 'Video' : 'Photo'} ·{' '}
                    <span className="font-mono tabular-nums">{formatBytes(entry.size, 1)}</span> ·{' '}
                    {getShortEmail(entry.accountEmail)} · {formatRelativeTime(entry.timestamp)}
                  </p>
                  {entry.errorMessage && entry.status === 'failed' && (
                    <p className="mt-0.5 truncate text-xs text-rose-600">{entry.errorMessage}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-medium ${
                      entry.status === 'completed' ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {entry.status === 'completed' ? 'Saved' : 'Failed'}
                  </span>
                  {entry.driveWebViewLink && entry.status === 'completed' && (
                    <a
                      href={entry.driveWebViewLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                      title="Open in Google Drive"
                      aria-label={`Open ${entry.name} in Google Drive`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
