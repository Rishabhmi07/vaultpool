import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Info,
  ShieldCheck,
  X,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface SetupGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'self' | 'owner';
}

const CHECKLIST_STORAGE_KEY = 'vaultpool_console_checklist_v1';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const PROJECT_ID = firebaseConfig.projectId || '';

function loadChecked(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

interface GuideStep {
  id: string;
  title: string;
  detail: string;
  linkLabel?: string;
  linkUrl?: string;
  copyLabel?: string;
  copyValue?: string;
}

export function SetupGuideModal({
  isOpen,
  onClose,
  defaultTab = 'owner',
}: SetupGuideModalProps) {
  const [activeTab, setActiveTab] = useState<'owner' | 'self'>(defaultTab);
  const [checked, setChecked] = useState<Record<string, boolean>>(loadChecked);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const authDomain = firebaseConfig.authDomain
    ? `https://${firebaseConfig.authDomain}`
    : '';

  const toggleStep = (id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Fallback ignored in restricted frames
    }
  };

  const ownerSteps: GuideStep[] = [
    {
      id: 'owner-1',
      title: '1. Open OAuth Audience in Google Cloud Console',
      detail: `Open your app's Google Cloud project (${PROJECT_ID || 'your project'}) to manage who is allowed to sign in without seeing an "Access blocked" error.`,
      linkLabel: 'Open Audience Page',
      linkUrl: PROJECT_ID
        ? `https://console.cloud.google.com/auth/audience?project=${PROJECT_ID}`
        : 'https://console.cloud.google.com/auth/audience',
    },
    {
      id: 'owner-2',
      title: '2. Add all 5 Google accounts (or friends) under Test users',
      detail:
        'Scroll to "Test users", click "+ Add users", add up to 100 Gmail addresses (for example your 5 backup accounts and any other user), and click Save. Approved testers sign in cleanly without Error 403.',
      linkLabel: 'Open Test Users',
      linkUrl: PROJECT_ID
        ? `https://console.cloud.google.com/auth/audience?project=${PROJECT_ID}`
        : 'https://console.cloud.google.com/auth/audience',
    },
    {
      id: 'owner-3',
      title: '3. Verify Branding details & add Privacy Policy URL',
      detail: `Under Google Auth Platform → Branding, set App name to "VaultPool", add support email, set Application home page to ${currentOrigin || 'your app URL'}, Privacy Policy to /privacy, and Terms to /terms.`,
      copyLabel: 'Copy Privacy URL',
      copyValue: `${currentOrigin}/privacy`,
      linkLabel: 'Open Branding',
      linkUrl: PROJECT_ID
        ? `https://console.cloud.google.com/auth/branding?project=${PROJECT_ID}`
        : 'https://console.cloud.google.com/auth/branding',
    },
    {
      id: 'owner-4',
      title: '4. Confirm only non-sensitive drive.file scope is listed',
      detail:
        'Under Data Access, ensure only drive.file is requested. Because VaultPool no longer asks for drive.readonly, it does not need a paid CASA security audit to publish publicly.',
      copyLabel: 'Copy Scope',
      copyValue: DRIVE_SCOPE,
      linkLabel: 'Open Data Access',
      linkUrl: PROJECT_ID
        ? `https://console.cloud.google.com/auth/scopes?project=${PROJECT_ID}`
        : 'https://console.cloud.google.com/auth/scopes',
    },
    {
      id: 'owner-5',
      title: '5. Publish App when sharing beyond Test users',
      detail:
        'When you want anyone to sign in without adding their email manually, click "Publish app" on the Audience page. Complete Google’s basic brand verification (free for drive.file) to remove the unverified warning screen completely.',
    },
  ];

  const selfSteps: GuideStep[] = [
    {
      id: 'self-1',
      title: '1. Create a free Google Cloud project',
      detail:
        'Open Google Cloud Console with your main Gmail account and create a new project (for example "My-VaultPool"). No billing card is needed for Google Drive API.',
      linkLabel: 'Open Cloud Console',
      linkUrl: 'https://console.cloud.google.com/projectcreate',
    },
    {
      id: 'self-2',
      title: '2. Enable the Google Drive API',
      detail:
        'Go to APIs & Services → Library, search for "Google Drive API", and click Enable.',
      linkLabel: 'Open API Library',
      linkUrl: 'https://console.cloud.google.com/apis/library/drive.googleapis.com',
    },
    {
      id: 'self-3',
      title: '3. Configure Google Auth Platform → Branding',
      detail:
        'Choose External audience, fill App Name ("VaultPool"), User Support Email, and Developer Contact Email, then Save.',
      linkLabel: 'Open Auth Overview',
      linkUrl: 'https://console.cloud.google.com/auth/overview',
    },
    {
      id: 'self-4',
      title: '4. Add only the drive.file permission',
      detail:
        'In Data Access → Add or Remove Scopes, paste the scope below. This keeps your existing Drive files completely private and avoids restricted-scope audits.',
      copyLabel: 'Copy Scope',
      copyValue: DRIVE_SCOPE,
    },
    {
      id: 'self-5',
      title: '5. Add your 5 Gmail IDs as Test users',
      detail:
        'Open Audience → Test users → "+ Add users" and add all 5 Google accounts you want to combine (up to 75 GB free total). You do not need to submit the app to Play Store.',
      linkLabel: 'Open Audience Page',
      linkUrl: 'https://console.cloud.google.com/auth/audience',
    },
    {
      id: 'self-6',
      title: '6. Allow your app URL in Authorized JavaScript origins',
      detail:
        'In Clients → Web Client (or Firebase Authorized domains), make sure your app domain is listed so Google Sign-In popups succeed without unauthorized-domain errors.',
      copyLabel: 'Copy App URL',
      copyValue: currentOrigin || authDomain,
    },
  ];

  const steps = activeTab === 'owner' ? ownerSteps : selfSteps;
  const completedCount = steps.filter((s) => checked[s.id]).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-guide-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <h2 id="setup-guide-title" className="text-lg font-bold tracking-tight text-slate-900">
              Google Console Setup &amp; Zero-Warning Guide
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Fix <span className="font-mono text-slate-700">Error 403: access_denied</span> and let
              users connect up to 5 Google Drive accounts cleanly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close setup guide"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode switch */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-6 py-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('owner')}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'owner'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fix This App ({PROJECT_ID ? 'Owner' : 'Shared'})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('self')}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'self'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Another User&apos;s Own Console
            </button>
          </div>

          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {completedCount}/{steps.length} done
          </span>
        </div>

        {/* Scrollable Steps */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs leading-relaxed text-blue-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
            <div>
              <strong>Why warnings happen:</strong> A brand-new Google Cloud project starts in{' '}
              <em>Testing mode</em>. Only emails added to <strong>Test users</strong> can log in
              until you click <strong>Publish app</strong> (and finish free basic brand verification
              for the <span className="font-mono">drive.file</span> scope).
            </div>
          </div>

          <ul className="divide-y divide-slate-100">
            {steps.map((step) => {
              const isDone = Boolean(checked[step.id]);
              return (
                <li key={step.id} className="py-4">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleStep(step.id)}
                      className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                        isDone
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white text-transparent hover:border-slate-400'
                      }`}
                      aria-label={`Mark step as ${isDone ? 'incomplete' : 'complete'}`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <h3
                        className={`text-sm font-semibold ${
                          isDone ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}
                      >
                        {step.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{step.detail}</p>

                      {(step.copyValue || step.linkUrl) && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          {step.copyValue && (
                            <button
                              type="button"
                              onClick={() => handleCopy(step.id, step.copyValue!)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              {copiedId === step.id ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5 text-slate-500" />
                                  <span>{step.copyLabel || 'Copy'}</span>
                                </>
                              )}
                            </button>
                          )}

                          {step.linkUrl && (
                            <a
                              href={step.linkUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 text-xs font-medium text-blue-800 hover:bg-blue-100"
                            >
                              <span>{step.linkLabel || 'Open Console'}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Important note for college/work accounts */}
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p>
              <strong>College / work accounts (e.g. @college.ac.in):</strong> Even after publishing
              the app, some university or company admins block third-party Google Drive access. For
              smooth 5-account backups, use personal <strong>@gmail.com</strong> accounts (or ask
              your IT admin to allow VaultPool).
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <p className="text-xs text-slate-500 truncate">
            Scope:{' '}
            <span className="font-mono text-slate-700">drive.file</span>
            {PROJECT_ID ? ` · Project: ${PROJECT_ID}` : ''}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
