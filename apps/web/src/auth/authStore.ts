import { createStore, type StoreApi } from 'zustand/vanilla';
import type { ConsentInput, OnboardingAnswers } from '@suru/domain';
import { roleFromClaims, type Role } from '@suru/domain';
import {
  errorCode,
  isPermanentTenantError,
  mapAuthError,
  mapInviteError,
  type AuthErrorKey,
} from './errors';
import { chooseActiveTenant, deriveMemberships, type Membership } from './session';

export interface AuthUser {
  uid: string;
  displayName?: string;
  email?: string;
}

export interface CreateTenantRequest {
  requestId: string;
  answers: OnboardingAnswers;
  consent: ConsentInput;
  displayName?: string;
  email?: string;
}

/** Firebase'e erişim: testte sahte, üretimde `firebaseAuthService.ts`. */
export interface AcceptInviteRequest {
  tenantId: string;
  code: string;
  displayName?: string;
  email?: string;
}

export interface AuthService {
  /** Oturum değişimini dinler; dönen fonksiyon dinlemeyi bırakır. */
  onAuthChanged(cb: (user: AuthUser | null) => void): () => void;
  signInWithGoogle(): Promise<void>;
  sendEmailLink(email: string): Promise<void>;
  /** Bağlantı geçerli bir giriş bağlantısı değilse `false`. */
  isEmailLink(url: string): boolean;
  completeEmailLink(email: string, url: string): Promise<void>;
  /** Bağlantıyı isteyen cihazda saklanan e-posta (varsa). */
  getPendingEmail(): string | null;
  signOut(): Promise<void>;
  /** Güncel ID token claim'leri; `forceRefresh` sunucuda değişen yetkiyi alır. */
  getClaims(forceRefresh: boolean): Promise<Record<string, unknown> | undefined>;
  getPreferredTenant(uid: string): Promise<string | undefined>;
  /** En iyi çaba: bir sonraki açılışta son seçilen işletme gelsin. Hata yok sayılır. */
  setPreferredTenant(uid: string, tenantId: string): Promise<void>;
  createTenant(req: CreateTenantRequest): Promise<{ tenantId: string; existing: boolean }>;
  acceptInvite(
    req: AcceptInviteRequest,
  ): Promise<{ tenantId: string; role: Role; existing: boolean }>;
}

export interface AuthDeps {
  newId: () => string;
  /** Claim yenileme denemeleri arasında bekleme (testte anında). */
  sleep: (ms: number) => Promise<void>;
}

export interface AuthState {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: AuthUser | null;
  memberships: Membership[];
  activeTenantId: string | null;
  busy: boolean;
  error: AuthErrorKey | null;
  emailLinkSentTo: string | null;
  /** Tamamlanana kadar korunur: ağ hatasından sonra aynı istek tekrarlanınca çift işletme oluşmaz. */
  pendingRequestId: string | null;
}

export interface AuthActions {
  /** Oturum dinleyicisini başlatır; dönen fonksiyon durdurur. */
  init(): () => void;
  signInWithGoogle(): Promise<void>;
  sendEmailLink(email: string): Promise<void>;
  completeEmailLink(url: string, email?: string): Promise<void>;
  signOut(): Promise<void>;
  switchTenant(tenantId: string): void;
  /** Başarılıysa yeni işletme kimliği, değilse `null` (hata `error`'da). */
  createTenant(answers: OnboardingAnswers, consent: ConsentInput): Promise<string | null>;
  /** Davet bağlantısıyla işletmeye katılır; başarıda işletme aktif olur. Hata `error`'da. */
  acceptInvite(tenantId: string, code: string): Promise<boolean>;
  refreshMemberships(): Promise<void>;
  clearError(): void;
}

export type AuthStore = StoreApi<AuthState & AuthActions>;

const CLAIM_REFRESH_ATTEMPTS = 4;
const CLAIM_REFRESH_DELAY_MS = 700;

const initial: AuthState = {
  status: 'loading',
  user: null,
  memberships: [],
  activeTenantId: null,
  busy: false,
  error: null,
  emailLinkSentTo: null,
  pendingRequestId: null,
};

/** Üye listesinde görünecek ad: Google adı, yoksa e-posta (sunucu sınırı 100 karakter). */
function memberName(user: AuthUser): string | undefined {
  return (user.displayName ?? user.email)?.slice(0, 100);
}

export function createAuthStore(service: AuthService, deps: AuthDeps): AuthStore {
  return createStore<AuthState & AuthActions>()((set, get) => {
    const attemptedLinks = new Set<string>(); // aynı bağlantı iki kez işlenmesin (StrictMode, çift olay)
    let seq = 0; // eski oturum olaylarının sonucu geç gelirse yok sayılır

    const fail = (e: unknown, fallback?: AuthErrorKey) => {
      const key = mapAuthError(errorCode(e));
      set({ busy: false, error: key === 'auth.error.unknown' && fallback ? fallback : key });
    };

    const loadSession = async (user: AuthUser) => {
      const mine = ++seq;
      const [claims, preferred] = await Promise.all([
        service.getClaims(false),
        service.getPreferredTenant(user.uid).catch(() => undefined),
      ]);
      if (mine !== seq) return;
      const memberships = deriveMemberships(claims);
      set((s) => ({
        status: 'signedIn',
        user,
        memberships,
        activeTenantId: chooseActiveTenant(memberships, preferred, s.activeTenantId),
        busy: false,
      }));
    };

    /** Sunucu claim'i yazdı; token yenilenip yeni rol görünene kadar kısa süre dener. */
    const awaitRole = async (tenantId: string): Promise<Membership[] | null> => {
      for (let i = 0; i < CLAIM_REFRESH_ATTEMPTS; i++) {
        const claims = await service.getClaims(true);
        if (roleFromClaims(claims, tenantId)) return deriveMemberships(claims);
        if (i < CLAIM_REFRESH_ATTEMPTS - 1) await deps.sleep(CLAIM_REFRESH_DELAY_MS);
      }
      return null;
    };

    return {
      ...initial,

      init() {
        return service.onAuthChanged((user) => {
          if (!user) {
            seq++;
            set({ ...initial, status: 'signedOut' });
            return;
          }
          void loadSession(user).catch((e) => {
            set({ status: 'signedIn', user, memberships: [], activeTenantId: null });
            fail(e);
          });
        });
      },

      async signInWithGoogle() {
        set({ busy: true, error: null });
        try {
          await service.signInWithGoogle();
          set({ busy: false });
        } catch (e) {
          fail(e);
        }
      },

      async sendEmailLink(email) {
        const trimmed = email.trim();
        set({ busy: true, error: null, emailLinkSentTo: null });
        try {
          await service.sendEmailLink(trimmed);
          set({ busy: false, emailLinkSentTo: trimmed });
        } catch (e) {
          fail(e);
        }
      },

      async completeEmailLink(url, email) {
        if (!service.isEmailLink(url)) return;
        if (email === undefined) {
          if (attemptedLinks.has(url)) return;
          attemptedLinks.add(url);
        }
        const address = (email ?? service.getPendingEmail() ?? '').trim();
        if (!address) {
          // Farklı cihazda açılmış: kullanıcıdan e-postayı yazması istenir.
          set({ error: 'auth.error.emailMismatch' });
          return;
        }
        set({ busy: true, error: null });
        try {
          await service.completeEmailLink(address, url);
          set({ busy: false });
        } catch (e) {
          fail(e);
        }
      },

      async signOut() {
        set({ busy: true });
        try {
          await service.signOut();
        } catch (e) {
          fail(e);
        }
      },

      switchTenant(tenantId) {
        const { memberships, user, activeTenantId } = get();
        if (tenantId === activeTenantId || !memberships.some((m) => m.tenantId === tenantId))
          return;
        set({ activeTenantId: tenantId });
        if (user) void service.setPreferredTenant(user.uid, tenantId).catch(() => undefined);
      },

      async refreshMemberships() {
        const claims = await service.getClaims(true);
        const memberships = deriveMemberships(claims);
        set((s) => ({
          memberships,
          activeTenantId: chooseActiveTenant(memberships, undefined, s.activeTenantId),
        }));
      },

      async createTenant(answers, consent) {
        const { user } = get();
        if (!user) return null;
        const requestId = get().pendingRequestId ?? deps.newId();
        set({ busy: true, error: null, pendingRequestId: requestId });
        let tenantId: string;
        try {
          const res = await service.createTenant({
            requestId,
            answers,
            consent,
            ...(memberName(user) !== undefined && { displayName: memberName(user) }),
            ...(user.email !== undefined && { email: user.email }),
          });
          tenantId = res.tenantId;
        } catch (e) {
          const code = errorCode(e);
          const key = mapAuthError(code);
          set({
            busy: false,
            error: key === 'auth.error.unknown' ? 'tenant.error.failed' : key,
            // Kalıcı hatada yeni istek gerekir; geçici hatada aynı istek tekrar denenir.
            pendingRequestId: isPermanentTenantError(code) ? null : requestId,
          });
          return null;
        }

        const memberships = await awaitRole(tenantId);
        if (memberships) {
          set({ memberships, activeTenantId: tenantId, busy: false, pendingRequestId: null });
          return tenantId;
        }
        // İşletme var ama yetki henüz görünmüyor: istek tamamlandı sayılır, yeniden çağrı claim'i tamamlar.
        set({ busy: false, error: 'tenant.error.claimsPending' });
        return null;
      },

      async acceptInvite(tenantId, code) {
        const { user } = get();
        if (!user) return false;
        set({ busy: true, error: null });
        let joined: string;
        try {
          const res = await service.acceptInvite({
            tenantId,
            code,
            ...(memberName(user) !== undefined && { displayName: memberName(user) }),
            ...(user.email !== undefined && { email: user.email }),
          });
          joined = res.tenantId;
        } catch (e) {
          set({ busy: false, error: mapInviteError(errorCode(e)) });
          return false;
        }
        const memberships = await awaitRole(joined);
        if (!memberships) {
          set({ busy: false, error: 'tenant.error.claimsPending' });
          return false;
        }
        set({ memberships, activeTenantId: joined, busy: false });
        return true;
      },

      clearError() {
        set({ error: null });
      },
    };
  });
}
