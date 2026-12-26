import type { DomainEvent } from '../schemas/events';
import { describe, expect, it } from 'vitest';
import { DomainEventSchema, type EventOf } from '../schemas/events';
import {
  addMeasurements,
  findMilkRecord,
  planMilkSession,
  suggestMilking,
  type MilkCow,
  matchHerdTotals,
  mergeMilkDrafts,
  assignMilking,
} from './session';

const TODAY = '2026-10-15';
const cows: MilkCow[] = [
  { id: 'a', stage: 'lactating_cow' },
  { id: 'b', stage: 'lactating_cow', milkWithdrawalUntil: TODAY },
  { id: 'c', stage: 'lactating_cow', milkWithdrawalUntil: '2026-10-14' },
  { id: 'd', stage: 'dry_cow' },
  { id: 'e', stage: 'young_bull', male: true },
];
const m = (animalId: string, liters: number) => ({ animalId, liters });

const event = (
  id: string,
  measurements: { animalId: string; liters: number }[],
  extra: Record<string, unknown> = {},
) =>
  DomainEventSchema.parse({
    id,
    type: 'milk_session',
    date: TODAY,
    animalIds: measurements.map((x) => x.animalId),
    payload: { milking: 'morning', measurements },
    source: 'voice',
    createdBy: 'u1',
    createdAt: `${TODAY}T06:00:00+03:00`,
    ...extra,
  }) as EventOf<'milk_session'>;

describe('sağım oturumu', () => {
  it('parçalar birleşir; sonradan söylenen geçerli', () => {
    expect(addMeasurements([m('a', 10), m('b', 8)], [m('a', 12), m('c', 5)])).toEqual([
      m('a', 12),
      m('b', 8),
      m('c', 5),
    ]);
  });

  it('eksik sağmallar, toplam, taslak', () => {
    const plan = planMilkSession({
      date: TODAY,
      milking: 'morning',
      measurements: [m('a', 14), m('b', 11.5)],
      cows,
    });
    expect(plan.missing).toEqual(['c']);
    expect(plan.totalLiters).toBe(25.5);
    expect(plan.draft).toEqual({
      type: 'milk_session',
      date: TODAY,
      animalIds: ['a', 'b'],
      payload: { milking: 'morning', measurements: [m('a', 14), m('b', 11.5)] },
    });
  });

  it('süt arınması bitiş günü dahil not düşer, geçmiş arınma düşmez', () => {
    const plan = planMilkSession({ date: TODAY, measurements: [m('b', 9), m('c', 9)], cows });
    expect(plan.rows.map((r) => r.warnings)).toEqual([['withdrawal'], []]);
  });

  it('erkek kaydedilmez; kurudaki uyarıyla kaydedilir', () => {
    const plan = planMilkSession({ date: TODAY, measurements: [m('d', 3), m('e', 4)], cows });
    expect(plan.rows.map((r) => r.warnings)).toEqual([['not_milking'], ['male']]);
    expect(plan.draft?.animalIds).toEqual(['d']);
    expect(plan.totalLiters).toBe(3);
  });

  it('ölçüm yoksa ya da yalnızca erkekse taslak yok; bilinmeyen kimlik uyarısız geçer', () => {
    expect(planMilkSession({ date: TODAY, measurements: [], cows }).draft).toBeUndefined();
    expect(planMilkSession({ date: TODAY, measurements: [m('e', 4)], cows }).draft).toBeUndefined();
    const plan = planMilkSession({ date: TODAY, measurements: [m('x', 4)], cows });
    expect(plan.rows[0]?.warnings).toEqual([]);
  });

  it('aynı sağımın önceki kaydıyla birleşir ve onu iptal eder', () => {
    const existing = event('s1', [m('a', 10), m('b', 8)]);
    const plan = planMilkSession({
      date: TODAY,
      milking: 'morning',
      measurements: [m('b', 9), m('c', 7)],
      existing,
      cows,
    });
    expect(plan.rows.map((r) => [r.animalId, r.liters, r.carried, r.previous])).toEqual([
      ['a', 10, true, undefined],
      ['b', 9, false, 8],
      ['c', 7, false, undefined],
    ]);
    expect(plan.draft?.replacesEventId).toBe('s1');
    expect(plan.draft?.payload.measurements).toHaveLength(3);
    expect(plan.missing).toEqual([]);
  });

  it('onay listesinde silinen inek önceki kayıttan da çıkar', () => {
    const existing = event('s1', [m('a', 10), m('b', 8)]);
    const plan = planMilkSession({
      date: TODAY,
      measurements: [m('a', 10)],
      existing,
      removed: ['b'],
      cows,
    });
    expect(plan.draft?.payload.measurements).toEqual([m('a', 10)]);
    expect(plan.draft?.replacesEventId).toBe('s1');
  });

  it('önceki kayıtla aynı değerler yeniden yazılmaz', () => {
    const existing = event('s1', [m('a', 10)]);
    const plan = planMilkSession({ date: TODAY, measurements: [m('a', 10)], existing, cows });
    expect(plan.draft).toBeUndefined();
  });

  it('önceki kayıt: aynı gün + sağım, iptal edilmemiş, en son', () => {
    const events = [
      event('old', [m('a', 1)]),
      event('new', [m('a', 2)], { createdAt: `${TODAY}T07:00:00+03:00` }),
      event('void', [m('a', 3)], {
        createdAt: `${TODAY}T08:00:00+03:00`,
        voidedAt: `${TODAY}T08:01:00+03:00`,
        voidedBy: 'u1',
      }),
      event('other', [m('a', 4)], { date: '2026-10-14' }),
    ];
    expect(findMilkRecord(events, 'milk_session', TODAY, 'morning')?.id).toBe('new');
    expect(findMilkRecord(events, 'milk_session', TODAY, 'evening')).toBeUndefined();
  });

  it('saate en yakın sağımı önerir (gece yarısı sarar)', () => {
    expect(suggestMilking('06:10', ['05:30', '17:30'])).toBe('morning');
    expect(suggestMilking('16:00', ['05:30', '17:30'])).toBe('evening');
    expect(suggestMilking('13:00', ['05:00', '13:00', '21:00'])).toBe('noon');
    expect(suggestMilking('23:50', ['00:30', '12:00'])).toBe('morning');
    expect(suggestMilking('10:00', [])).toBe('day');
  });
});

describe('matchHerdTotals', () => {
  const draft = (milking?: string, date = '2026-03-10') => ({
    type: 'herd_milk_total',
    date,
    payload: { liters: 200, ...(milking && { milking }) },
  });
  const old = (id: string, extra: object = {}) =>
    ({
      id,
      type: 'herd_milk_total',
      date: '2026-03-10',
      createdAt: '2026-03-10T06:00:00+03:00',
      payload: { liters: 180 },
      ...extra,
    }) as unknown as DomainEvent;

  it('aynı günün kaydını bulur; sağım ayrımı yoktur', () => {
    expect(matchHerdTotals([draft('evening')], [old('a')]).get(0)?.id).toBe('a');
  });
  it('başka gün ve iptal edilmiş kayıt eşleşmez', () => {
    expect(matchHerdTotals([draft(undefined, '2026-03-11')], [old('a')]).size).toBe(0);
    const voided = old('a', { voidedAt: '2026-03-10T07:00:00+03:00' });
    expect(matchHerdTotals([draft()], [voided]).size).toBe(0);
  });
  it('aynı partide iki toplam ya da hazır düzeltme varsa dokunmaz', () => {
    expect(matchHerdTotals([draft(), draft('day')], [old('a')]).size).toBe(0);
    expect(matchHerdTotals([{ ...draft(), replacesEventId: 'x' }], [old('a')]).size).toBe(0);
  });
});

describe('mergeMilkDrafts', () => {
  const session = (measurements: [string, number][], milking?: string) => ({
    type: 'milk_session',
    date: '2026-03-10',
    animalIds: measurements.map(([id]) => id),
    payload: {
      ...(milking && { milking }),
      measurements: measurements.map(([animalId, liters]) => ({ animalId, liters })),
    },
  });
  const old = {
    ...session([
      ['a', 10],
      ['b', 8],
    ]),
    id: 'eski',
    createdAt: '2026-03-10T06:00:00+03:00',
  } as unknown as DomainEvent;

  it('yeni değer geçerli, söylenmeyenler korunur', () => {
    const { drafts, replaced } = mergeMilkDrafts(
      [
        session([
          ['b', 9],
          ['c', 7],
        ]),
      ],
      [old],
    );
    expect(replaced.map((e) => e.id)).toEqual(['eski']);
    expect(drafts).toEqual([
      {
        ...session([
          ['a', 10],
          ['b', 9],
          ['c', 7],
        ]),
        replacesEventId: 'eski',
      },
    ]);
  });
  it('aynı sağımın iki taslağı tek kayda iner', () => {
    const { drafts } = mergeMilkDrafts([session([['b', 9]]), session([['c', 7]])], [old]);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.animalIds).toEqual(['a', 'b', 'c']);
  });
  it('kayıt yoksa, sağım farklıysa ya da inek iki kez geçiyorsa dokunmaz', () => {
    const twice = [session([['b', 9]]), session([['b', 5]])];
    for (const [drafts, events] of [
      [[session([['b', 9]])], []],
      [[session([['b', 9]], 'morning')], [old]],
      [twice, [old]],
    ] as const) {
      const result = mergeMilkDrafts([...drafts], [...events]);
      expect(result.drafts).toEqual(drafts);
      expect(result.replaced).toEqual([]);
    }
  });
});

describe('assignMilking', () => {
  const recorded = { date: '2026-03-10', time: '18:10', milkingTimes: ['05:30', '17:30'] };
  const draft = (extra: object = {}, date = '2026-03-10', type = 'milk_session') => ({
    type,
    date,
    payload: { measurements: [], ...extra },
  });

  it('söylenmeyen sağımı kayıt saatinden yazar (gece yarısı sınırı dahil)', () => {
    expect(assignMilking(draft(), recorded).payload).toMatchObject({ milking: 'evening' });
    const night = assignMilking(draft(), { ...recorded, time: '23:00' });
    expect(night.payload).toMatchObject({ milking: 'evening' });
    const dawn = assignMilking(draft(), { ...recorded, time: '04:00' });
    expect(dawn.payload).toMatchObject({ milking: 'morning' });
  });
  it('söylenen sağımı, başka günü ve tank toplamını değiştirmez', () => {
    for (const d of [
      draft({ milking: 'morning' }),
      draft({}, '2026-03-09'),
      draft({}, '2026-03-10', 'herd_milk_total'),
    ])
      expect(assignMilking(d, recorded)).toBe(d);
  });
});

describe('planMilkSession (ölçer)', () => {
  const meter = { overReadPct: 3, densityKgPerL: 1.03 };
  const existing = {
    id: 'eski',
    type: 'milk_session',
    date: '2026-03-10',
    createdAt: '2026-03-10T06:00:00+03:00',
    payload: { measurements: [{ animalId: 'a', liters: 12 }] },
  } as unknown as EventOf<'milk_session'>;

  it('yeni okumayı çevirir; kg bilgisi olmayan eski kaydı olduğu gibi korur', () => {
    const plan = planMilkSession({
      date: '2026-03-10',
      measurements: [{ animalId: 'b', liters: 14 }],
      existing,
      cows: [],
      meter,
    });
    expect(plan.draft?.payload.measurements).toEqual([
      { animalId: 'a', liters: 12 },
      { animalId: 'b', kg: 14, liters: 13.18, ...meter },
    ]);
    expect(plan.totalLiters).toBe(25.18);
  });
});
