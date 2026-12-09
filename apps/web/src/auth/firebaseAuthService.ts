import {
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { app, db } from '../firebase/client';
import { countReads } from '../firebase/readCounter';
import type { Role } from '@suru/domain';
import type { AcceptInviteRequest, AuthService, AuthUser, CreateTenantRequest } from './authStore';

const EMAIL_KEY = 'suru.emailForSignIn';
const REGION = 'europe-west1'; // Functions bölgesi (K003)

const auth = getAuth(app);
const functions = getFunctions(app, REGION);
if (import.meta.env.VITE_USE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}

// Yalnızca giriş akışı için: bağlantıyı isteyen e-posta adresi (iş verisi değildir).
function readEmail(): string | null {
  try {
    return window.localStorage.getItem(EMAIL_KEY);
  } catch {
    return null;
  }
}
function writeEmail(email: string | null): void {
  try {
    if (email === null) window.localStorage.removeItem(EMAIL_KEY);
    else window.localStorage.setItem(EMAIL_KEY, email);
  } catch {
    /* gizli sekme vb.: kullanıcı e-postayı tekrar yazar */
  }
}

export const firebaseAuthService: AuthService = {
  onAuthChanged(cb) {
    return onAuthStateChanged(auth, (u) => {
      if (!u) return cb(null);
      const user: AuthUser = {
        uid: u.uid,
        ...(u.displayName && { displayName: u.displayName }),
        ...(u.email && { email: u.email }),
      };
      cb(user);
    });
  },
  async signInWithGoogle() {
    await signInWithPopup(auth, new GoogleAuthProvider());
  },
  async sendEmailLink(email) {
    await sendSignInLinkToEmail(auth, email, {
      url: `${window.location.origin}/giris`,
      handleCodeInApp: true,
    });
    writeEmail(email);
  },
  isEmailLink: (url) => isSignInWithEmailLink(auth, url),
  async completeEmailLink(email, url) {
    await signInWithEmailLink(auth, email, url);
    writeEmail(null);
  },
  getPendingEmail: readEmail,
  signOut: () => signOut(auth),
  async getClaims(forceRefresh) {
    const user = auth.currentUser;
    if (!user) return undefined;
    return (await user.getIdTokenResult(forceRefresh)).claims;
  },
  async getPreferredTenant(uid) {
    countReads(1, 'users/{uid}');
    const snap = await getDoc(doc(db, 'users', uid));
    const v: unknown = snap.data()?.preferredTenantId;
    return typeof v === 'string' ? v : undefined;
  },
  async setPreferredTenant(uid, tenantId) {
    await updateDoc(doc(db, 'users', uid), { preferredTenantId: tenantId });
  },
  async createTenant(req: CreateTenantRequest) {
    const call = httpsCallable<CreateTenantRequest, { tenantId: string; existing: boolean }>(
      functions,
      'createTenant',
    );
    return (await call(req)).data;
  },
  async acceptInvite(req: AcceptInviteRequest) {
    const call = httpsCallable<
      AcceptInviteRequest,
      { tenantId: string; role: Role; existing: boolean }
    >(functions, 'acceptInvite');
    return (await call(req)).data;
  },
};
