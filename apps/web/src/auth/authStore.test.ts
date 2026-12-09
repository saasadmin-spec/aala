import { describe, expect, it, vi } from 'vitest';
import {
  createAuthStore,
  type AuthService,
  type AuthUser,
  type AcceptInviteRequest,
  type CreateTenantRequest,
} from './authStore';

class FakeService implements AuthService {
  listeners = new Set<(u: AuthUser | null) => void>();
  claims: Record<string, unknown> | undefined = {};
  /** getClaims(true) çağrısı bu kadar kez eski claim döndürür (token yenileme gecikmesi). */
  staleRefreshes = 0;
  preferred: string | undefined;
  createCalls: CreateTenantRequest[] = [];
  createImpl: (req: CreateTenantRequest) => Promise<{ tenantId: string; existing: boolean }> =
    async () => ({
      tenantId: 'new-tenant',
      existing: false,
    });
  afterCreateClaims: Record<string, unknown> = { t: { 'new-tenant': 'owner' } };
  created = false;
  failWith: Record<string, unknown> = {};
  pendingEmail: string | null = null;

  onAuthChanged(cb: (u: AuthUser | null) => void) {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }
  emit(u: AuthUser | null) {
    for (const l of this.listeners) l(u);
  }
  async signInWithGoogle() {
    if (this.failWith.google) throw this.failWith.google;
  }
  async sendEmailLink() {
    if (this.failWith.link) throw this.failWith.link;
  }
  isEmailLink(url: string) {
    return url.includes('oobCode');
  }
  async completeEmailLink() {
    if (this.failWith.complete) throw this.failWith.complete;
  }
  getPendingEmail() {
    return this.pendingEmail;
  }
  async signOut() {
    this.emit(null);
  }
  async getClaims(force: boolean) {
    if (force && this.created) {
      if (this.staleRefreshes > 0) {
        this.staleRefreshes--;
        return this.claims;
      }
      return this.afterCreateClaims;
    }
    return this.claims;
  }
  async getPreferredTenant() {
    return this.preferred;
  }
  preferredCalls: [string, string][] = [];
  async setPreferredTenant(uid: string, tenantId: string) {
    this.preferredCalls.push([uid, tenantId]);
  }
  acceptCalls: AcceptInviteRequest[] = [];
  acceptImpl: () => Promise<{ tenantId: string; role: 'vet'; existing: boolean }> = async () => ({
    tenantId: 'joined',
    role: 'vet',
    existing: false,
  });
  async acceptInvite(req: AcceptInviteRequest) {
    this.acceptCalls.push(req);
    const r = await this.acceptImpl();
    this.created = true;
    this.afterCreateClaims = { t: { joined: 'vet' } };
    return r;
  }
  async createTenant(req: CreateTenantRequest) {
    this.createCalls.push(req);
    const r = await this.createImpl(req);
    this.created = true;
    return r;
  }
}

const consent = { kvkkAccepted: true, textVersion: 'v0', audioStorage: false } as const;
const user: AuthUser = { uid: 'u1', displayName: 'Ayşe', email: 'a@b.c' };
const setup = () => {
  const svc = new FakeService();
  let n = 0;
  const store = createAuthStore(svc, { newId: () => `req-${++n}`, sleep: async () => {} });
  const stop = store.getState().init();
  return { svc, store, stop };
};
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('oturum akışı', () => {
  it('başlangıçta yükleniyor; oturum yoksa signedOut', async () => {
    const { svc, store } = setup();
    expect(store.getState().status).toBe('loading');
    svc.emit(null);
    expect(store.getState().status).toBe('signedOut');
  });

  it("oturum açılınca claim'lerden üyelikler ve aktif işletme gelir", async () => {
    const { svc, store } = setup();
    svc.claims = { t: { b: 'vet', a: 'owner' } };
    svc.emit(user);
    await flush();
    const s = store.getState();
    expect(s.status).toBe('signedIn');
    expect(s.memberships.map((m) => m.tenantId)).toEqual(['a', 'b']);
    expect(s.activeTenantId).toBe('a');
  });

  it('tercih edilen işletme seçilir; okunamazsa yine de giriş tamamlanır', async () => {
    const { svc, store } = setup();
    svc.claims = { t: { a: 'owner', b: 'vet' } };
    svc.preferred = 'b';
    svc.emit(user);
    await flush();
    expect(store.getState().activeTenantId).toBe('b');
    svc.getPreferredTenant = async () => {
      throw new Error('çevrimdışı');
    };
    svc.emit({ ...user, uid: 'u2' });
    await flush();
    expect(store.getState().status).toBe('signedIn');
    expect(store.getState().activeTenantId).toBe('b'); // mevcut seçim korunur
  });

  it('üyeliği olmayan kullanıcı: signedIn, aktif işletme yok (onboarding gerekir)', async () => {
    const { svc, store } = setup();
    svc.emit(user);
    await flush();
    expect(store.getState()).toMatchObject({
      status: 'signedIn',
      memberships: [],
      activeTenantId: null,
    });
  });

  it('çıkışta durum sıfırlanır', async () => {
    const { svc, store } = setup();
    svc.claims = { t: { a: 'owner' } };
    svc.emit(user);
    await flush();
    await store.getState().signOut();
    expect(store.getState()).toMatchObject({
      status: 'signedOut',
      user: null,
      memberships: [],
      activeTenantId: null,
    });
  });

  it('hızlı art arda oturum değişiminde eski sonuç yok sayılır', async () => {
    const { svc, store } = setup();
    let release: (v: Record<string, unknown>) => void = () => {};
    const slow = new Promise<Record<string, unknown>>((r) => (release = r));
    svc.getClaims = () => slow;
    svc.emit(user);
    svc.emit(null);
    release({ t: { a: 'owner' } });
    await flush();
    expect(store.getState()).toMatchObject({ status: 'signedOut', memberships: [] });
  });

  it('işletme değiştirici yalnızca üyesi olunan işletmeye geçer', async () => {
    const { svc, store } = setup();
    svc.claims = { t: { a: 'owner', b: 'vet' } };
    svc.emit(user);
    await flush();
    store.getState().switchTenant('b');
    expect(store.getState().activeTenantId).toBe('b');
    store.getState().switchTenant('yabanci');
    expect(store.getState().activeTenantId).toBe('b');
    // tercih en iyi çabayla kaydedilir; yabancı işletme ve aynı işletmeye geçiş yazma yapmaz
    store.getState().switchTenant('b');
    expect(svc.preferredCalls).toEqual([['u1', 'b']]);
  });

  it('tercih kaydı başarısız olsa da geçiş çalışır', async () => {
    const { svc, store } = setup();
    svc.claims = { t: { a: 'owner', b: 'vet' } };
    svc.setPreferredTenant = async () => {
      throw new Error('çevrimdışı');
    };
    svc.emit(user);
    await flush();
    store.getState().switchTenant('b');
    await flush();
    expect(store.getState().activeTenantId).toBe('b');
    expect(store.getState().error).toBeNull();
  });

  it('init durdurulunca dinleyici kalkar', () => {
    const { svc, stop } = setup();
    stop();
    expect(svc.listeners.size).toBe(0);
  });
});

describe('giriş yöntemleri', () => {
  it('Google hatası eşlenir; kullanıcı iptali sessiz', async () => {
    const { svc, store } = setup();
    svc.failWith.google = { code: 'auth/popup-blocked' };
    await store.getState().signInWithGoogle();
    expect(store.getState().error).toBe('auth.error.popupBlocked');
    svc.failWith.google = { code: 'auth/popup-closed-by-user' };
    await store.getState().signInWithGoogle();
    expect(store.getState()).toMatchObject({ error: null, busy: false });
  });

  it('e-posta bağlantısı gönderilir ve adres kaydedilir; hata eşlenir', async () => {
    const { svc, store } = setup();
    await store.getState().sendEmailLink('  a@b.c ');
    expect(store.getState().emailLinkSentTo).toBe('a@b.c');
    svc.failWith.link = { code: 'auth/invalid-email' };
    await store.getState().sendEmailLink('x');
    expect(store.getState()).toMatchObject({
      error: 'auth.error.invalidEmail',
      emailLinkSentTo: null,
    });
  });

  it('bağlantı tamamlanır; e-posta saklı değilse kullanıcıdan istenir; bağlantı değilse yok sayılır', async () => {
    const { svc, store } = setup();
    await store.getState().completeEmailLink('https://x/giris');
    expect(store.getState().error).toBeNull();
    await store.getState().completeEmailLink('https://x/giris?oobCode=1');
    expect(store.getState().error).toBe('auth.error.emailMismatch');
    svc.pendingEmail = 'a@b.c';
    const spy = vi.spyOn(svc, 'completeEmailLink');
    await store.getState().completeEmailLink('https://x/giris?oobCode=2');
    expect(spy).toHaveBeenCalledWith('a@b.c', 'https://x/giris?oobCode=2');
    expect(store.getState().error).toBeNull();
    svc.failWith.complete = { code: 'auth/expired-action-code' };
    await store.getState().completeEmailLink('https://x/giris?oobCode=1', 'z@z.z');
    expect(store.getState().error).toBe('auth.error.linkInvalid');
  });
});

describe('e-posta bağlantısı: çift işleme', () => {
  it('aynı bağlantı iki kez verilirse yalnızca bir kez işlenir; e-posta elle verilince yeniden denenir', async () => {
    const { svc, store } = setup();
    svc.pendingEmail = 'a@b.c';
    const spy = vi.spyOn(svc, 'completeEmailLink');
    const url = 'https://x/giris?oobCode=1';
    await Promise.all([
      store.getState().completeEmailLink(url),
      store.getState().completeEmailLink(url),
    ]);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(store.getState().error).toBeNull();
    await store.getState().completeEmailLink(url, 'a@b.c'); // kullanıcı onayladı: yeniden denenir
    expect(spy).toHaveBeenCalledTimes(2);
  });
});

describe('createTenant', () => {
  const signedIn = async () => {
    const ctx = setup();
    ctx.svc.emit(user);
    await flush();
    return ctx;
  };

  it('başarıda token yenilenir, yeni işletme aktif olur, istek kimliği temizlenir', async () => {
    const { svc, store } = await signedIn();
    const id = await store.getState().createTenant({ activity: 'livestock' }, consent);
    expect(id).toBe('new-tenant');
    expect(svc.createCalls[0]).toMatchObject({
      requestId: 'req-1',
      displayName: 'Ayşe',
      email: 'a@b.c',
      answers: { activity: 'livestock' },
    });
    expect(store.getState()).toMatchObject({
      activeTenantId: 'new-tenant',
      memberships: [{ tenantId: 'new-tenant', role: 'owner' }],
      pendingRequestId: null,
      busy: false,
      error: null,
    });
  });

  it('claim görünmesi gecikirse birkaç kez dener ve başarılı olur', async () => {
    const { svc, store } = await signedIn();
    svc.staleRefreshes = 2;
    expect(await store.getState().createTenant({}, consent)).toBe('new-tenant');
  });

  it('claim hiç görünmezse claimsPending; yeniden çağrı aynı isteği kullanır (çift işletme yok)', async () => {
    const { svc, store } = await signedIn();
    svc.staleRefreshes = 99;
    expect(await store.getState().createTenant({}, consent)).toBeNull();
    expect(store.getState().error).toBe('tenant.error.claimsPending');
    svc.staleRefreshes = 0;
    svc.createImpl = async (req) => ({
      tenantId: 'new-tenant',
      existing: req.requestId === 'req-1',
    });
    expect(await store.getState().createTenant({}, consent)).toBe('new-tenant');
    expect(svc.createCalls.map((c) => c.requestId)).toEqual(['req-1', 'req-1']);
  });

  it('ağ hatasında istek kimliği korunur ve tekrarda aynı kimlik gönderilir', async () => {
    const { svc, store } = await signedIn();
    svc.createImpl = async () => {
      throw { code: 'functions/unavailable' };
    };
    expect(await store.getState().createTenant({}, consent)).toBeNull();
    expect(store.getState()).toMatchObject({
      error: 'auth.error.network',
      pendingRequestId: 'req-1',
    });
    svc.createImpl = async () => ({ tenantId: 'new-tenant', existing: false });
    await store.getState().createTenant({}, consent);
    expect(svc.createCalls.map((c) => c.requestId)).toEqual(['req-1', 'req-1']);
  });

  it('kalıcı hatada (kota) istek kimliği temizlenir ve doğru mesaj gelir', async () => {
    const { svc, store } = await signedIn();
    svc.createImpl = async () => {
      throw { code: 'functions/resource-exhausted' };
    };
    expect(await store.getState().createTenant({}, consent)).toBeNull();
    expect(store.getState()).toMatchObject({ error: 'tenant.error.limit', pendingRequestId: null });
  });

  it('bilinmeyen hata tenant.error.failed olur', async () => {
    const { svc, store } = await signedIn();
    svc.createImpl = async () => {
      throw new Error('?');
    };
    await store.getState().createTenant({}, consent);
    expect(store.getState().error).toBe('tenant.error.failed');
  });

  it('oturum yokken çağrılırsa hiçbir şey yapmaz', async () => {
    const { svc, store } = setup();
    expect(await store.getState().createTenant({}, consent)).toBeNull();
    expect(svc.createCalls).toHaveLength(0);
  });

  it('ikinci işletmeden sonra mevcut aktif seçim korunmaz, yenisi aktif olur ve ikisi de listelenir', async () => {
    const { svc, store } = setup();
    svc.claims = { t: { old: 'owner' } };
    svc.emit(user);
    await flush();
    svc.afterCreateClaims = { t: { old: 'owner', 'new-tenant': 'owner' } };
    await store.getState().createTenant({}, consent);
    expect(store.getState().memberships.map((m) => m.tenantId)).toEqual(['new-tenant', 'old']);
    expect(store.getState().activeTenantId).toBe('new-tenant');
  });

  it('refreshMemberships üyelik değişimini alır; aktif işletme kalktıysa yenisi seçilir', async () => {
    const { svc, store } = setup();
    svc.claims = { t: { a: 'owner', b: 'vet' } };
    svc.emit(user);
    await flush();
    store.getState().switchTenant('b');
    svc.created = true;
    svc.afterCreateClaims = { t: { a: 'owner' } };
    await store.getState().refreshMemberships();
    expect(store.getState().activeTenantId).toBe('a');
  });

  it('clearError hatayı temizler', async () => {
    const { svc, store } = setup();
    svc.failWith.google = { code: 'x' };
    await store.getState().signInWithGoogle();
    store.getState().clearError();
    expect(store.getState().error).toBeNull();
  });
});

describe('acceptInvite', () => {
  const CODE = 'a'.repeat(22);
  const signedIn = async () => {
    const ctx = setup();
    ctx.svc.emit(user);
    await flush();
    return ctx;
  };

  it('başarıda işletme aktif olur; ad ve e-posta gönderilir', async () => {
    const { svc, store } = await signedIn();
    expect(await store.getState().acceptInvite('joined', CODE)).toBe(true);
    expect(svc.acceptCalls[0]).toEqual({
      tenantId: 'joined',
      code: CODE,
      displayName: 'Ayşe',
      email: 'a@b.c',
    });
    expect(store.getState()).toMatchObject({
      activeTenantId: 'joined',
      memberships: [{ tenantId: 'joined', role: 'vet' }],
      busy: false,
      error: null,
    });
  });

  it('Google adı yoksa üye adı olarak e-posta gönderilir', async () => {
    const { svc, store } = setup();
    svc.emit({ uid: 'u2', email: 'vet@example.com' });
    await flush();
    await store.getState().acceptInvite('joined', CODE);
    expect(svc.acceptCalls[0]).toMatchObject({ displayName: 'vet@example.com' });
  });

  it('claim gecikirse yeniden dener', async () => {
    const { svc, store } = await signedIn();
    svc.staleRefreshes = 2;
    expect(await store.getState().acceptInvite('joined', CODE)).toBe(true);
  });

  it.each([
    ['functions/not-found', 'invite.error.invalid'],
    ['functions/failed-precondition', 'invite.error.expired'],
    ['functions/resource-exhausted', 'invite.error.limit'],
    ['functions/unavailable', 'auth.error.network'],
    ['functions/internal', 'invite.error.failed'],
  ])('%s → %s', async (code, key) => {
    const { svc, store } = await signedIn();
    svc.acceptImpl = async () => {
      throw { code };
    };
    expect(await store.getState().acceptInvite('joined', CODE)).toBe(false);
    expect(store.getState()).toMatchObject({ error: key, busy: false, memberships: [] });
  });

  it('oturum yoksa yapılmaz', async () => {
    const { svc, store } = setup();
    expect(await store.getState().acceptInvite('joined', CODE)).toBe(false);
    expect(svc.acceptCalls).toHaveLength(0);
  });
});
