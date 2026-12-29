import { ArrowLeft } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms';

interface LegalPageProps {
  type: LegalDocType;
  onNavigate: (path: string) => void;
}

const CONTACT_EMAIL = 'mishra939rishu@gmail.com';
const EFFECTIVE_DATE = 'December 29, 2026';

export function LegalPage({ type, onNavigate }: LegalPageProps) {
  const isPrivacy = type === 'privacy';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <img src="/icon.svg" alt="VaultPool logo" className="h-8 w-8 rounded-lg" />
            <span className="text-lg font-bold tracking-tight text-slate-900">VaultPool</span>
          </a>

          <nav className="flex items-center gap-4 text-sm font-medium">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                isPrivacy ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/terms');
              }}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                !isPrivacy ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Terms
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to App</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 sm:hidden"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to VaultPool</span>
        </button>

        <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10">
          <p className="text-xs font-medium text-blue-700">
            VaultPool Legal · Effective {EFFECTIVE_DATE}
          </p>
          <h1 className="mt-2 text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {isPrivacy ? 'Privacy Policy' : 'Terms and Conditions'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {isPrivacy
              ? 'This Privacy Policy explains how VaultPool collects, accesses, uses, and protects your information when you connect your Google Drive accounts and use our photo and video backup dashboard.'
              : 'These Terms and Conditions govern your access to and use of VaultPool, a multi-account Google Drive photo and video backup web application. By using VaultPool, you agree to these terms.'}
          </p>

          <div className="mt-8 divide-y divide-slate-100 text-sm leading-relaxed text-slate-700">
            {isPrivacy ? (
              <>
                <section className="py-5 first:pt-0">
                  <h2 className="text-base font-semibold text-slate-900">
                    1. Information We Access
                  </h2>
                  <p className="mt-2">
                    When you sign in with Google, VaultPool requests permission to access only the
                    following Google account information and Google Drive capabilities:
                  </p>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-slate-600">
                    <li>
                      <strong>Basic profile info:</strong> Your name, email address, and profile
                      photo link so you can identify each connected account slot (up to 5 accounts).
                    </li>
                    <li>
                      <strong>Google Drive file scope (</strong>
                      <span className="font-mono text-xs text-slate-800">
                        https://www.googleapis.com/auth/drive.file
                      </span>
                      <strong>):</strong> Permission to create dedicated{' '}
                      <span className="font-mono text-xs text-slate-800">VaultPool/Photos</span> and{' '}
                      <span className="font-mono text-xs text-slate-800">VaultPool/Videos</span>{' '}
                      folders, upload files you select in original quality, view or delete only
                      files created by VaultPool, and read live Google Drive storage quota.
                    </li>
                  </ul>
                  <p className="mt-2.5 text-slate-600">
                    VaultPool does <strong>not</strong> request broad read access to your unrelated
                    existing Google Drive files, Gmail, Contacts, or Calendar.
                  </p>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    2. How We Use Your Data
                  </h2>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-slate-600">
                    <li>
                      Upload selected photos and videos directly from your browser to your own
                      connected Google Drive accounts in original quality.
                    </li>
                    <li>
                      Display your live storage quota across connected accounts and automatically
                      route uploads to the next available account when storage drops below your
                      chosen reserve threshold.
                    </li>
                    <li>
                      Display a live gallery of photos and videos backed up through VaultPool and
                      let you open or delete them at your explicit request.
                    </li>
                  </ul>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    3. Data Storage &amp; Token Security
                  </h2>
                  <p className="mt-2 text-slate-600">
                    VaultPool uploads your files directly from your device browser to Google Drive
                    using Google’s official HTTPS APIs. We do not store copies of your photos or
                    videos on any VaultPool server.
                  </p>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-slate-600">
                    <li>
                      <strong>Access tokens:</strong> Google OAuth access tokens are stored strictly
                      in temporary browser memory during your active session and are{' '}
                      <strong>never</strong> saved to localStorage, sessionStorage, or cookies.
                    </li>
                    <li>
                      <strong>Local preferences:</strong> Non-secret preferences (such as Wi-Fi-only
                      toggle, charging-only toggle, reserve threshold, priority order, and display
                      metadata like account email and last-synced quota) are stored locally in your
                      browser.
                    </li>
                  </ul>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    4. Google API Services User Data Policy (Limited Use)
                  </h2>
                  <p className="mt-2 text-slate-600">
                    VaultPool’s use and transfer to any other app of information received from
                    Google APIs will adhere to the{' '}
                    <a
                      href="https://developers.google.com/terms/api-services-user-data-policy"
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800"
                    >
                      Google API Services User Data Policy
                    </a>
                    , including the Limited Use requirements. We do not sell your personal data,
                    share it with third-party advertisers or data brokers, or use it to train
                    machine-learning models.
                  </p>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    5. Your Controls &amp; Data Deletion
                  </h2>
                  <p className="mt-2 text-slate-600">
                    You can disconnect any Google account inside VaultPool at any time, sign out to
                    immediately clear in-memory access tokens, or permanently delete backed-up files
                    directly from VaultPool or Google Drive. You can also revoke VaultPool’s access
                    at any time from your{' '}
                    <a
                      href="https://myaccount.google.com/permissions"
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800"
                    >
                      Google Account Permissions
                    </a>{' '}
                    page.
                  </p>
                </section>

                <section className="py-5 last:pb-0">
                  <h2 className="text-base font-semibold text-slate-900">6. Contact Us</h2>
                  <p className="mt-2 text-slate-600">
                    If you have questions about this Privacy Policy or how VaultPool handles your
                    data, please contact us at{' '}
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800"
                    >
                      {CONTACT_EMAIL}
                    </a>
                    .
                  </p>
                </section>
              </>
            ) : (
              <>
                <section className="py-5 first:pt-0">
                  <h2 className="text-base font-semibold text-slate-900">
                    1. Acceptance of Terms
                  </h2>
                  <p className="mt-2 text-slate-600">
                    By accessing, installing, or using VaultPool, you agree to be bound by these
                    Terms and Conditions and our{' '}
                    <a
                      href="/privacy"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('/privacy');
                      }}
                      className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800"
                    >
                      Privacy Policy
                    </a>
                    . If you do not agree, please discontinue use of the app.
                  </p>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    2. Service Description
                  </h2>
                  <p className="mt-2 text-slate-600">
                    VaultPool provides a browser-based and installable web dashboard that helps you
                    connect up to 5 Google Drive accounts you own or are authorized to use, monitor
                    combined storage usage, and upload original-quality photos and videos with
                    automatic failover when an account reaches your configured reserve threshold.
                  </p>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    3. Account Responsibility &amp; Acceptable Use
                  </h2>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-slate-600">
                    <li>
                      You may only connect Google accounts that you own or have explicit permission
                      to manage.
                    </li>
                    <li>
                      You agree to comply with Google’s Terms of Service and Google Drive usage
                      policies when storing files.
                    </li>
                    <li>
                      You must not use VaultPool to upload unlawful, harmful, or copyright-infringing
                      content, or attempt to disrupt or abuse the application or Google APIs.
                    </li>
                  </ul>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    4. Browser &amp; Backup Limitations
                  </h2>
                  <p className="mt-2 text-slate-600">
                    Because VaultPool runs as a web application (PWA), automatic queue uploads
                    operate while the app is open, and session access tokens expire periodically per
                    Google security rules. Reconnecting accounts and keeping the app open during
                    large transfers may be required. Features such as Wi-Fi-only detection and
                    charging-only pauses depend on browser API support on your device.
                  </p>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    5. Your Content &amp; Backups
                  </h2>
                  <p className="mt-2 text-slate-600">
                    You retain full ownership and responsibility for all photos, videos, and files
                    you upload through VaultPool. Please verify critical files inside Google Drive
                    before deleting originals from your device.
                  </p>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    6. Disclaimer &amp; Limitation of Liability
                  </h2>
                  <p className="mt-2 text-slate-600">
                    VaultPool is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo;
                    basis without warranties of any kind. We are not responsible for data loss,
                    interrupted transfers, Google account suspension, quota enforcement, or service
                    changes made by Google or your device/browser vendor.
                  </p>
                </section>

                <section className="py-5">
                  <h2 className="text-base font-semibold text-slate-900">
                    7. Changes &amp; Termination
                  </h2>
                  <p className="mt-2 text-slate-600">
                    We may update these Terms from time to time or modify VaultPool features without
                    prior notice. Continued use of the app after updates constitutes acceptance of
                    the revised terms. You may stop using VaultPool at any time by signing out and
                    revoking Drive access in your Google account settings.
                  </p>
                </section>

                <section className="py-5 last:pb-0">
                  <h2 className="text-base font-semibold text-slate-900">8. Contact</h2>
                  <p className="mt-2 text-slate-600">
                    For questions about these Terms and Conditions, email{' '}
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800"
                    >
                      {CONTACT_EMAIL}
                    </a>
                    .
                  </p>
                </section>
              </>
            )}
          </div>
        </article>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 px-1 text-xs text-slate-500">
          <span>© 2026 VaultPool</span>
          <div className="flex items-center gap-4">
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
        </footer>
      </main>
    </div>
  );
}
