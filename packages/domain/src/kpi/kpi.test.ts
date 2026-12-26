import { describe, expect, it } from 'vitest';
import { event } from '../record/testkit';
import type { DomainEvent } from '../schemas/events';
import { animalMilkDays, milkKpis, peakMilk, tankDays } from './milk';
import { reproKpis } from './repro';
import { isEnough, KPI_REPRO_WINDOW_DAYS, windowStart } from './types';

const TODAY = '2026-06-30';
const ev = (
  id: string,
  type: DomainEvent['type'],
  date: string,
  payload: Record<string, unknown> = {},
  animals = ['a'],
) => ({ ...event(id, type, date, payload, animals), createdAt: `${date}T08:00:00+03:00` });
const positive = { result: 'positive' };
const negative = { result: 'negative' };

/** a: 2025-05-01 doğum, 06-30 tohumlama (boş), 07-21 tohumlama (gebe), 2026-04-28 doğum. */
const history = [
  ev('c1', 'calving', '2025-05-01', { calves: [] }),
  ev('i1', 'insemination', '2025-07-05'),
  ev('p1', 'pregnancy_check', '2025-07-25', negative),
  ev('i2', 'insemination', '2025-07-26'),
  ev('p2', 'pregnancy_check', '2025-09-01', positive),
  ev('p3', 'pregnancy_check', '2025-10-01', positive),
  ev('c2', 'calving', '2026-04-28', { calves: [] }),
];

describe('üreme KPI', () => {
  const kpi = reproKpis(history, [{ id: 'a', priorLactations: 1 }], TODAY);

  it('elle hesaplanan örnek', () => {
    expect(kpi.calvingInterval).toEqual({ value: 362, n: 1 });
    expect(kpi.daysOpen).toEqual({ value: 86, n: 1 });
    expect(kpi.firstServiceDays).toEqual({ value: 65, n: 1 });
    expect(kpi.servicesPerConception).toEqual({ value: 2, n: 1 });
    expect(kpi.conceptionRate).toEqual({ value: 50, n: 2 });
    expect(kpi.abortionRate).toEqual({ value: 0, n: 1 });
    expect(isEnough(kpi.conceptionRate)).toBe(false);
  });

  it('pencerenin ilk günü sayılır, bir gün öncesi sayılmaz', () => {
    const from = windowStart(TODAY, KPI_REPRO_WINDOW_DAYS);
    expect(from).toBe('2025-07-01');
    const at = (date: string) =>
      reproKpis(
        [ev('i', 'insemination', date), ev('p', 'pregnancy_check', TODAY, negative)],
        [],
        TODAY,
      ).conceptionRate.n;
    expect(at('2025-07-01')).toBe(1);
    expect(at('2025-06-30')).toBe(0);
  });

  it('sonucu belli olmayan tohumlama orana girmez', () => {
    const r = reproKpis([ev('i', 'insemination', '2026-06-20')], [], TODAY);
    expect(r.conceptionRate).toEqual({ value: null, n: 0 });
    expect(r.servicesPerConception.value).toBeNull();
  });

  it('veri yoksa değer null', () => {
    expect(reproKpis([], [], TODAY).calvingInterval).toEqual({ value: null, n: 0 });
  });

  it('iptal edilen olay sayılmaz', () => {
    const voided = history.map((e) =>
      e.id === 'c1' ? { ...e, voidedAt: e.createdAt, voidedBy: 'u1' } : e,
    );
    expect(reproKpis(voided, [], TODAY).calvingInterval.n).toBe(0);
  });

  it('ilk buzağılama yaşı yalnızca önceki doğumu olmayanda', () => {
    const first = [ev('c', 'calving', '2026-03-01', { calves: [] })];
    const animal = { id: 'a', birthDate: '2024-03-01' };
    expect(reproKpis(first, [animal], TODAY).firstCalvingAge).toEqual({ value: 24, n: 1 });
    expect(reproKpis(first, [{ ...animal, priorLactations: 2 }], TODAY).firstCalvingAge.n).toBe(0);
  });
});

const session = (id: string, date: string, liters: [string, number][]) =>
  ev(
    id,
    'milk_session',
    date,
    { measurements: liters.map(([animalId, l]) => ({ animalId, liters: l })) },
    liters.map(([a]) => a),
  );
const tank = (id: string, date: string, liters: number) =>
  ev(id, 'herd_milk_total', date, { liters }, []);
const milk = [
  session('s1', '2026-06-29', [
    ['a', 10],
    ['b', 8],
  ]),
  session('s2', '2026-06-29', [['a', 9]]),
  session('s3', '2026-06-30', [['a', 17]]),
  tank('t1', '2026-06-30', 40),
  tank('t0', '2026-05-31', 100),
];

describe('süt KPI', () => {
  const cows = [
    { stage: 'lactating_cow' as const, lastCalvingDate: '2026-04-01' },
    { stage: 'dry_cow' as const },
    { stage: 'suckling_calf' as const },
  ];

  it('elle hesaplanan örnek; 30 günden eski tank sayılmaz', () => {
    const k = milkKpis(milk, cows, TODAY);
    expect(k.litersPerCowDay).toEqual({ value: 14.7, n: 3 });
    expect(k.litersPerHerdCowDay).toEqual({ value: 20, n: 1 });
    expect(k.lactatingRatio).toEqual({ value: 50, n: 2 });
    expect(k.daysInMilk).toEqual({ value: 90, n: 1 });
  });

  it('sağmal ya da kayıt yoksa null', () => {
    const k = milkKpis([], [], TODAY);
    expect(Object.values(k).every((x) => x.value === null && x.n === 0)).toBe(true);
  });

  it('inek eğrisi ve pik', () => {
    const days = animalMilkDays(milk, 'a', TODAY);
    expect(days).toEqual([
      { date: '2026-06-29', liters: 19 },
      { date: '2026-06-30', liters: 17 },
    ]);
    expect(peakMilk(days)?.date).toBe('2026-06-29');
    expect(peakMilk([])).toBeUndefined();
    expect(tankDays(milk, TODAY)).toHaveLength(2);
  });
});
