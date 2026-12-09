// Emulator gerektirir: `pnpm test:functions-emu` (Firestore + Auth emulator).
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import {
  adminClaimsStore,
  adminInviteStore,
  adminTenantStore,
  adminUserFlagStore,
} from './adapters';
import { createTenantCore } from './core/createTenant';
import { acceptInviteCore, createInviteCore, inviteIdFor } from './core/invites';
import { syncMemberClaims } from './core/syncMemberClaims';

const app = initializeApp({ projectId: 'demo-suru' });
const db = getFirestore(app);
const auth = getAuth(app);
const consent = { kvkkAccepted: true, textVersion: 'v0', audioStorage: false };
const deps = () => ({
  store: adminTenantStore(db),
  claims: adminClaimsStore(auth),
  now: () => new Date('2026-12-09T05:00:00Z'),
});

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)(
  'Admin SDK bağdaştırıcıları (emulator)',
  () => {
    it('createTenant gerçek Firestore + Auth üzerinde çalışır, claim yazar, tekrarı çift kayıt üretmez', async () => {
      const user = await auth.createUser({ uid: 'emu-u1' });
      const answers = { activity: 'both', equipment: ['milk_tank'] };
      const a = await createTenantCore(deps(), user.uid, {
        requestId: 'emu-req-0001',
        answers,
        consent,
      });
      expect(a.existing).toBe(false);
      const base = `tenants/${a.tenantId}`;
      expect((await db.doc(base).get()).exists).toBe(true);
      expect((await db.doc(`${base}/members/emu-u1`).get()).data()?.role).toBe('owner');
      expect((await db.doc(`${base}/summary/current`).get()).data()?.version).toBe(1);
      expect((await db.doc(`${base}/equipment/eq-milk_tank`).get()).exists).toBe(true);
      expect((await db.doc('users/emu-u1').get()).data()?.ownedTenantCount).toBe(1);
      expect((await auth.getUser('emu-u1')).customClaims).toEqual({ t: { [a.tenantId]: 'owner' } });

      const b = await createTenantCore(deps(), user.uid, {
        requestId: 'emu-req-0001',
        answers,
        consent,
      });
      expect(b).toEqual({ tenantId: a.tenantId, existing: true });
      expect((await db.doc('users/emu-u1').get()).data()?.ownedTenantCount).toBe(1);
    });

    it('eşzamanlı aynı istekler tek işletme üretir (transaction)', async () => {
      await auth.createUser({ uid: 'emu-u2' });
      const calls = Array.from({ length: 4 }, () =>
        createTenantCore(deps(), 'emu-u2', {
          requestId: 'emu-req-0002',
          answers: {},
          consent,
        }).catch((e: unknown) => e),
      );
      const results = await Promise.all(calls);
      const ids = new Set(
        results
          .filter(
            (r): r is { tenantId: string } =>
              typeof r === 'object' && r !== null && 'tenantId' in r,
          )
          .map((r) => r.tenantId),
      );
      expect(ids.size).toBe(1);
      expect((await db.doc('users/emu-u2').get()).data()?.ownedTenantCount).toBe(1);
    });

    it('üye claim senkronu gerçek Auth üzerinde çalışır', async () => {
      await auth.createUser({ uid: 'emu-u3' });
      const d = { claims: adminClaimsStore(auth), flags: adminUserFlagStore(db) };
      expect(await syncMemberClaims(d, 'tx', 'emu-u3', { role: 'vet' })).toBe('updated');
      expect((await auth.getUser('emu-u3')).customClaims).toEqual({ t: { tx: 'vet' } });
      expect(await syncMemberClaims(d, 'tx', 'emu-u3', undefined)).toBe('updated');
      expect(await syncMemberClaims(d, 'tx', 'yok-kullanici', { role: 'vet' })).toBe('no-user');
    });

    it('davet: oluştur → kabul et (gerçek transaction, count toplaması, claim); ikinci kabul reddedilir', async () => {
      await auth.createUser({ uid: 'emu-owner' });
      await auth.createUser({ uid: 'emu-vet' });
      await auth.createUser({ uid: 'emu-late' });
      const t = await createTenantCore(deps(), 'emu-owner', {
        requestId: 'emu-req-0004',
        answers: {},
        consent,
      });
      let n = 0;
      const inviteDeps = {
        store: adminInviteStore(db),
        claims: adminClaimsStore(auth),
        now: () => new Date('2026-12-09T05:00:00Z'),
        newCode: () => `emu${String(n++).padStart(20, '0')}`,
      };
      const inv = await createInviteCore(inviteDeps, 'emu-owner', {
        tenantId: t.tenantId,
        role: 'vet',
      });
      const invPath = `tenants/${t.tenantId}/invites/${inviteIdFor(inv.code)}`;
      expect((await db.doc(invPath).get()).data()?.role).toBe('vet');

      // owner olmayan davet üretemez
      await expect(
        createInviteCore(inviteDeps, 'emu-vet', { tenantId: t.tenantId, role: 'worker' }),
      ).rejects.toMatchObject({ code: 'permission-denied' });

      const r = await acceptInviteCore(inviteDeps, 'emu-vet', {
        tenantId: t.tenantId,
        code: inv.code,
      });
      expect(r).toEqual({ tenantId: t.tenantId, role: 'vet', existing: false });
      expect((await db.doc(invPath).get()).exists).toBe(false);
      expect((await db.doc(`tenants/${t.tenantId}/members/emu-vet`).get()).data()).toMatchObject({
        role: 'vet',
        invitedBy: 'emu-owner',
      });
      expect((await auth.getUser('emu-vet')).customClaims).toEqual({ t: { [t.tenantId]: 'vet' } });
      expect((await db.doc('users/emu-vet').get()).data()).toMatchObject({
        ownedTenantCount: 0,
        preferredTenantId: t.tenantId,
      });
      await expect(
        acceptInviteCore(inviteDeps, 'emu-late', { tenantId: t.tenantId, code: inv.code }),
      ).rejects.toMatchObject({ code: 'not-found' });
    });

    it('davet: aynı kodla eşzamanlı kabul tek üyelik üretir', async () => {
      await auth.createUser({ uid: 'emu-own2' });
      for (const u of ['emu-c1', 'emu-c2', 'emu-c3']) await auth.createUser({ uid: u });
      const t = await createTenantCore(deps(), 'emu-own2', {
        requestId: 'emu-req-0005',
        answers: {},
        consent,
      });
      const inviteDeps = {
        store: adminInviteStore(db),
        claims: adminClaimsStore(auth),
        now: () => new Date('2026-12-09T05:00:00Z'),
        newCode: () => 'race'.padEnd(22, '0'),
      };
      const inv = await createInviteCore(inviteDeps, 'emu-own2', {
        tenantId: t.tenantId,
        role: 'worker',
      });
      const results = await Promise.all(
        ['emu-c1', 'emu-c2', 'emu-c3'].map((u) =>
          acceptInviteCore(inviteDeps, u, { tenantId: t.tenantId, code: inv.code }).catch(
            (e: unknown) => e,
          ),
        ),
      );
      const ok = results.filter((r) => typeof r === 'object' && r !== null && 'role' in r);
      expect(ok).toHaveLength(1);
      const members = await db.collection(`tenants/${t.tenantId}/members`).get();
      expect(members.size).toBe(2); // owner + 1 davetli
    });
  },
);
