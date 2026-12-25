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
  type AnimalIdentity,
  type RecentEvent,
} from '@suru/domain';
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
