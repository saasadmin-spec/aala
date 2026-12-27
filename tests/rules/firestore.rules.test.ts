import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  increment,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ACTIONS,
  EVENT_TYPES,
  ROLES,
  VET_EVENT_TYPES,
  canWriteEventType,
  can,
  type Action,
  type EventType,
  type Role,
} from '@suru/domain';

const RULES = readFileSync('../../firestore.rules', 'utf8');
const A = 'tenantA'; // crop açık
const B = 'tenantB'; // crop açık, başka işletme
const C = 'tenantC'; // crop kapalı
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-suru', firestore: { rules: RULES } });
});
afterAll(async () => env?.cleanup());

const NOW = '2026-12-09T08:00:00+03:00';
const COLLECTIONS = [
  'animals',
  'events',
  'tasks',
  'equipment',
  'transactions',
  'financeStats',
  'feedItems',
  'prices',
  'protocols',
  'stats',
  'usage',
  'rawInputs',
  'drafts',
  'parcels',
  'leases',
  'seasons',
] as const;

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [t, crop] of [
      [A, true],
      [B, true],
      [C, false],
    ] as const) {
      await setDoc(doc(db, `tenants/${t}`), {
        modules: { livestock: true, crop },
        profile: {},
        features: {},
        settings: {},
        onboarding: {},
        plan: 'pilot',
        createdAt: NOW,
        createdBy: 'seed',
      });
      await setDoc(doc(db, `tenants/${t}/members/other`), { role: 'worker', joinedAt: NOW });
      await setDoc(doc(db, `tenants/${t}/summary/current`), { version: 5 });
      for (const c of COLLECTIONS)
        await setDoc(doc(db, `tenants/${t}/${c}/x1`), { a: 1, type: 'note' });
    }
    await setDoc(doc(db, 'users/u1'), { ownedTenantCount: 1, createdAt: NOW });
    await setDoc(doc(db, 'users/u2'), { ownedTenantCount: 1, createdAt: NOW });
  });
});

const as = (role: Role | null, tenant = A, uid = 'u1') =>
  env.authenticatedContext(uid, role ? { t: { [tenant]: role } } : {}).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const ok = (p: Promise<unknown>, expected: boolean) =>
  expected ? assertSucceeds(p) : assertFails(p);
const ev = (type: string, extra: Record<string, unknown> = {}, id = 'e1') => ({
  id,
  source: 'manual',
  type,
  date: '2026-12-09',
  createdBy: 'u1',
  createdAt: NOW,
  payload: {},
  ...extra,
});

const tx = (extra: Record<string, unknown> = {}) => ({
  id: 't1',
  date: '2026-12-09',
  direction: 'expense',
  category: 'energy',
  amount: 100,
  currency: 'TRY',
  source: 'manual',
  createdBy: 'u1',
  createdAt: NOW,
  ...extra,
});

// ── Rol matrisi: her (rol × işlem) hücresi `PERMISSIONS` ile eşleşir ─────────────────────
const PROBES: Record<Action, (db: ReturnType<typeof as>) => Promise<unknown>> = {
  'tenant.read': (db) => getDoc(doc(db, `tenants/${A}`)),
  'tenant.update': (db) => updateDoc(doc(db, `tenants/${A}`), { profile: { farmName: 'Yeni' } }),
  'members.read': (db) => getDoc(doc(db, `tenants/${A}/members/other`)),
  'members.write': (db) => updateDoc(doc(db, `tenants/${A}/members/other`), { role: 'manager' }),
  'invites.manage': (db) => getDoc(doc(db, `tenants/${A}/invites/inv1`)),
  'event.write': (db) => setDoc(doc(db, `tenants/${A}/events/e1`), ev('note')),
  'animal.createDelete': (db) => setDoc(doc(db, `tenants/${A}/animals/a1`), { name: 'x' }),
  'equipment.createDelete': (db) => setDoc(doc(db, `tenants/${A}/equipment/q1`), { name: 'x' }),
  'parcel.write': (db) => setDoc(doc(db, `tenants/${A}/parcels/p1`), { name: 'x' }),
  'finance.read': (db) => getDoc(doc(db, `tenants/${A}/transactions/x1`)),
  'finance.write': (db) => setDoc(doc(db, `tenants/${A}/transactions/t1`), tx()),
  'feed.write': (db) => setDoc(doc(db, `tenants/${A}/feedItems/f1`), { name: 'x' }),
  'protocol.write': (db) => setDoc(doc(db, `tenants/${A}/protocols/p1`), { name: 'x' }),
  'reports.read': (db) => getDoc(doc(db, `tenants/${A}/stats/x1`)),
};

describe('rol matrisi (PERMISSIONS ile birebir)', () => {
  for (const action of ACTIONS) {
    for (const role of ROLES) {
      it(`${role} × ${action} → ${can(role, action) ? 'izin' : 'red'}`, async () => {
        await ok(PROBES[action](as(role)), can(role, action));
      });
    }
  }
  it('her işlem için bir sınama tanımlı', () => {
    expect(Object.keys(PROBES).sort()).toEqual([...ACTIONS].sort());
  });
});

describe('kiracı izolasyonu', () => {
  it("A işletmesinin owner'ı B'nin hiçbir koleksiyonunu okuyamaz/yazamaz", async () => {
    const db = as('owner', A);
    await assertFails(getDoc(doc(db, `tenants/${B}`)));
    await assertFails(getDoc(doc(db, `tenants/${B}/members/other`)));
    await assertFails(getDoc(doc(db, `tenants/${B}/summary/current`)));
    for (const c of COLLECTIONS) {
      await assertFails(getDoc(doc(db, `tenants/${B}/${c}/x1`)));
      await assertFails(setDoc(doc(db, `tenants/${B}/${c}/new1`), ev('note')));
    }
    await assertFails(updateDoc(doc(db, `tenants/${B}`), { profile: {} }));
    await assertFails(
      setDoc(doc(db, `tenants/${B}/members/evil`), { role: 'owner', joinedAt: NOW }),
    );
    await assertFails(updateDoc(doc(db, `tenants/${B}/members/other`), { role: 'manager' }));
    await assertFails(getDoc(doc(db, `tenants/${B}/invites/inv1`)));
    await assertFails(deleteDoc(doc(db, `tenants/${B}/invites/inv1`)));
  });
  it('kimliksiz kullanıcı hiçbir şeye erişemez', async () => {
    const db = anon();
    await assertFails(getDoc(doc(db, `tenants/${A}`)));
    await assertFails(getDoc(doc(db, 'users/u1')));
    for (const c of COLLECTIONS) {
      await assertFails(getDoc(doc(db, `tenants/${A}/${c}/x1`)));
      await assertFails(setDoc(doc(db, `tenants/${A}/${c}/new1`), ev('note')));
    }
  });
  it('giriş yapmış ama üye olmayan kullanıcı okuyamaz; geçersiz claim değeri işe yaramaz', async () => {
    await assertFails(getDoc(doc(as(null), `tenants/${A}/summary/current`)));
    const db = env.authenticatedContext('u1', { t: { [A]: 'superadmin' } }).firestore();
    await assertFails(getDoc(doc(db, `tenants/${A}`)));
    const db2 = env.authenticatedContext('u1', { t: 'owner' }).firestore();
    await assertFails(getDoc(doc(db2, `tenants/${A}`)));
  });
  it('tanımsız koleksiyonlar kapalı', async () => {
    await assertFails(getDoc(doc(as('owner'), `tenants/${A}/gizli/x1`)));
    await assertFails(setDoc(doc(as('owner'), 'config/x'), { a: 1 }));
  });
});

describe('tenant dokümanı', () => {
  it('istemci oluşturamaz ve silemez (callable ile)', async () => {
    await assertFails(
      setDoc(doc(as('owner', 'yeni'), 'tenants/yeni'), { modules: {}, plan: 'pilot' }),
    );
    await assertFails(deleteDoc(doc(as('owner'), `tenants/${A}`)));
  });
  it('owner profil/modül/ayar günceller; plan ve createdAt değiştirilemez', async () => {
    const db = as('owner');
    await assertSucceeds(
      updateDoc(doc(db, `tenants/${A}`), { modules: { livestock: true, crop: false } }),
    );
    await assertSucceeds(
      updateDoc(doc(db, `tenants/${A}`), { settings: { x: 1 }, features: {}, onboarding: {} }),
    );
    await assertFails(updateDoc(doc(db, `tenants/${A}`), { plan: 'paid' }));
    await assertFails(updateDoc(doc(db, `tenants/${A}`), { createdAt: NOW, createdBy: 'u1' }));
  });
});

describe('üyeler', () => {
  it('owner başkasının rolünü değiştirir ve kaldırır', async () => {
    const db = as('owner');
    await assertSucceeds(updateDoc(doc(db, `tenants/${A}/members/other`), { role: 'manager' }));
    await assertSucceeds(deleteDoc(doc(db, `tenants/${A}/members/other`)));
  });
  it('owner kendi üyeliğini değiştiremez ya da silemez', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), `tenants/${A}/members/u1`), { role: 'owner', joinedAt: NOW }),
    );
    const db = as('owner');
    await assertFails(updateDoc(doc(db, `tenants/${A}/members/u1`), { role: 'worker' }));
    await assertFails(deleteDoc(doc(db, `tenants/${A}/members/u1`)));
  });
  it('istemci üyelik oluşturamaz (yalnızca acceptInvite): owner dahil, kendini de ekleyemez', async () => {
    const db = as('owner');
    await assertFails(
      setDoc(doc(db, `tenants/${A}/members/n1`), { role: 'worker', joinedAt: NOW }),
    );
    await assertFails(setDoc(doc(db, `tenants/${A}/members/u1`), { role: 'owner', joinedAt: NOW }));
    // üyesi olmayan biri, ya da üye ama owner olmayan biri de ekleyemez
    await assertFails(
      setDoc(doc(as(null, A, 'u9'), `tenants/${A}/members/u9`), { role: 'owner', joinedAt: NOW }),
    );
    await assertFails(
      setDoc(doc(as('manager'), `tenants/${A}/members/u1`), { role: 'owner', joinedAt: NOW }),
    );
  });
  it('rol dışındaki alanlar ve geçersiz rol güncellenemez', async () => {
    const db = as('owner');
    await assertFails(updateDoc(doc(db, `tenants/${A}/members/other`), { role: 'root' }));
    await assertFails(updateDoc(doc(db, `tenants/${A}/members/other`), { isAdmin: true }));
    await assertFails(
      updateDoc(doc(db, `tenants/${A}/members/other`), { joinedAt: '2027-01-01T08:00:00+03:00' }),
    );
    await assertFails(updateDoc(doc(db, `tenants/${A}/members/other`), { invitedBy: 'u1' }));
  });
  it('owner olmayan üyeler rolleri değiştiremez ya da üye çıkaramaz', async () => {
    for (const role of ['manager', 'worker', 'vet', 'advisor'] as const) {
      const db = as(role);
      await assertFails(updateDoc(doc(db, `tenants/${A}/members/other`), { role: 'owner' }));
      await assertFails(deleteDoc(doc(db, `tenants/${A}/members/other`)));
    }
  });
});

describe('ekipman güncelleme', () => {
  const ref = (role: Role) => doc(as(role), `tenants/${A}/equipment/x1`);
  it('işçi yalnızca kayıt alanlarını yazar; planı ve adı yönetim değiştirir', async () => {
    await assertSucceeds(updateDoc(ref('worker'), { 'recent.e1': 1, 'tasks.t1': 1, hourMeter: 2 }));
    await assertFails(updateDoc(ref('worker'), { maintenancePlans: [] }));
    await assertFails(updateDoc(ref('worker'), { name: 'başka', 'tasks.t1': 2 }));
    await assertSucceeds(updateDoc(ref('manager'), { maintenancePlans: [], name: 'yeni' }));
  });
  it('veteriner yalnızca görev alanını yazar; danışman ve dışarıdaki hiçbir şeyi', async () => {
    await assertSucceeds(updateDoc(ref('vet'), { 'tasks.t1': 1 }));
    await assertFails(updateDoc(ref('vet'), { hourMeter: 2 }));
    await assertFails(updateDoc(ref('advisor'), { 'tasks.t1': 3 }));
    const outsider = doc(as('owner', B), `tenants/${A}/equipment/x1`);
    await assertFails(updateDoc(outsider, { 'tasks.t1': 3 }));
  });
});

describe('davetler', () => {
  beforeEach(() =>
    env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), `tenants/${A}/invites/inv1`), {
        role: 'vet',
        createdBy: 'u1',
        createdAt: NOW,
        expiresAt: '2026-12-16T08:00:00+03:00',
      }),
    ),
  );
  it('owner listeler ve iptal eder (siler)', async () => {
    const db = as('owner');
    await assertSucceeds(getDoc(doc(db, `tenants/${A}/invites/inv1`)));
    await assertSucceeds(deleteDoc(doc(db, `tenants/${A}/invites/inv1`)));
  });
  it('hiç kimse istemciden davet oluşturamaz ya da değiştiremez (owner dahil)', async () => {
    const db = as('owner');
    const body = { role: 'owner', createdBy: 'u1', createdAt: NOW, expiresAt: NOW };
    await assertFails(setDoc(doc(db, `tenants/${A}/invites/inv2`), body));
    await assertFails(updateDoc(doc(db, `tenants/${A}/invites/inv1`), { role: 'owner' }));
  });
  it('owner olmayan üyeler okuyamaz, silemez', async () => {
    for (const role of ['manager', 'worker', 'vet', 'advisor'] as const) {
      const db = as(role);
      await assertFails(getDoc(doc(db, `tenants/${A}/invites/inv1`)));
      await assertFails(deleteDoc(doc(db, `tenants/${A}/invites/inv1`)));
    }
  });
  it('üye olmayan ve kimliksiz kullanıcı hiçbir şey yapamaz', async () => {
    for (const db of [as(null), anon()]) {
      await assertFails(getDoc(doc(db, `tenants/${A}/invites/inv1`)));
      await assertFails(deleteDoc(doc(db, `tenants/${A}/invites/inv1`)));
      await assertFails(
        setDoc(doc(db, `tenants/${A}/invites/inv9`), { role: 'vet', createdBy: 'x' }),
      );
    }
  });
});

describe('özet (sürüm tam bir artar)', () => {
  const path = `tenants/${A}/summary/current`;
  it('yalnızca +1 kabul; eşit, atlayan ve geri giden red', async () => {
    const db = as('worker');
    await assertFails(updateDoc(doc(db, path), { version: 5 }));
    await assertFails(updateDoc(doc(db, path), { version: 9 }));
    await assertFails(updateDoc(doc(db, path), { version: 3 }));
    await assertSucceeds(updateDoc(doc(db, path), { version: 6 }));
  });
  it('increment(1) sunucuda uygulanır: eski önbellekli istemci de geçer', async () => {
    await assertSucceeds(updateDoc(doc(as('worker'), path), { version: increment(1) }));
    await assertSucceeds(updateDoc(doc(as('worker'), path), { version: increment(1) }));
  });
  it('sürüm sayı olmalı; yalnızca "current" dokümanı yazılabilir; silinemez', async () => {
    const db = as('manager');
    await assertFails(updateDoc(doc(db, path), { version: '7' }));
    await assertFails(setDoc(doc(db, `tenants/${A}/summary/other`), { version: 1 }));
    await assertFails(deleteDoc(doc(db, path)));
  });
});

describe('olaylar', () => {
  it('her rol × her olay türü: canWriteEventType ile aynı (crop türleri crop açık A işletmesinde)', async () => {
    const all: EventType[] = [
      ...EVENT_TYPES.livestock,
      ...EVENT_TYPES.equipment,
      ...EVENT_TYPES.feed,
      ...EVENT_TYPES.crop,
    ];
    let i = 0;
    for (const role of ROLES) {
      for (const type of all) {
        const id = `ev${i++}`;
        await ok(
          setDoc(doc(as(role), `tenants/${A}/events/${id}`), ev(type, {}, id)),
          canWriteEventType(role, type),
        );
      }
    }
  });
  it('vet yalnızca VET_EVENT_TYPES yazar (liste kural dosyasıyla aynı)', () => {
    const m = RULES.match(/function vetEventTypes\(\) \{\s*return \[([^\]]+)\]/);
    const fromRules = m?.[1]
      ?.split(',')
      .map((s) => s.trim().replace(/'/g, ''))
      .sort();
    expect(fromRules).toEqual([...VET_EVENT_TYPES].sort());
  });
  it('crop olay türleri listesi kural dosyasıyla aynı', () => {
    const m = RULES.match(/function cropEventTypes\(\) \{\s*return \[([^\]]+)\]/);
    const fromRules = m?.[1]
      ?.split(',')
      .map((s) => s.trim().replace(/'/g, ''))
      .sort();
    expect(fromRules).toEqual([...EVENT_TYPES.crop].sort());
  });
  it('crop: false iken crop olayları reddedilir, diğerleri kabul (C işletmesi)', async () => {
    const db = as('owner', C);
    for (const type of EVENT_TYPES.crop)
      await assertFails(
        setDoc(doc(db, `tenants/${C}/events/c-${type}`), ev(type, {}, `c-${type}`)),
      );
    await assertSucceeds(setDoc(doc(db, `tenants/${C}/events/ok1`), ev('calving', {}, 'ok1')));
  });
  it('createdBy başkası adına yazılamaz', async () => {
    await assertFails(
      setDoc(
        doc(as('worker'), `tenants/${A}/events/e9`),
        ev('note', { createdBy: 'baskasi' }, 'e9'),
      ),
    );
  });
  it('olay silinemez; yalnızca iptal alanları eklenebilir', async () => {
    const db = as('owner');
    const ref = doc(db, `tenants/${A}/events/x1`);
    await assertFails(deleteDoc(ref));
    await assertFails(updateDoc(ref, { payload: { liters: 99 } }));
    await assertFails(updateDoc(ref, { voidedAt: NOW, date: '2020-01-01' }));
    await assertSucceeds(updateDoc(ref, { voidedAt: NOW, voidedBy: 'u1' }));
  });
  it('advisor olay yazamaz ve iptal edemez', async () => {
    await assertFails(
      updateDoc(doc(as('advisor'), `tenants/${A}/events/x1`), { voidedAt: NOW, voidedBy: 'u1' }),
    );
  });
});

describe('olay şekli', () => {
  const put = (id: string, data: Record<string, unknown>) =>
    setDoc(doc(as('worker'), `tenants/${A}/events/${id}`), data);
  it('zorunlu alan, tarih biçimi, tür, kaynak, kimlik ve fazla alan denetlenir', async () => {
    const base = ev('note', {}, 's1');
    const noSource: Record<string, unknown> = { ...base };
    delete noSource.source;
    await assertFails(put('s1', noSource));
    for (const bad of [
      { date: '09.12.2026' },
      { date: '2026-13-01' },
      { type: 'uydurma' },
      { source: 'bot' },
      { id: 'baska' },
      { voidedAt: NOW, voidedBy: 'u1' },
      { extra: 1 },
      { payload: 'x' },
    ])
      await assertFails(put('s1', { ...base, ...bad }));
    await assertSucceeds(put('s1', { ...base, time: '07:30', animalIds: ['a1'] }));
  });
  it('tür listesi kural dosyasıyla aynı', () => {
    const m = RULES.match(/function eventTypes\(\) \{\s*return \[([^\]]+)\]/);
    const fromRules = m?.[1]
      ?.split(',')
      .map((s) => s.trim().replace(/'/g, ''))
      .sort();
    expect(fromRules).toEqual(Object.values(EVENT_TYPES).flat().sort());
  });
  it('iptal yalnızca bir kez ve iptal edenin adıyla', async () => {
    const ref = doc(as('worker'), `tenants/${A}/events/x1`);
    await assertFails(updateDoc(ref, { voidedAt: NOW, voidedBy: 'baskasi' }));
    await assertSucceeds(updateDoc(ref, { voidedAt: NOW, voidedBy: 'u1' }));
    await assertFails(updateDoc(ref, { voidedAt: NOW, voidedBy: 'u1' }));
  });
});

describe('buzağı oluşturma', () => {
  const calf = { createdByEventId: 'dogum1', shortTag: '0001' };
  const birth = (type: string) => ev(type, {}, 'dogum1');
  it('işçi ve vet dışı roller: doğum kaydıyla aynı batch içinde oluşturur', async () => {
    const db = as('worker');
    const batch = writeBatch(db);
    batch.set(doc(db, `tenants/${A}/events/dogum1`), birth('calving'));
    batch.set(doc(db, `tenants/${A}/animals/calf1`), calf);
    await assertSucceeds(batch.commit());
  });
  it('doğum olmayan ya da eski bir olayla oluşturamaz', async () => {
    const db = as('worker');
    await assertFails(setDoc(doc(db, `tenants/${A}/animals/calf1`), calf));
    const wrong = writeBatch(db);
    wrong.set(doc(db, `tenants/${A}/events/dogum1`), birth('note'));
    wrong.set(doc(db, `tenants/${A}/animals/calf1`), calf);
    await assertFails(wrong.commit());
    await assertSucceeds(setDoc(doc(db, `tenants/${A}/events/dogum1`), birth('calving')));
    await assertFails(setDoc(doc(db, `tenants/${A}/animals/calf2`), calf));
  });
  it('başka işletmede ve advisor olarak oluşturamaz', async () => {
    for (const [role, tenant] of [
      ['advisor', A],
      ['worker', B],
    ] as const) {
      const db = as(role, A);
      const batch = writeBatch(db);
      batch.set(doc(db, `tenants/${tenant}/events/dogum1`), birth('calving'));
      batch.set(doc(db, `tenants/${tenant}/animals/calf1`), calf);
      await assertFails(batch.commit());
    }
  });
});

describe('finans', () => {
  it('worker ve vet finansı okuyamaz; advisor okur ama yazamaz', async () => {
    for (const role of ['worker', 'vet'] as const)
      await assertFails(getDoc(doc(as(role), `tenants/${A}/transactions/x1`)));
    await assertSucceeds(getDoc(doc(as('advisor'), `tenants/${A}/transactions/x1`)));
    await assertFails(setDoc(doc(as('advisor'), `tenants/${A}/transactions/n1`), { amount: 5 }));
  });
  it('fiyat: sahip ekler ve iptal eder; kimse değiştiremez ya da silemez, işçi göremez', async () => {
    const price = {
      kind: 'milk_sale',
      unit: 'l',
      unitPrice: 20,
      validFrom: '2026-12-01',
      createdBy: 'u1',
      createdAt: NOW,
    };
    const ref = (role: Role, id = 'p1', tenant = A) =>
      doc(as(role), `tenants/${tenant}/prices/${id}`);
    await assertFails(setDoc(ref('worker', 'w'), price));
    await assertFails(setDoc(ref('owner', 'b', B), price));
    await assertFails(setDoc(ref('owner', 'n'), { ...price, unitPrice: 0 }));
    await assertFails(setDoc(ref('owner', 'n'), { ...price, createdBy: 'baska' }));
    await assertSucceeds(setDoc(ref('owner'), price));
    await assertFails(getDoc(ref('worker')));
    await assertSucceeds(getDoc(ref('advisor')));
    await assertFails(updateDoc(ref('owner'), { unitPrice: 25 }));
    await assertFails(deleteDoc(ref('owner')));
    const voided = { voidedAt: NOW, voidedBy: 'u1' };
    await assertSucceeds(updateDoc(ref('owner'), voided));
    await assertFails(updateDoc(ref('owner'), voided));
  });
  it('kira sözleşmeleri finans gibi korunur', async () => {
    await assertFails(getDoc(doc(as('worker'), `tenants/${A}/leases/x1`)));
    await assertSucceeds(getDoc(doc(as('advisor'), `tenants/${A}/leases/x1`)));
  });
});

describe('bitkisel üretim modülü', () => {
  it('crop: false iken parsel/sezon/kira yazımı reddedilir, eski veri okunabilir', async () => {
    const db = as('owner', C);
    for (const c of ['parcels', 'seasons', 'leases']) {
      await assertFails(setDoc(doc(db, `tenants/${C}/${c}/n1`), { name: 'x' }));
      await assertFails(updateDoc(doc(db, `tenants/${C}/${c}/x1`), { a: 2 }));
      await assertSucceeds(getDoc(doc(db, `tenants/${C}/${c}/x1`)));
    }
  });
  it('crop: true iken owner/manager yazar, worker yazamaz', async () => {
    await assertSucceeds(setDoc(doc(as('manager'), `tenants/${A}/seasons/n1`), { name: 'x' }));
    await assertSucceeds(setDoc(doc(as('owner'), `tenants/${A}/leases/n1`), { name: 'x' }));
    await assertFails(setDoc(doc(as('worker'), `tenants/${A}/parcels/n1`), { name: 'x' }));
  });
  it('modül sonradan açılınca yazma başlar', async () => {
    await assertFails(setDoc(doc(as('owner', C), `tenants/${C}/parcels/n1`), { name: 'x' }));
    await assertSucceeds(
      updateDoc(doc(as('owner', C), `tenants/${C}`), { modules: { livestock: true, crop: true } }),
    );
    await assertSucceeds(setDoc(doc(as('owner', C), `tenants/${C}/parcels/n1`), { name: 'x' }));
  });
});

describe('diğer koleksiyonlar', () => {
  it('hayvan: worker günceller (olayla türetilmiş durum) ama ekleyip silemez', async () => {
    const db = as('worker');
    await assertSucceeds(updateDoc(doc(db, `tenants/${A}/animals/x1`), { stage: 'lactating_cow' }));
    await assertFails(deleteDoc(doc(db, `tenants/${A}/animals/x1`)));
  });
  it('görev: olay yazabilenler yazar, advisor yazamaz', async () => {
    await assertSucceeds(setDoc(doc(as('worker'), `tenants/${A}/tasks/n1`), { a: 1 }));
    await assertFails(setDoc(doc(as('advisor'), `tenants/${A}/tasks/n1`), { a: 1 }));
  });
  it('stats/usage: owner-manager okur; worker okuyamaz', async () => {
    for (const c of ['stats', 'usage']) {
      await assertSucceeds(getDoc(doc(as('manager'), `tenants/${A}/${c}/x1`)));
      await assertFails(getDoc(doc(as('worker'), `tenants/${A}/${c}/x1`)));
      await assertFails(getDoc(doc(as('advisor'), `tenants/${A}/${c}/x1`)));
    }
  });
  it('usage: sayacı istemci yazamaz (günlük sınır sıfırlanamaz)', async () => {
    for (const role of ['owner', 'worker'] as const)
      await assertFails(setDoc(doc(as(role), `tenants/${A}/usage/n1`), { voiceCalls: 0 }));
  });
  it('rawInputs: worker yazar/okur, advisor erişemez', async () => {
    await assertSucceeds(setDoc(doc(as('worker'), `tenants/${A}/rawInputs/n1`), { a: 1 }));
    await assertFails(getDoc(doc(as('advisor'), `tenants/${A}/rawInputs/x1`)));
  });
  it('yem: worker yazar, vet yazamaz; protokol: vet yazar, worker yazamaz', async () => {
    await assertSucceeds(setDoc(doc(as('worker'), `tenants/${A}/feedItems/n1`), { a: 1 }));
    await assertFails(setDoc(doc(as('vet'), `tenants/${A}/feedItems/n1`), { a: 1 }));
    await assertSucceeds(setDoc(doc(as('vet'), `tenants/${A}/protocols/n1`), { a: 1 }));
    await assertFails(setDoc(doc(as('worker'), `tenants/${A}/protocols/n1`), { a: 1 }));
  });
});

describe('kullanıcı profili', () => {
  it('kendi profilini okur, başkasınınkini okuyamaz', async () => {
    await assertSucceeds(getDoc(doc(as(null, A, 'u1'), 'users/u1')));
    await assertFails(getDoc(doc(as(null, A, 'u1'), 'users/u2')));
  });
  it('oluşturma ve silme kapalı (kota sayacı sıfırlanamaz)', async () => {
    await assertFails(setDoc(doc(as(null, A, 'u9'), 'users/u9'), { displayName: 'x' }));
    await assertFails(deleteDoc(doc(as(null, A, 'u1'), 'users/u1')));
  });
  it('yalnızca görünen ad, e-posta ve tercih edilen işletme güncellenir', async () => {
    const db = as('owner', A, 'u1');
    await assertSucceeds(updateDoc(doc(db, 'users/u1'), { displayName: 'Ayşe' }));
    await assertSucceeds(updateDoc(doc(db, 'users/u1'), { preferredTenantId: A }));
    await assertFails(updateDoc(doc(db, 'users/u1'), { ownedTenantCount: 0 }));
    await assertFails(updateDoc(doc(db, 'users/u1'), { claimsOverflow: false }));
    await assertFails(updateDoc(doc(as(null, A, 'u1'), 'users/u2'), { displayName: 'x' }));
  });
  it('üyesi olmadığı işletmeyi tercih edilen yapamaz', async () => {
    await assertFails(updateDoc(doc(as('owner', A, 'u1'), 'users/u1'), { preferredTenantId: B }));
  });
});

describe('fotoğraf taslakları', () => {
  const draft = (kind: string, uid = 'u1') => ({ id: 'n1', kind, createdBy: uid, lines: [] });
  const ref = (role: Role) => doc(as(role), `tenants/${A}/drafts/n1`);

  it('faturayı yalnızca owner/manager yazar ve okur', async () => {
    for (const role of ['worker', 'vet', 'advisor'] as const)
      await assertFails(setDoc(ref(role), draft('invoice')));
    await assertSucceeds(setDoc(ref('manager'), draft('invoice')));
    await assertSucceeds(getDoc(ref('owner')));
    for (const role of ['worker', 'vet', 'advisor'] as const) await assertFails(getDoc(ref(role)));
  });
  it('plakayı işçi yazar, danışman yazamaz; taslak değiştirilmez', async () => {
    await assertFails(setDoc(ref('advisor'), draft('equipment')));
    await assertSucceeds(setDoc(ref('worker'), draft('equipment')));
    await assertSucceeds(getDoc(ref('advisor')));
    await assertFails(updateDoc(ref('owner'), { brand: 'x' }));
  });
  it('başkası adına, bilinmeyen türle ya da başka kimlikle yazılamaz', async () => {
    await assertFails(setDoc(ref('owner'), draft('equipment', 'baskasi')));
    await assertFails(setDoc(ref('owner'), draft('other')));
    await assertFails(setDoc(ref('owner'), { ...draft('equipment', 'u1'), id: 'baska' }));
  });
});

describe('bildirim tercihi', () => {
  const push = { slot: '07:30', devices: { d1: { token: 't', updatedAt: NOW } } };
  const ref = (uid: string) => doc(as(null, A, uid), 'users/u1');
  beforeEach(() =>
    env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'users/u1'), { ownedTenantCount: 1, createdAt: NOW });
    }),
  );
  it('kişi yalnızca kendi tercihini yazar', async () => {
    await assertSucceeds(updateDoc(ref('u1'), { push }));
    await assertSucceeds(updateDoc(ref('u1'), { 'push.slot': 'off' }));
    await assertFails(updateDoc(ref('u2'), { push }));
    await assertFails(getDoc(ref('u2')));
  });
  it('geçersiz saat, fazla alan ve sunucu alanı reddedilir', async () => {
    await assertFails(updateDoc(ref('u1'), { push: { slot: '07:15' } }));
    await assertFails(updateDoc(ref('u1'), { push: { ...push, extra: 1 } }));
    await assertFails(updateDoc(ref('u1'), { lastDigestOn: '2026-12-09' }));
    const many = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`d${i}`, {}]));
    await assertFails(updateDoc(ref('u1'), { push: { devices: many } }));
  });
});

describe('gelir/gider ve finans özeti', () => {
  const ref = (role: Role) => doc(as(role), `tenants/${A}/transactions/t1`);
  it('geçerli kayıt yazılır; bozuk ya da başkası adına kayıt yazılamaz', async () => {
    await assertFails(setDoc(ref('owner'), tx({ amount: 0 })));
    await assertFails(setDoc(ref('owner'), tx({ createdBy: 'baska' })));
    await assertFails(setDoc(ref('owner'), tx({ gizli: 1 })));
    await assertSucceeds(setDoc(ref('owner'), tx()));
  });
  it('tutar değiştirilemez ve silinemez; bir kez iptal edilir', async () => {
    await assertSucceeds(setDoc(ref('manager'), tx()));
    await assertFails(updateDoc(ref('manager'), { amount: 5 }));
    await assertFails(deleteDoc(ref('manager')));
    await assertSucceeds(updateDoc(ref('manager'), { voidedAt: NOW, voidedBy: 'u1' }));
    await assertFails(updateDoc(ref('manager'), { voidedAt: NOW, voidedBy: 'u1' }));
  });
  it('financeStats: çalışan ve veteriner okuyamaz/yazamaz; danışman yalnızca okur', async () => {
    const at = (role: Role) => doc(as(role), `tenants/${A}/financeStats/x1`);
    for (const role of ['worker', 'vet'] as const) await assertFails(getDoc(at(role)));
    await assertSucceeds(getDoc(at('advisor')));
    await assertFails(setDoc(at('advisor'), { income: 1 }));
    await assertFails(setDoc(at('worker'), { income: 1 }));
    await assertSucceeds(setDoc(at('manager'), { income: increment(1) }, { merge: true }));
  });
});
