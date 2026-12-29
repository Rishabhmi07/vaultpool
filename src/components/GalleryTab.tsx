import { useState } from 'react';
import {
  ExternalLink,
  Film,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ConnectedAccount, DriveMediaItem } from '../types';
import { formatBytes, formatRelativeTime, getShortEmail } from '../lib/format';

interface GalleryTabProps {
  accounts: ConnectedAccount[];
  items: DriveMediaItem[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onDeleteItem: (item: DriveMediaItem) => void;
  onPickMedia: () => void;
}

export function GalleryTab({
  accounts,
  items,
  isLoading,
  error,
  onRefresh,
  onDeleteItem,
  onPickMedia,
}: GalleryTabProps) {
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'photo' | 'video'>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<DriveMediaItem | null>(null);
  const [brokenThumbs, setBrokenThumbs] = useState<Set<string>>(new Set());

  const filtered = items.filter((item) => {
    if (accountFilter !== 'all' && item.accountEmail !== accountFilter) return false;
    if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
    if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const markBroken = (key: string) => {
    setBrokenThumbs((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Backed Up Gallery</h1>
          <p className="mt-1 text-sm text-slate-600">
            Photos and videos backed up with VaultPool, fetched live across your connected Google
            Drive accounts. Your other Drive files stay private.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh Live</span>
        </button>
      </div>

      {/* Filters toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'photo', 'video'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  kindFilter === k
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {k === 'all' ? 'All Media' : k === 'photo' ? 'Photos' : 'Videos'}
              </button>
            ))}
          </div>

          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            aria-label="Filter by Google account"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All accounts ({accounts.length})</option>
            {accounts.map((acc) => (
              <option key={acc.email} value={acc.email}>
                {getShortEmail(acc.email)}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search filename..."
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="aspect-square animate-pulse rounded-xl border border-slate-200 bg-slate-200/70"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <ImageIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            {items.length === 0
              ? 'No VaultPool backups found yet'
              : 'No files match your filters'}
          </h3>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            {items.length === 0
              ? 'For privacy, VaultPool only views media uploaded through this app. Upload photos or videos to see them live across your connected accounts.'
              : 'Try changing the account selector, media type filter, or search text.'}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={onPickMedia}
              className="mt-5 h-11 rounded-lg bg-blue-700 px-5 text-sm font-medium text-white hover:bg-blue-800"
            >
              Upload Photos or Videos
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((item) => {
            const key = `${item.accountEmail}:${item.id}`;
            const showThumb = item.thumbnailLink && !brokenThumbs.has(key);

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelected(item)}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  {showThumb ? (
                    <img
                      src={item.thumbnailLink}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      onError={() => markBroken(key)}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 text-slate-400">
                      {item.kind === 'video' ? (
                        <Film className="h-8 w-8" aria-hidden="true" />
                      ) : (
                        <ImageIcon className="h-8 w-8" aria-hidden="true" />
                      )}
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/60 to-transparent" />
                  <span className="absolute bottom-2 left-2 text-[11px] font-medium text-white">
                    {item.kind === 'video' ? 'Video' : 'Photo'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <p className="truncate text-xs font-semibold text-slate-900">{item.name}</p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.accountColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{getShortEmail(item.accountEmail)}</span>
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatBytes(item.size, 1)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* File Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="relative aspect-video w-full bg-slate-900">
              {selected.thumbnailLink && !brokenThumbs.has(`${selected.accountEmail}:${selected.id}`) ? (
                <img
                  src={selected.thumbnailLink}
                  alt={selected.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
                  {selected.kind === 'video' ? (
                    <Film className="h-12 w-12" />
                  ) : (
                    <ImageIcon className="h-12 w-12" />
                  )}
                  <span className="mt-2 text-xs">Preview available in Google Drive</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/60 text-white hover:bg-slate-950/80"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              <h3 className="break-all text-base font-semibold text-slate-900">{selected.name}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {selected.accountEmail} ·{' '}
                <span className="font-mono tabular-nums">{formatBytes(selected.size)}</span> ·{' '}
                {formatRelativeTime(selected.createdTime)} · {selected.mimeType}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const target = selected;
                    setSelected(null);
                    onDeleteItem(target);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete from Drive</span>
                </button>

                {selected.webViewLink && (
                  <a
                    href={selected.webViewLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-medium text-white hover:bg-blue-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open Original in Drive</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
