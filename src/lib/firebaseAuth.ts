import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
] as const;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Strictly in-memory token store keyed by lowercase Google account email.
// Tokens are NEVER persisted to localStorage or sessionStorage.
const tokenCache = new Map<string, string>();
let isSigningIn = false;
let primaryUserEmail: string | null = null;

function createGoogleProvider(forceAccountPicker = true, loginHint?: string): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of DRIVE_SCOPES) {
    provider.addScope(scope);
  }
  const params: Record<string, string> = {};
  if (forceAccountPicker) {
    params.prompt = 'select_account';
  }
  if (loginHint) {
    params.login_hint = loginHint;
  }
  if (Object.keys(params).length > 0) {
    provider.setCustomParameters(params);
  }
  return provider;
}

export function initAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      const emailKey = user.email?.toLowerCase() ?? primaryUserEmail;
      const existingToken = emailKey ? tokenCache.get(emailKey) : undefined;
      if (existingToken) {
        onAuthSuccess?.(user, existingToken);
      } else if (!isSigningIn) {
        onAuthFailure?.();
      }
    } else {
      tokenCache.clear();
      primaryUserEmail = null;
      onAuthFailure?.();
    }
  });
}

export async function googleSignIn(options?: {
  forceAccountPicker?: boolean;
  loginHint?: string;
}): Promise<{ user: User; accessToken: string; email: string }> {
  isSigningIn = true;
  try {
    const provider = createGoogleProvider(
      options?.forceAccountPicker ?? true,
      options?.loginHint
    );
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google did not return an access token. Please try signing in again.');
    }
    const email = (result.user.email || '').toLowerCase();
    if (email) {
      tokenCache.set(email, credential.accessToken);
      if (!primaryUserEmail) primaryUserEmail = email;
    }
    return {
      user: result.user,
      accessToken: credential.accessToken,
      email,
    };
  } finally {
    isSigningIn = false;
  }
}

export function setAccountToken(email: string, token: string): void {
  tokenCache.set(email.toLowerCase(), token);
}

export function getAccountToken(email: string): string | null {
  return tokenCache.get(email.toLowerCase()) ?? null;
}

export function hasAccountToken(email: string): boolean {
  return tokenCache.has(email.toLowerCase());
}

export function removeAccountToken(email: string): void {
  tokenCache.delete(email.toLowerCase());
}

export function getAllActiveTokenEmails(): string[] {
  return Array.from(tokenCache.keys());
}

export async function logoutAll(): Promise<void> {
  tokenCache.clear();
  primaryUserEmail = null;
  await auth.signOut();
}
