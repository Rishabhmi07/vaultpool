import {
  BatteryCharging,
  Bell,
  BookOpen,
  HardDrive,
  Image as ImageIcon,
  PauseCircle,
  RefreshCw,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';

interface SignedOutLandingProps {
  onSignIn: () => void;
  onOpenSetupGuide: () => void;
  onNavigate: (path: string) => void;
  isSigningIn: boolean;
  notice: string | null;
}

const FEATURES = [
  {
    icon: HardDrive,
    title: '5-Account Storage Pool',
    detail: 'Combine up to 5 Google Drive accounts and switch automatically when storage fills up.',
  },
  {
    icon: ImageIcon,
    title: 'Separate Photos & Videos',
    detail: 'Organizes original-quality media into dedicated Photos and Videos Drive folders.',
  },
  {
    icon: Wifi,
    title: 'Wi-Fi & Charging Rules',
    detail: 'Control backups by network connection, battery charging status, and auto-queue mode.',
  },
  {
    icon: PauseCircle,
    title: 'Pause, Resume & Retry',
    detail: 'Full control over every upload with instant byte progress and one-tap failed retries.',
  },
  {
    icon: BatteryCharging,
    title: 'Original Quality Uploads',
    detail: 'Sends raw files directly to Google Drive without compression or resizing.',
  },
  {
    icon: Bell,
    title: 'Backup Notifications',
    detail: 'Receive instant completion alerts when your photo and video batch finishes uploading.',
  },
];

export function SignedOutLanding({
  onSignIn,
  onOpenSetupGuide,
  onNavigate,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img
              src="/icon.svg"
              alt="VaultPool logo"
              className="h-8 w-8 rounded-lg"
            />
            <span className="text-lg font-bold tracking-tight text-slate-900">VaultPool</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenSetupGuide}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              <span>Setup Guide</span>
            </button>
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <section className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-blue-700">
              Multi-account backup · Google Drive
            </p>
            <h1 className="mt-3 text-balance text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[2.75rem]">
              One backup dashboard for up to 5 Google accounts.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              Connect your Google Drive accounts inside VaultPool, view live storage usage in one
              unified pool, and upload original-quality photos and videos that automatically roll
              over to the next account when space runs low.
            </p>

            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <GoogleSignInButton
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  label={isSigningIn ? 'Connecting to Google...' : 'Sign in with Google'}
                />
                <PWAInstallButton />
              </div>

              {notice && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  <div className="flex items-start gap-2.5">
                    <RefreshCw className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{notice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSetupGuide}
                    className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-900 underline underline-offset-2 hover:text-rose-700"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open Google Console Setup Guide</span>
                  </button>
                </div>
              )}

              <div className="mt-5 flex items-start gap-2.5 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <p>
                    With your permission, VaultPool accesses <strong>Google Drive</strong> only for
                    files and folders created by this app, plus your live storage quota. Your other
                    existing Drive files stay private and untouched, and access tokens stay strictly
                    in memory during your session.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenSetupGuide}
                    className="mt-2 font-semibold text-blue-700 hover:underline"
                  >
                    Getting &ldquo;Access blocked&rdquo;? View Console Setup Guide
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="flex flex-col justify-center lg:col-span-6">
            <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="flex items-start gap-4 px-5 py-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-blue-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">{feature.title}</h2>
                      <p className="mt-0.5 text-sm leading-relaxed text-slate-600">
                        {feature.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>© 2026 VaultPool</span>
          <div className="flex items-center gap-5">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy');
              }}
              className="hover:text-slate-900"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/terms');
              }}
              className="hover:text-slate-900"
            >
              Terms &amp; Conditions
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
