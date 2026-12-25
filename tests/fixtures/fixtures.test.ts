import { describe, expect, it } from 'vitest';
import {
  AnimalIdentitySchema,
  DomainEventSchema,
  FeedItemSchema,
  LeaseSchema,
  ParcelSchema,
  SeasonSchema,
  SummarySchema,
  TransactionSchema,
  addDays,
  buildAliasIndex,
  buildSummary,
  viewSummary,
  defaultSettings,
  deriveShortTag,
  diffDays,
  isEventOfType,
  resolveAnimalRef,
  type AnimalIdentity,
  type DomainEvent,
} from '@suru/domain';
import { toAnimal, type ExpectedState } from './builders';
import { herdEdge } from './herd-edge';
import { herdMixed } from './herd-mixed';
import { herdPilot } from './herd-pilot';

interface Fixture {
  today: string;
  animals: readonly AnimalIdentity[];
  events: readonly DomainEvent[];
  expected: Record<string, ExpectedState>;
}

const FIXTURES: [string, Fixture][] = [
  ['herd-pilot', herdPilot],
  ['herd-edge', herdEdge],
  ['herd-mixed', herdMixed],
];

describe.each(FIXTURES)('%s: bütünlük', (_name, f) => {
  const ids = new Set(f.animals.map((a) => a.id));

  it('hayvanlar şemadan geçer, kimlik ve küpe benzersiz', () => {
    for (const a of f.animals) {
      const r = AnimalIdentitySchema.safeParse(a);
      expect(r.success, `${a.id}: ${JSON.stringify(r.error?.issues)}`).toBe(true);
      expect(a.shortTag).toBe(deriveShortTag(a.earTag!));
    }
    expect(ids.size).toBe(f.animals.length);
    expect(new Set(f.animals.map((a) => a.earTag)).size).toBe(f.animals.length);
  });

  it('olaylar şemadan geçer ve kimlikleri benzersiz', () => {
    for (const e of f.events) {
      const r = DomainEventSchema.safeParse(e);
      expect(r.success, `${e.id} (${e.type}): ${JSON.stringify(r.error?.issues)}`).toBe(true);
    }
    expect(new Set(f.events.map((e) => e.id)).size).toBe(f.events.length);
  });

  it('olaylar var olan hayvanlara bağlı ve gelecekte değil', () => {
    for (const e of f.events) {
      for (const id of e.animalIds ?? []) expect(ids.has(id), `${e.id} → ${id}`).toBe(true);
      expect(e.date <= f.today, `${e.id} gelecek tarihli`).toBe(true);
    }
  });

  it('anne ve buzağı bağlantıları tutarlı', () => {
    for (const a of f.animals) if (a.damId !== undefined) expect(ids.has(a.damId), `${a.id} damId`).toBe(true);
  });

  it('beklenen durum her hayvan için tanımlı (ve fazlası yok)', () => {
    expect(Object.keys(f.expected).sort()).toEqual([...ids].sort());
  });
});

describe('herd-pilot', () => {
  const stageCounts = (pred: (s: string) => boolean) => Object.values(herdPilot.expected).filter((e) => pred(e.stage)).length;

  it('kompozisyon: 20 baş (8 sağmal, 3 yakın kuru, 2 gebe düve, 3 boş düve, 3 dişi + 1 erkek buzağı)', () => {
    expect(herdPilot.animals).toHaveLength(20);
    expect(stageCounts((s) => s === 'lactating_cow')).toBe(8);
    const closeUp = Object.values(herdPilot.expected).filter((e) => e.stage === 'dry_cow' && e.closeUp);
    expect(closeUp).toHaveLength(3);
    expect(stageCounts((s) => s === 'pregnant_heifer')).toBe(2);
    expect(stageCounts((s) => s === 'heifer')).toBe(3);
    const calves = herdPilot.animals.filter((a) => herdPilot.expected[a.id]?.stage === 'weaned_calf');
    expect(calves.filter((a) => a.sex === 'female')).toHaveLength(3);
    expect(calves.filter((a) => a.sex === 'male')).toHaveLength(1);
  });

  it("'Sarı' takma adı iki hayvanda: belirsiz; ses referansları çözülür", () => {
    const idx = buildAliasIndex(herdPilot.animals);
    expect(resolveAnimalRef('Sarı', idx)).toEqual({ kind: 'ambiguous', animalIds: ['findik', 'sarikiz'] });
    expect(resolveAnimalRef('Sarıkız', idx)).toEqual({ kind: 'match', animalId: 'sarikiz' });
    expect(resolveAnimalRef('Benekli', idx)).toEqual({ kind: 'match', animalId: 'benekli' });
    expect(resolveAnimalRef('312', idx)).toEqual({ kind: 'match', animalId: 'karagoz' });
    expect(resolveAnimalRef('Pamuk', idx)).toEqual({ kind: 'match', animalId: 'pamuk' });
  });

  it('Benekli ve Pamuk için kuruya ayırma zamanı bugün civarında (±5 gün)', () => {
    for (const slug of ['benekli', 'pamuk']) {
      const insem = herdPilot.events.filter((e) => e.type === 'insemination' && e.animalIds?.includes(slug)).at(-1);
      expect(insem).toBeDefined();
      const dryOff = addDays(addDays(insem!.date, defaultSettings.gestationDays), -defaultSettings.dryOffBeforeCalving);
      expect(Math.abs(diffDays(dryOff, herdPilot.today)), slug).toBeLessThanOrEqual(5);
    }
  });

  it('yakın kuru ineklerin beklenen doğumu 21 gün içinde', () => {
    for (const slug of ['zeytin', 'papatya', 'nazli']) {
      const insem = herdPilot.events.find((e) => e.type === 'insemination' && e.animalIds?.includes(slug));
      const expected = addDays(insem!.date, defaultSettings.gestationDays);
      const left = diffDays(expected, herdPilot.today);
      expect(left, slug).toBeGreaterThan(0);
      expect(left, slug).toBeLessThanOrEqual(defaultSettings.closeUpBeforeCalving);
    }
  });

  it('Karagöz (312): mastitis tedavisi, süt arınması bugünden sonra bitiyor', () => {
    const t = herdPilot.events.find(isEventOfType('treatment'));
    expect(t?.payload.complaint).toBe('mastitis');
    expect(t?.payload.milkWithdrawalUntil).toBe(addDays(herdPilot.today, 4));
  });

  it('buzağıların küpesi annenin doğum olayında geçer', () => {
    for (const calf of herdPilot.animals.filter((a) => a.damId !== undefined)) {
      const calving = herdPilot.events
        .filter(isEventOfType('calving'))
        .find((e) => e.animalIds?.includes(calf.damId!) && e.payload.calves.some((c) => c.earTag === calf.earTag));
      expect(calving, `${calf.id} doğum olayı`).toBeDefined();
      expect(calving?.date).toBe(calf.birthDate);
    }
  });

  it('özet dokümanı kurulur, şemadan geçer ve çok küçüktür', () => {
    const animals = herdPilot.animals.map((a) => toAnimal(a, herdPilot.expected[a.id]!, herdPilot.events));
    const s = buildSummary({ animals, tasks: [], version: 1, updatedAt: '2026-10-15T08:00:00+03:00' });
    expect(SummarySchema.safeParse(s).success).toBe(true);
    const view = viewSummary(s, herdPilot.today);
    expect(view.counts).toMatchObject({ lactating_cow: 8, dry_cow: 3, pregnant_heifer: 2, heifer: 3, weaned_calf: 4, suckling_calf: 0 });
    expect(view.animals.filter((a) => a.flags.includes('closeUp'))).toHaveLength(3);
    expect(view.animals.find((a) => a.id === 'karagoz')?.flags).toEqual(['withdrawal']);
  });
});

describe('herd-edge', () => {
  it('iptal edilen tohumlamanın yerine düzeltilmiş olay yazılmış', () => {
    const voided = herdEdge.events.find((e) => e.id === 'ev-void');
    const fix = herdEdge.events.find((e) => e.id === 'ev-fix');
    expect(voided?.voidedAt).toBeDefined();
    expect(fix?.replacesEventId).toBe('ev-void');
  });
  it('pasif hayvan takma ad dizininde yok', () => {
    const idx = buildAliasIndex(herdEdge.animals);
    expect(resolveAnimalRef('Satılık', idx)).toEqual({ kind: 'none' });
  });
  it('ikiz ve ölü doğum içerir', () => {
    const calvings = herdEdge.events.filter(isEventOfType('calving'));
    expect(calvings.some((e) => e.payload.calves.length === 2)).toBe(true);
    expect(calvings.some((e) => e.payload.calves.some((c) => c.stillborn))).toBe(true);
  });
  it('et arınması süt arınmasından bağımsız', () => {
    const t = herdEdge.events.find(isEventOfType('treatment'));
    expect(t?.payload.meatWithdrawalUntil).toBeDefined();
    expect(t?.payload.milkWithdrawalUntil).toBeUndefined();
  });
});

describe('herd-mixed', () => {
  const parcelIds = new Set(herdMixed.parcels.map((p) => p.id));
  const seasonIds = new Set(herdMixed.seasons.map((s) => s.id));
  const feedIds = new Set(herdMixed.feedItems.map((f) => f.id));
  const txIds = new Set(herdMixed.transactions.map((t) => t.id));

  it('parsel, kira, sezon, yem ve işlem kayıtları şemadan geçer', () => {
    for (const p of herdMixed.parcels) expect(ParcelSchema.safeParse(p).success, p.id).toBe(true);
    for (const l of herdMixed.leases) expect(LeaseSchema.safeParse(l).success, l.id).toBe(true);
    for (const s of herdMixed.seasons) expect(SeasonSchema.safeParse(s).success, s.id).toBe(true);
    for (const f of herdMixed.feedItems) expect(FeedItemSchema.safeParse(f).success, f.id).toBe(true);
    for (const t of herdMixed.transactions) expect(TransactionSchema.safeParse(t).success, t.id).toBe(true);
  });
  it('2 parsel (1 mülk, 1 icar) ve 1 kira sözleşmesi', () => {
    expect(herdMixed.parcels.map((p) => p.ownership).sort()).toEqual(['leased', 'owned']);
    expect(herdMixed.leases).toHaveLength(1);
  });
  it('bağlantılar tutarlı: parsel, sezon, yem kalemi, işlem', () => {
    for (const s of herdMixed.seasons) expect(parcelIds.has(s.parcelId)).toBe(true);
    for (const l of herdMixed.leases) {
      for (const id of l.parcelIds) expect(parcelIds.has(id)).toBe(true);
      for (const p of l.payments) if (p.paidTxId) expect(txIds.has(p.paidTxId)).toBe(true);
    }
    for (const e of herdMixed.events) {
      if (e.parcelId) expect(parcelIds.has(e.parcelId), e.id).toBe(true);
      if (e.seasonId) expect(seasonIds.has(e.seasonId), e.id).toBe(true);
    }
    for (const e of herdMixed.events.filter(isEventOfType('harvest')))
      if (e.payload.feedItemId) expect(feedIds.has(e.payload.feedItemId)).toBe(true);
    for (const e of herdMixed.events.filter(isEventOfType('service_purchase')))
      if (e.payload.transactionId) expect(txIds.has(e.payload.transactionId)).toBe(true);
  });
  it('maliyet yalnızca transaction kayıtlarında (olay payload\'ında tutar yok)', () => {
    expect(JSON.stringify(herdMixed.events)).not.toMatch(/"cost"|"amount"/);
  });
  it('parsel takma adları ses için çözülebilir sayıda ve benzersiz', () => {
    const keys = herdMixed.parcels.flatMap((p) => [p.name, ...p.aliases]);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
