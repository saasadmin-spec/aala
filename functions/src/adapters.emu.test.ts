// Emulator gerektirir: `pnpm test:functions-emu` (Firestore + Auth emulator).
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { adminClaimsStore, adminTenantStore, adminUserFlagStore } from './adapters';
import { createTenantCore } from './core/createTenant';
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
  },
);
