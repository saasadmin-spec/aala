/**
 * Web veri katmanı gerçek kurallarla emülatörde: çevrimdışı kayıt/birleşme ve günlük bütçe (Faz 04).
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  setDoc,
  waitForPendingWrites,
  type Firestore,
} from 'firebase/firestore';
import {
  addDays,
  buildSummary,
  createAnimal,
  defaultSettings,
  SummarySchema,
  todayIstanbul,
  viewSummary,
  planRecord,
  emptyFieldInput,
  emptyTransaction,
  planFieldRecord,
  planLeasePayment,
  planLeaseSave,
  planParcelSave,
  planSeasonSave,
  toFieldEvent,
  type Task,
  planTransaction,
  planVoidTransaction,
  toTransaction,
  type AnimalIdentity,
  type DomainEvent,
  type RecentEvent,
} from '@suru/domain';
import { applyOps } from '../../apps/web/src/data/applyOps';
import { runDailyMaintenance } from '../../apps/web/src/data/dailyMaintenance';
import { animalEvents, eventsByType } from '../../apps/web/src/data/queries';
import { createRecordService, type EventDraft } from '../../apps/web/src/data/records';
import { getCounts, resetCounts } from '../../apps/web/src/firebase/readCounter';

const T = 'veri';
const NOW = new Date('2026-10-15T05:00:00Z');
const TODAY = todayIstanbul(NOW);
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-suru',
    firestore: { rules: readFileSync('../../firestore.rules', 'utf8') },
  });
});
afterAll(async () => env?.cleanup());

const client = (uid: string) =>
  env.authenticatedContext(uid, { t: { [T]: 'worker' } }).firestore() as unknown as Firestore;

const animalId = (i: number) => `a${i}`;
const identity = (i: number): AnimalIdentity => ({
  id: animalId(i),
  earTag: `TR34010800${String(i).padStart(4, '0')}`,
  shortTag: String(i).padStart(4, '0'),
  name: `Hayvan${i}`,
  aliases: [],
  sex: 'female',
  birthDate: '2022-01-01',
  active: true,
});
const calved: RecentEvent = { id: 'c0', type: 'calving', date: addDays(TODAY, -90) };

/** 20 başlık sürü; özet boş hayvan durumuyla kurulur, ilk bakım görevleri üretir. */
async function seed() {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    const clock = { settings: defaultSettings, today: TODAY, now: NOW.toISOString() };
    await setDoc(doc(db, `tenants/${T}`), { settings: {}, modules: { crop: false } });
    const animals = [];
    for (let i = 1; i <= 20; i++) {
      const { ops } = createAnimal(identity(i), clock);
      const stored = ops[0];
      if (stored?.op !== 'set') throw new Error('hayvan yok');
      const data = { ...stored.data, stage: 'lactating_cow', repro: 'eligible' };
      await setDoc(doc(db, `tenants/${T}/${stored.path}`), {
        ...data,
        recent: { c0: { type: calved.type, date: calved.date } },
        tasks: {},
      });
      animals.push({ ...data, recent: [calved] });
    }
    await setDoc(
      doc(db, `tenants/${T}/summary/current`),
      buildSummary({
        animals: animals as never,
        tasks: [],
        version: 1,
        updatedAt: '2026-10-14T08:00:00+03:00',
      }),
    );
  });
}

const draft = (type: string, i: number, payload: object = {}): EventDraft =>
  ({ type, date: TODAY, animalIds: [animalId(i)], payload, source: 'manual' }) as EventDraft;
const service = (db: Firestore, uid: string) =>
  createRecordService({ db, tenantId: T, userId: uid, now: () => NOW });
const summaryOf = async (db: Firestore) =>
  SummarySchema.parse((await getDoc(doc(db, `tenants/${T}/summary/current`))).data());

beforeEach(seed);

describe('çevrimdışı kayıt ve senkron', () => {
  it('iki cihazın çevrimdışı kayıtları reddedilmeden birleşir', async () => {
    const [a, b] = [client('u1'), client('u2')];
    await disableNetwork(a);
    await disableNetwork(b);
    const fromA = await service(a, 'u1').commitRecord([draft('heat_observed', 1)]);
    const fromB = await service(b, 'u2').commitRecord([draft('insemination', 1)]);

    await enableNetwork(a);
    await fromA.server;
    await enableNetwork(b);
    await fromB.server;
    await waitForPendingWrites(b);

    const events = await getDocs(collection(a, `tenants/${T}/events`));
    expect(events.size).toBe(2);
    const animal = (await getDoc(doc(a, `tenants/${T}/animals/a1`))).data()!;
    expect(Object.keys(animal.recent).sort()).toEqual(
      ['c0', ...fromA.eventIds, ...fromB.eventIds].sort(),
    );
  });

  it('kayıt → özet; iptal geri alır', async () => {
    const db = client('u1');
    const records = service(db, 'u1');
    const made = await records.commitRecord([draft('insemination', 2)]);
    await made.server;
    let summary = await summaryOf(db);
    expect(summary.animals.a2?.repro).toBe('inseminated');
    expect(summary.version).toBe(2);
    const undone = await records.voidEvent(made.eventIds[0]!);
    await undone.server;
    summary = await summaryOf(db);
    expect(summary.animals.a2?.repro).not.toBe('inseminated');
  });

  it('işçinin doğum kaydı buzağıyı oluşturur', async () => {
    const db = client('u1');
    const made = await service(db, 'u1').commitRecord([
      draft('calving', 3, { calves: [{ sex: 'female', tempId: 'g1', stillborn: false }] }),
    ]);
    await made.server;
    const view = viewSummary(await summaryOf(db), TODAY);
    expect(view.animals).toHaveLength(21);
  });
});

// SDK, onayı kaybolan batch'i aynen yineler; aynı planı ikinci kez yazmak bunu taklit eder (K028).
describe('ekipman (Faz 11)', () => {
  it('yönetici plan ekler; işçinin "Yapıldı"sı bakım kaydı yazar ve sonraki görevi açar', async () => {
    const boss = env
      .authenticatedContext('u9', { t: { [T]: 'manager' } })
      .firestore() as unknown as Firestore;
    const manage = service(boss, 'u9');
    const saved = await manage.saveEquipment(undefined, {
      id: 'eq1',
      type: 'mixer_wagon',
      name: 'Karma',
      aliases: [],
      active: true,
      maintenancePlans: [
        { id: 'oil', title: 'Yağlama', intervalDays: 30, lastDoneDate: addDays(TODAY, -10) },
      ],
    });
    await saved.server;
    const [first] = saved.record.tasks;

    const db = client('u1');
    const done = await service(db, 'u1').actOnTask(first!.id, { type: 'done' });
    await done.server;

    const open = Object.values((await summaryOf(db)).tasks).filter((t) => t.equipmentId === 'eq1');
    expect(open).toMatchObject([{ dueDate: addDays(TODAY, 30) }]);
    const stored = (await getDoc(doc(db, `tenants/${T}/equipment/eq1`))).data();
    expect(Object.values(stored!.recent)).toMatchObject([{ type: 'maintenance_done' }]);
  });
});

describe('yinelenen batch', () => {
  const clock = { settings: defaultSettings, today: TODAY, now: NOW.toISOString(), userId: 'u1' };
  const milk = (id: string, createdBy = 'u1'): DomainEvent =>
    ({
      id,
      type: 'herd_milk_total',
      date: TODAY,
      payload: { liters: 100, milking: 'morning' },
      source: 'manual',
      createdBy,
      createdAt: NOW.toISOString(),
    }) as DomainEvent;
  const context = (userId = 'u1') => ({ ...clock, userId, animals: new Map() });
  /** Sayaçları işçi okuyamaz; denetim kurallar kapalı yapılır. */
  async function server() {
    let state = { version: 0, liters: 0 };
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore;
      const summary = (await getDoc(doc(db, `tenants/${T}/summary/current`))).data()!;
      const stats = (await getDoc(doc(db, `tenants/${T}/stats/${TODAY.slice(0, 7)}`))).data();
      state = { version: summary.version, liters: stats?.herdMilkLiters ?? 0 };
    });
    return state;
  }
  const batchOf = (event: DomainEvent) => [
    ...planRecord(context(event.createdBy), [event]).ops,
    {
      op: 'update' as const,
      path: 'summary/current',
      fields: [{ field: ['version'], increment: 1 }],
    },
  ];

  it('yeni olay: kopya hata vermez, sayaç ve sürüm bir kez artar', async () => {
    const db = client('u1');
    const ops = batchOf(milk('e1'));
    await applyOps(db, T, ops);
    const once = await server();
    await expect(applyOps(db, T, ops)).resolves.toBeUndefined();
    expect(await server()).toEqual(once);
    expect(once.liters).toBe(100);
  });

  it('geri alma: kopya hata vermez; başkasının geri alması hata verir', async () => {
    const [a, b] = [client('u1'), client('u2')];
    const event = milk('e2');
    await applyOps(a, T, batchOf(event));
    const undo = planRecord(context('u1'), [], [event]).ops;
    await applyOps(a, T, undo);
    const once = await server();
    await expect(applyOps(a, T, undo)).resolves.toBeUndefined();
    await expect(applyOps(b, T, planRecord(context('u2'), [], [event]).ops)).rejects.toMatchObject({
      code: 'permission-denied',
    });
    expect(await server()).toEqual(once);
  });

  it('gerçek ret hata olarak kalır', async () => {
    const vet = env
      .authenticatedContext('v1', { t: { [T]: 'vet' } })
      .firestore() as unknown as Firestore;
    await expect(applyOps(vet, T, batchOf(milk('e3', 'v1')))).rejects.toMatchObject({
      code: 'permission-denied',
    });
  });

  it('üye olmayan doğrulama okuması yapamaz ve reddi alır', async () => {
    const ops = batchOf(milk('e4'));
    await applyOps(client('u1'), T, ops);
    const stranger = env
      .authenticatedContext('x', { t: { baska: 'owner' } })
      .firestore() as unknown as Firestore;
    await expect(getDoc(doc(stranger, `tenants/${T}/events/e4`))).rejects.toMatchObject({
      code: 'permission-denied',
    });
    await expect(applyOps(stranger, T, ops)).rejects.toMatchObject({ code: 'permission-denied' });
  });

  it('olaysız batch iki kez kabul edilir ve veri aynı kalır', async () => {
    const db = client('u1');
    const ops = [{ op: 'set' as const, path: 'rawInputs/r1', data: { transcript: 'x' } }];
    await applyOps(db, T, ops);
    await applyOps(db, T, ops);
    expect((await getDoc(doc(db, `tenants/${T}/rawInputs/r1`))).data()).toEqual({
      transcript: 'x',
    });
  });
});

describe('günlük bütçe (20 baş)', () => {
  it('10 kayıt, 15 açılış, 3 rapor: < 400 okuma, < 80 yazma', async () => {
    // Dünkü bakım: görevler oluşmuş olsun.
    const yesterday = new Date(NOW.getTime() - 86_400_000);
    await runDailyMaintenance({
      db: client('u1'),
      tenantId: T,
      canWrite: true,
      now: () => yesterday,
    });
    resetCounts();

    const db = client('u1');
    const at = { db, tenantId: T, canWrite: true, now: () => NOW };
    expect(await runDailyMaintenance(at)).toBe(true);
    const maintenance = getCounts();

    const records = service(db, 'u1');
    const liters = (n: number) => ({
      measurements: Array.from({ length: n }, (_, i) => ({
        animalId: animalId(i + 1),
        liters: 12,
      })),
    });
    const day: EventDraft[] = [
      { ...draft('milk_session', 1, liters(8)), animalIds: undefined },
      { ...draft('milk_session', 1, liters(8)), animalIds: undefined },
      draft('heat_observed', 4),
      draft('heat_observed', 5),
      draft('insemination', 6),
      draft('insemination', 7),
      draft('treatment', 8, { complaint: 'mastitis', byVet: true }),
      draft('weight', 9, { kg: 550 }),
      draft('note', 10, { text: 'x' }),
      draft('calving', 11, { calves: [{ sex: 'female', tempId: 'g2', stillborn: false }] }),
    ];
    for (const d of day) await (await records.commitRecord([d])).server;
    await animalEvents(db, T, 'a6');
    await eventsByType(db, T, 'insemination');
    await eventsByType(db, T, 'calving');

    // Ana ekran açılışı: özet, işletme ve kullanıcı dokümanı (sayaç dışı, burada eklenir).
    const appOpenReads = 15 * 3;
    const { reads, writes } = getCounts();
    console.log(
      `bütçe: okuma ${reads + appOpenReads} (bakım ${maintenance.reads}), yazma ${writes} (bakım ${maintenance.writes})`,
    );
    expect(reads + appOpenReads).toBeLessThan(400);
    expect(writes).toBeLessThan(80);
  });
});

describe('gelir/gider batch’i (Faz 12)', () => {
  it('yem alımı ve iptali kurallardan tek batch olarak geçer', async () => {
    const db = env
      .authenticatedContext('patron', { t: { [T]: 'owner' } })
      .firestore() as unknown as Firestore;
    await setDoc(doc(db, `tenants/${T}/feedItems/tmr`), { purchases: {} });
    const input = toTransaction(
      {
        ...emptyTransaction(TODAY),
        category: 'feed',
        amount: '10000',
        feedItemId: 'tmr',
        feedKg: '1000',
      },
      { id: 'gider1', createdBy: 'patron', createdAt: `${TODAY}T10:00:00+03:00`, source: 'manual' },
    )!;
    const { transaction, ops } = planTransaction(input, {
      feed: { id: 'tmr', name: 'TMR' },
      eventId: 'alim1',
      priceId: 'fiyat1',
    });
    await applyOps(db, T, ops);
    const month = `tenants/${T}/financeStats/${TODAY.slice(0, 7)}`;
    expect((await getDoc(doc(db, month))).data()).toMatchObject({ expense: 10000 });
    await applyOps(
      db,
      T,
      planVoidTransaction(transaction, {
        voidedBy: 'patron',
        voidedAt: `${TODAY}T11:00:00+03:00`,
      }),
    );
    expect((await getDoc(doc(db, month))).data()).toMatchObject({ expense: 0 });
    expect((await getDoc(doc(db, `tenants/${T}/feedItems/tmr`))).data()?.purchases).toEqual({});
  });
});

describe('tarla batch’leri (Faz 13)', () => {
  const as = (uid: string, role: string) =>
    env.authenticatedContext(uid, { t: { [T]: role } }).firestore() as unknown as Firestore;
  const now = `${TODAY}T10:00:00+03:00`;
  const parcel = {
    id: 'tarla1',
    name: 'Kuzey',
    aliases: [],
    areaDecare: 20,
    ownership: 'leased' as const,
    boundary: [
      { lat: 39, lng: 32 },
      { lat: 39, lng: 32.001 },
      { lat: 39.001, lng: 32.001 },
    ],
    active: true,
  };
  const season = {
    id: 'sezon1',
    parcelId: 'tarla1',
    year: Number(TODAY.slice(0, 4)),
    crop: 'silage_corn',
    sowingDate: TODAY,
    areaDecare: 20,
    status: 'active' as const,
    plan: [{ id: 's', type: 'irrigation' as const, day: 3, title: 'Sulama' }],
  };

  it('parsel, sezon, kira ve çalışanın tarla kaydı kurallardan geçer', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, `tenants/${T}`), { settings: {}, modules: { crop: true } });
      await setDoc(doc(db, `tenants/${T}/summary/current`), { version: 0, animals: {}, tasks: {} });
      await setDoc(doc(db, `tenants/${T}/feedItems/silaj`), { purchases: {} });
    });
    const owner = as('patron', 'owner');
    await applyOps(owner, T, planParcelSave([], parcel, now).ops);
    await applyOps(owner, T, planSeasonSave(season, 'Kuzey', [], TODAY, now).ops);
    const lease = {
      id: 'kira1',
      parcelIds: ['tarla1'],
      lessor: 'Deneme',
      startDate: TODAY,
      endDate: TODAY,
      amount: 1000,
      currency: 'TRY' as const,
      unit: 'total' as const,
      payments: [{ dueDate: TODAY, amount: 1000 }],
    };
    await applyOps(owner, T, planLeaseSave(lease, 'Kuzey', [], now).ops);
    const tasks = async () =>
      (await getDocs(collection(owner, `tenants/${T}/tasks`))).docs.map((d) => d.data() as Task);
    const payment = toTransaction(
      { ...emptyTransaction(TODAY), category: 'rent', amount: '1000' },
      { id: 'odeme1', createdBy: 'patron', createdAt: now, source: 'manual' },
    )!;
    const open = (await tasks()).filter((t) => t.leaseId === 'kira1');
    await applyOps(owner, T, planLeasePayment(lease, 0, payment, 'Kuzey', open, now).ops);

    const event = toFieldEvent(
      {
        ...emptyFieldInput(TODAY),
        type: 'harvest',
        product: 'silaj',
        quantity: '2',
        unit: 'ton',
        feedItemId: 'silaj',
      },
      {
        eventId: 'hasat1',
        parcelId: 'tarla1',
        season,
        source: 'manual',
        createdBy: 'isci',
        createdAt: now,
      },
    )!;
    const worker = as('isci', 'worker');
    await applyOps(worker, T, planFieldRecord({ event, parcel, season, tasks: await tasks() }));
    expect((await getDoc(doc(owner, `tenants/${T}/feedItems/silaj`))).data()?.purchases).toEqual({
      hasat1: { date: TODAY, kg: 2000 },
    });
  });
});
