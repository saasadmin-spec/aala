import { describe, expect, it } from 'vitest';
import { MAX_MEMBERS, MAX_OPEN_INVITES, InviteDocSchema, MemberDocSchema } from '@suru/domain';
import { acceptInviteCore, createInviteCore, inviteIdFor, type InviteDeps } from './invites';
import { FakeDb } from './testing';
import { TenantError } from './types';

const NOW = new Date('2026-12-09T05:00:00Z'); // 08:00 İstanbul
const T = 'tenantA';
const CODE = 'A'.repeat(22);
const MEMBER_AT = '2026-12-01T08:00:00+03:00';

function setup(opts: { codes?: string[]; now?: Date } = {}) {
  const db = new FakeDb();
  const codes = opts.codes ?? [CODE];
  let i = 0;
  const deps: InviteDeps = {
    store: db.inviteStore,
    claims: db.claimStore,
    now: () => opts.now ?? NOW,
    newCode: () => codes[Math.min(i++, codes.length - 1)] ?? CODE,
  };
  db.docs.set(`tenants/${T}`, { modules: {} });
  db.docs.set(`tenants/${T}/members/owner1`, { role: 'owner', joinedAt: MEMBER_AT });
  db.claims.set('owner1', { t: { [T]: 'owner' } });
  return { db, deps };
}
const code = (n: number) => String(n).padStart(22, 'x');
const err = async (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e: unknown) => (e instanceof TenantError ? e : (e as Error)),
  );

describe('createInviteCore', () => {
  it('owner davet üretir; yalnızca özet saklanır, 7 gün geçerli', async () => {
    const { db, deps } = setup();
    const r = await createInviteCore(deps, 'owner1', { tenantId: T, role: 'vet' });
    expect(r).toEqual({ code: CODE, expiresAt: '2026-12-16T08:00:00+03:00' });
    const path = `tenants/${T}/invites/${inviteIdFor(CODE)}`;
    expect(InviteDocSchema.parse(db.docs.get(path))).toMatchObject({
      role: 'vet',
      createdBy: 'owner1',
      createdAt: '2026-12-09T08:00:00+03:00',
    });
    expect([...db.docs.keys()].some((k) => k.includes(CODE))).toBe(false);
  });

  it('owner davet edilemez ve geçersiz girdi reddedilir', async () => {
    const { deps } = setup();
    expect(
      (await err(createInviteCore(deps, 'owner1', { tenantId: T, role: 'owner' })))?.message,
    ).toBeTruthy();
    expect(
      (await err(
        createInviteCore(deps, 'owner1', { tenantId: T, role: 'vet', x: 1 }),
      )) as TenantError,
    ).toMatchObject({ code: 'invalid-argument' });
    expect(
      await err(createInviteCore(deps, undefined, { tenantId: T, role: 'vet' })),
    ).toMatchObject({
      code: 'unauthenticated',
    });
  });

  it("owner olmayan, başka işletmenin owner'ı ve var olmayan işletme reddedilir", async () => {
    const { db, deps } = setup();
    db.docs.set(`tenants/${T}/members/mgr`, { role: 'manager', joinedAt: MEMBER_AT });
    db.docs.set('tenants/tenantB', {});
    db.docs.set('tenants/tenantB/members/owner2', { role: 'owner', joinedAt: MEMBER_AT });
    for (const [uid, tenantId] of [
      ['mgr', T],
      ['owner2', T],
      ['owner1', 'tenantB'],
      ['owner1', 'yok'],
    ] as const) {
      expect(await err(createInviteCore(deps, uid, { tenantId, role: 'worker' }))).toMatchObject({
        code: 'permission-denied',
      });
    }
    expect([...db.docs.keys()].filter((k) => k.includes('/invites/'))).toHaveLength(0);
  });

  it('açık davet sınırı; süresi dolanlar sayılmaz', async () => {
    const { db, deps } = setup({ codes: Array.from({ length: 30 }, (_, i) => code(i)) });
    // 5 süresi dolmuş davet kotayı doldurmaz
    for (let i = 0; i < 5; i++) {
      db.docs.set(`tenants/${T}/invites/old${i}`, {
        role: 'worker',
        createdBy: 'owner1',
        createdAt: '2026-11-01T08:00:00+03:00',
        expiresAt: '2026-11-08T08:00:00+03:00',
      });
    }
    for (let i = 0; i < MAX_OPEN_INVITES; i++) {
      await createInviteCore(deps, 'owner1', { tenantId: T, role: 'worker' });
    }
    expect(
      await err(createInviteCore(deps, 'owner1', { tenantId: T, role: 'worker' })),
    ).toMatchObject({ code: 'resource-exhausted' });
  });

  it('üye sınırı dolunca davet üretilmez', async () => {
    const { db, deps } = setup();
    for (let i = 0; i < MAX_MEMBERS - 1; i++) {
      db.docs.set(`tenants/${T}/members/m${i}`, { role: 'worker', joinedAt: MEMBER_AT });
    }
    expect(
      await err(createInviteCore(deps, 'owner1', { tenantId: T, role: 'worker' })),
    ).toMatchObject({ code: 'resource-exhausted' });
  });
});

describe('acceptInviteCore', () => {
  const invite = async (role: 'vet' | 'manager' = 'vet', c = CODE) => {
    const ctx = setup({ codes: [c] });
    await createInviteCore(ctx.deps, 'owner1', { tenantId: T, role });
    return ctx;
  };

  it('üyelik oluşur, davet silinir, claim hemen yazılır, tercih ve izler kaydedilir', async () => {
    const { db, deps } = await invite('vet');
    const r = await acceptInviteCore(deps, 'vet1', {
      tenantId: T,
      code: CODE,
      displayName: 'Dr. Ali',
      email: 'ali@example.com',
    });
    expect(r).toEqual({ tenantId: T, role: 'vet', existing: false });
    expect(MemberDocSchema.parse(db.docs.get(`tenants/${T}/members/vet1`))).toMatchObject({
      role: 'vet',
      invitedBy: 'owner1',
      displayName: 'Dr. Ali',
    });
    expect(db.docs.has(`tenants/${T}/invites/${inviteIdFor(CODE)}`)).toBe(false);
    expect(db.claims.get('vet1')).toEqual({ t: { [T]: 'vet' } });
    expect(db.docs.get('users/vet1')).toMatchObject({
      ownedTenantCount: 0,
      preferredTenantId: T,
      email: 'ali@example.com',
    });
  });

  it('tek kullanımlık: ikinci kişi aynı kodla giremez', async () => {
    const { deps } = await invite();
    await acceptInviteCore(deps, 'vet1', { tenantId: T, code: CODE });
    expect(await err(acceptInviteCore(deps, 'baska', { tenantId: T, code: CODE }))).toMatchObject({
      code: 'not-found',
    });
  });

  it('süresi dolmuş davet reddedilir; sınır anı dolmuş sayılır', async () => {
    const ctx = await invite();
    const later = { ...ctx.deps, now: () => new Date('2026-12-16T05:00:00Z') }; // tam 7 gün sonra
    expect(await err(acceptInviteCore(later, 'vet1', { tenantId: T, code: CODE }))).toMatchObject({
      code: 'failed-precondition',
    });
    const justBefore = { ...ctx.deps, now: () => new Date('2026-12-16T04:59:59Z') };
    expect((await acceptInviteCore(justBefore, 'vet1', { tenantId: T, code: CODE })).role).toBe(
      'vet',
    );
  });

  it('yanlış kod, yanlış işletme ve var olmayan işletme aynı hatayı verir', async () => {
    const { db, deps } = await invite();
    db.docs.set('tenants/tenantB', {});
    for (const input of [
      { tenantId: T, code: 'B'.repeat(22) },
      { tenantId: 'tenantB', code: CODE },
      { tenantId: 'yok', code: CODE },
    ]) {
      expect(await err(acceptInviteCore(deps, 'u9', input))).toMatchObject({
        code: 'not-found',
        message: 'Davet geçerli değil',
      });
    }
    expect(db.docs.has(`tenants/${T}/members/u9`)).toBe(false);
  });

  it('zaten üye: rol düşürülmez, davet tüketilmez (idempotent)', async () => {
    const { db, deps } = await invite('manager');
    const r = await acceptInviteCore(deps, 'owner1', { tenantId: T, code: CODE });
    expect(r).toEqual({ tenantId: T, role: 'owner', existing: true });
    expect(db.docs.get(`tenants/${T}/members/owner1`)).toMatchObject({ role: 'owner' });
    expect(db.docs.has(`tenants/${T}/invites/${inviteIdFor(CODE)}`)).toBe(true);
  });

  it('mevcut tercih ve kota sayacı korunur', async () => {
    const { db, deps } = await invite();
    db.docs.set('users/vet1', {
      ownedTenantCount: 2,
      preferredTenantId: 'baska',
      createdAt: '2026-01-01T08:00:00+03:00',
    });
    await acceptInviteCore(deps, 'vet1', { tenantId: T, code: CODE });
    expect(db.docs.get('users/vet1')).toMatchObject({
      ownedTenantCount: 2,
      preferredTenantId: 'baska',
      createdAt: '2026-01-01T08:00:00+03:00',
    });
  });

  it('üye sınırı dolu: reddedilir, davet duruyor', async () => {
    const { db, deps } = await invite();
    for (let i = 0; i < MAX_MEMBERS - 1; i++) {
      db.docs.set(`tenants/${T}/members/m${i}`, { role: 'worker', joinedAt: MEMBER_AT });
    }
    expect(await err(acceptInviteCore(deps, 'vet1', { tenantId: T, code: CODE }))).toMatchObject({
      code: 'resource-exhausted',
    });
    expect(db.docs.has(`tenants/${T}/invites/${inviteIdFor(CODE)}`)).toBe(true);
    expect(db.claims.has('vet1')).toBe(false);
  });

  it('claims sınırı: yarım kalan üyelik yazılmaz', async () => {
    const { db, deps } = await invite();
    const t = Object.fromEntries(
      Array.from({ length: 40 }, (_, i) => [`tenant-with-a-long-id-${i}`, 'advisor']),
    );
    db.claims.set('vet1', { t });
    expect(await err(acceptInviteCore(deps, 'vet1', { tenantId: T, code: CODE }))).toMatchObject({
      code: 'resource-exhausted',
    });
    expect(db.docs.has(`tenants/${T}/members/vet1`)).toBe(false);
    expect(db.docs.has(`tenants/${T}/invites/${inviteIdFor(CODE)}`)).toBe(true);
  });

  it('yazma hatasında hiçbir şey değişmez (atomik)', async () => {
    const { db, deps } = await invite();
    db.failOnPath = 'users/vet1';
    await err(acceptInviteCore(deps, 'vet1', { tenantId: T, code: CODE }));
    expect(db.docs.has(`tenants/${T}/members/vet1`)).toBe(false);
    expect(db.docs.has(`tenants/${T}/invites/${inviteIdFor(CODE)}`)).toBe(true);
  });

  it('oturumsuz ve geçersiz kod biçimi', async () => {
    const { deps } = await invite();
    expect(await err(acceptInviteCore(deps, undefined, { tenantId: T, code: CODE }))).toMatchObject(
      {
        code: 'unauthenticated',
      },
    );
    expect(await err(acceptInviteCore(deps, 'u1', { tenantId: T, code: 'kisa' }))).toMatchObject({
      code: 'invalid-argument',
    });
  });
});
