import { diffDays, type ISODate } from '../date';
import type { DomainEvent, EventOf } from '../schemas/events';
import type { LifecycleStage } from '../schemas/primitives';
import { KPI_MILK_WINDOW_DAYS, liveEvents, mean, ratio, windowStart, type Kpi } from './types';

export const MILK_KPI_KEYS = [
  'litersPerCowDay',
  'litersPerHerdCowDay',
  'lactatingRatio',
  'daysInMilk',
] as const;
export type MilkKpiKey = (typeof MILK_KPI_KEYS)[number];

export interface MilkDay {
  date: ISODate;
  liters: number;
}

const toDays = (totals: Map<ISODate, number>): MilkDay[] =>
  [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, liters]) => ({ date, liters: Math.round(liters * 10) / 10 }));

/** Bir ineğin gün bazında süt toplamı (o günün sağımları toplanır). */
export function animalMilkDays(
  events: readonly DomainEvent[],
  animalId: string,
  today: ISODate,
): MilkDay[] {
  const totals = new Map<ISODate, number>();
  for (const e of liveEvents(events, today)) {
    if (e.type !== 'milk_session') continue;
    for (const m of (e as EventOf<'milk_session'>).payload.measurements)
      if (m.animalId === animalId) totals.set(e.date, (totals.get(e.date) ?? 0) + m.liters);
  }
  return toDays(totals);
}

/** Tank kayıtlarının gün toplamı. */
export function tankDays(events: readonly DomainEvent[], today: ISODate): MilkDay[] {
  const totals = new Map<ISODate, number>();
  for (const e of liveEvents(events, today)) {
    if (e.type !== 'herd_milk_total') continue;
    const { liters } = (e as EventOf<'herd_milk_total'>).payload;
    totals.set(e.date, (totals.get(e.date) ?? 0) + liters);
  }
  return toDays(totals);
}

/** En yüksek gün; eşitlikte ilki. */
export function peakMilk(days: readonly MilkDay[]): MilkDay | undefined {
  return days.reduce<MilkDay | undefined>(
    (best, d) => (best && best.liters >= d.liters ? best : d),
    undefined,
  );
}

export interface MilkKpiCow {
  stage: LifecycleStage;
  lastCalvingDate?: ISODate | undefined;
}

/** Süt KPI'ları: sağım ve tank için son 30 gün, sürü yapısı için bugünkü durum. */
export function milkKpis(
  events: readonly DomainEvent[],
  cows: readonly MilkKpiCow[],
  today: ISODate,
): Record<MilkKpiKey, Kpi> {
  const from = windowStart(today, KPI_MILK_WINDOW_DAYS);
  const recent = liveEvents(events, today).filter((e) => e.date >= from);
  const perCowDay = new Map<string, number>();
  for (const e of recent) {
    if (e.type !== 'milk_session') continue;
    for (const m of (e as EventOf<'milk_session'>).payload.measurements) {
      const key = `${m.animalId} ${e.date}`;
      perCowDay.set(key, (perCowDay.get(key) ?? 0) + m.liters);
    }
  }
  const lactating = cows.filter((c) => c.stage === 'lactating_cow');
  const herd = lactating.length + cows.filter((c) => c.stage === 'dry_cow').length;
  const tank = tankDays(recent, today);
  return {
    litersPerCowDay: mean([...perCowDay.values()]),
    litersPerHerdCowDay: herd ? mean(tank.map((d) => d.liters / herd)) : { value: null, n: 0 },
    lactatingRatio: ratio(lactating.length, herd, 100),
    daysInMilk: mean(
      lactating.flatMap((c) => (c.lastCalvingDate ? [diffDays(today, c.lastCalvingDate)] : [])),
    ),
  };
}
