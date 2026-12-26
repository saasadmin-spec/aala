import { addDays, type ISODate } from '../date';
import type { DomainEvent } from '../schemas/events';

/** Bu sayının altında değer gri gösterilir: "henüz yeterli veri yok" (docs/06). */
export const KPI_MIN_N = 5;
/** Üreme oranları son 12 ayın kayan penceresiyle hesaplanır (docs/06). */
export const KPI_REPRO_WINDOW_DAYS = 365;
/** Aralık hesabı önceki doğuma bakar: kayıtlar iki pencere geriye kadar istenir. */
export const KPI_EVENT_HISTORY_DAYS = KPI_REPRO_WINDOW_DAYS * 2 + 90;
export const KPI_MILK_WINDOW_DAYS = 30;

export interface Kpi {
  /** Hesaplanamıyorsa null. */
  value: number | null;
  n: number;
}

export const round1 = (x: number): number => Math.round(x * 10) / 10;

export const mean = (values: readonly number[]): Kpi => ({
  value: values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null,
  n: values.length,
});

export const ratio = (part: number, whole: number, scale = 1): Kpi => ({
  value: whole ? round1((part / whole) * scale) : null,
  n: whole,
});

export const isEnough = (kpi: Kpi): boolean => kpi.value !== null && kpi.n >= KPI_MIN_N;

/** İptal edilmemiş ve bugünden sonraya ait olmayan olaylar, tarih sırasıyla. */
export function liveEvents(events: readonly DomainEvent[], today: ISODate): DomainEvent[] {
  return events
    .filter((e) => !e.voidedAt && e.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

export const windowStart = (today: ISODate, days: number): ISODate => addDays(today, 1 - days);
