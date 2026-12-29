import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  HardDrive,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { BackupSettings, ConnectedAccount } from '../types';
import { MAX_ACCOUNTS } from '../types';
import { formatBytes, formatPercent, formatRelativeTime } from '../lib/format';

interface AccountsTabProps {
  accounts: ConnectedAccount[];
  activeTargetEmail: string | null;
  settings: BackupSettings;
  isConnecting: boolean;
  isRefreshing: boolean;
  onAddAccount: () => void;
  onReconnectAccount: (email: string) => void;
  onRefreshAccount: (email: string) => void;
  onRefreshAll: () => void;
  onMovePriority: (email: string, direction: 'up' | 'down') => void;
  onRemoveAccount: (email: string) => void;
  onUpdateReserveMB: (mb: number) => void;
  onOpenSetupGuide: () => void;
}

const RESERVE_OPTIONS = [
  { label: '250 MB', value: 250 },
  { label: '500 MB', value: 500 },
  { label: '1 GB', value: 1024 },
  { label: '2 GB', value: 2048 },
];

export function AccountsTab({
  accounts,
  activeTargetEmail,
  settings,
  isConnecting,
  isRefreshing,
  onAddAccount,
  onReconnectAccount,
  onRefreshAccount,
  onRefreshAll,
  onMovePriority,
  onRemoveAccount,
  onUpdateReserveMB,
  onOpenSetupGuide,
}: AccountsTabProps) {
  const ordered = [...accounts].sort((a, b) => a.priority - b.priority);
  const canAddMore = ordered.length < MAX_ACCOUNTS;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Connected Google Accounts
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage up to {MAX_ACCOUNTS} Google Drive accounts inside VaultPool. Uploads follow your
            priority order and switch automatically when storage drops below your reserve.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSetupGuide}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>Console Guide</span>
          </button>

          <button
            type="button"
            onClick={onRefreshAll}
            disabled={isRefreshing || ordered.every((a) => a.status !== 'connected')}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Sync Quotas</span>
          </button>

          <button
            type="button"
            onClick={onAddAccount}
            disabled={!canAddMore || isConnecting}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>
              {isConnecting
                ? 'Connecting...'
                : canAddMore
                ? `Add Account (${ordered.length}/${MAX_ACCOUNTS})`
                : '5/5 Connected'}
            </span>
          </button>
        </div>
      </div>

      {/* Failover threshold selector */}
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Auto-Switch Reserve Threshold</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Switch to the next Google account when free space falls below this buffer or cannot fit
            the next file.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
          {RESERVE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onUpdateReserveMB(opt.value)}
              className={`h-9 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                settings.reserveSpaceMB === opt.value
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Account List */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {ordered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <HardDrive className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">No Google accounts yet</h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Connect your first Google Drive account to start building a unified 5-account backup
              pool.
            </p>
            <button
              type="button"
              onClick={onAddAccount}
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-medium text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Google Account</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {ordered.map((acc, idx) => {
              const quota = acc.quota;
              const pct = quota && !quota.isUnlimited ? formatPercent(quota.usage, quota.limit) : 0;
              const isTarget = activeTargetEmail === acc.email;

              return (
                <li key={acc.email} className="p-5 sm:p-6">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 items-start gap-4">
                      {acc.photoLink ? (
                        <img
                          src={acc.photoLink}
                          alt={acc.displayName}
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
                        />
                      ) : (
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                          style={{ backgroundColor: acc.colorHex }}
                        >
                          {(acc.displayName || acc.email).slice(0, 1).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3 className="truncate text-sm font-semibold text-slate-900">
                            {acc.displayName}
                          </h3>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs font-medium text-slate-600">
                            Priority #{idx + 1}
                          </span>
                          {isTarget && (
                            <>
                              <span className="text-xs text-slate-400">·</span>
                              <span className="text-xs font-semibold text-blue-700">
                                Current upload target
                              </span>
                            </>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {acc.email} · Synced {formatRelativeTime(acc.lastSyncedAt)} ·{' '}
                          <span
                            className={
                              acc.status === 'connected'
                                ? 'font-medium text-emerald-700'
                                : acc.status === 'needs_reconnect'
                                ? 'font-medium text-amber-700'
                                : 'font-medium text-rose-600'
                            }
                          >
                            {acc.status === 'connected'
                              ? 'Session active'
                              : acc.status === 'needs_reconnect'
                              ? 'Needs reconnect'
                              : 'Error'}
                          </span>
                        </p>

                        {acc.statusMessage && acc.status !== 'connected' && (
                          <p className="mt-1.5 text-xs text-amber-800">{acc.statusMessage}</p>
                        )}
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onMovePriority(acc.email, 'up')}
                        disabled={idx === 0}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        title="Move up in failover priority"
                        aria-label={`Move ${acc.email} up`}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMovePriority(acc.email, 'down')}
                        disabled={idx === ordered.length - 1}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        title="Move down in failover priority"
                        aria-label={`Move ${acc.email} down`}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>

                      {acc.status === 'connected' ? (
                        <button
                          type="button"
                          onClick={() => onRefreshAccount(acc.email)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Refresh</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onReconnectAccount(acc.email)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-medium text-white hover:bg-amber-700 whitespace-nowrap"
                        >
                          <span>Reconnect</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onRemoveAccount(acc.email)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        title="Remove account from VaultPool"
                        aria-label={`Remove ${acc.email}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Storage Bar */}
                  <div className="mt-4 lg:pl-15">
                    {quota ? (
                      <>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                          <span className="font-mono text-slate-700 tabular-nums">
                            {quota.isUnlimited
                              ? `${formatBytes(quota.usage)} used · Unlimited`
                              : `${formatBytes(quota.usage)} used of ${formatBytes(quota.limit)}`}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {quota.isUnlimited
                              ? 'No limit'
                              : `${formatBytes(quota.remaining)} free (${pct.toFixed(1)}% full)`}
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full transition-all duration-300"
                            style={{
                              width: quota.isUnlimited ? '12%' : `${pct}%`,
                              backgroundColor:
                                !quota.isUnlimited && pct >= 95
                                  ? '#DC2626'
                                  : !quota.isUnlimited && pct >= 85
                                  ? '#D97706'
                                  : acc.colorHex,
                            }}
                          />
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span>
                            Drive files:{' '}
                            <strong className="font-mono font-medium text-slate-700 tabular-nums">
                              {formatBytes(quota.usageInDrive)}
                            </strong>
                          </span>
                          <span>
                            Trash:{' '}
                            <strong className="font-mono font-medium text-slate-700 tabular-nums">
                              {formatBytes(quota.usageInDriveTrash)}
                            </strong>
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Reconnect this account to fetch live Google Drive storage quota.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Security note */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-xs leading-relaxed text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
        <p>
          <strong>Multi-account session note:</strong> Accounts are logged in directly inside
          VaultPool using Google’s account picker — no need to add them to your phone settings.
          For security, access tokens are held only in memory and cleared when you close the app or
          sign out. Re-tap <strong>Reconnect</strong> anytime a session expires.
        </p>
      </div>
    </div>
  );
}
