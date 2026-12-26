import { diffDays, diffMonths, type ISODate } from '../date';
import type { DomainEvent, EventOf } from '../schemas/events';
import { KPI_REPRO_WINDOW_DAYS, liveEvents, mean, ratio, windowStart, type Kpi } from './types';

export const REPRO_KPI_KEYS = [
  'calvingInterval',
  'daysOpen',
  'firstServiceDays',
  'servicesPerConception',
  'conceptionRate',
  'firstCalvingAge',
  'abortionRate',
] as const;
export type ReproKpiKey = (typeof REPRO_KPI_KEYS)[number];

export interface KpiAnimal {
  id: string;
  birthDate?: ISODate | undefined;
  /** Uygulamadan önceki doğum sayısı; 0 değilse ilk kayıtlı doğum "ilk buzağılama" sayılmaz. */
  priorLactations?: number | undefined;
}

const isService = (e: DomainEvent) => e.type === 'insemination' || e.type === 'natural_service';
const checkResult = (e: DomainEvent) =>
  e.type === 'pregnancy_check' ? (e as EventOf<'pregnancy_check'>).payload.result : undefined;

/**
 * Üreme KPI'ları (docs/06), son 12 ay. Gebe kalınan tohumlama = pozitif muayeneden önceki son
 * tohumlama. Sonucu henüz belli olmayan tohumlama gebe kalma oranına girmez (K034).
 */
export function reproKpis(
  events: readonly DomainEvent[],
  animals: readonly KpiAnimal[],
  today: ISODate,
): Record<ReproKpiKey, Kpi> {
  const from = windowStart(today, KPI_REPRO_WINDOW_DAYS);
  const inWindow = (date: ISODate) => date >= from;
  const byAnimal = new Map<string, DomainEvent[]>();
  for (const e of liveEvents(events, today))
    for (const id of e.animalIds ?? []) byAnimal.set(id, [...(byAnimal.get(id) ?? []), e]);

  const intervals: number[] = [];
  const open: number[] = [];
  const firstService: number[] = [];
  const firstAge: number[] = [];
  let services = 0;
  let pregnancies = 0;
  let resolved = 0;
  let conceived = 0;
  let abortions = 0;

  for (const [id, list] of byAnimal) {
    const animal = animals.find((a) => a.id === id);
    let calving: ISODate | undefined;
    let service: ISODate | undefined;
    let servedSinceCalving = false;
    let pregnant = false;
    /** Sonucu beklenen son tohumlama. */
    let pending: ISODate | undefined;
    const settle = (success: boolean) => {
      if (pending !== undefined && inWindow(pending)) {
        resolved += 1;
        if (success) conceived += 1;
      }
      pending = undefined;
    };

    for (const e of list) {
      if (e.type === 'calving') {
        settle(true);
        if (inWindow(e.date)) {
          if (calving !== undefined) intervals.push(diffDays(e.date, calving));
          else if (!animal?.priorLactations && animal?.birthDate)
            firstAge.push(diffMonths(e.date, animal.birthDate));
        }
        calving = e.date;
        service = undefined;
        servedSinceCalving = false;
        pregnant = false;
      } else if (isService(e)) {
        settle(false);
        if (inWindow(e.date)) {
          services += 1;
          if (!servedSinceCalving && calving !== undefined)
            firstService.push(diffDays(e.date, calving));
        }
        servedSinceCalving = true;
        service = e.date;
        pending = e.date;
      } else if (checkResult(e) === 'negative') {
        settle(false);
        pregnant = false;
      } else if (checkResult(e) === 'positive') {
        settle(true);
        // Aynı gebeliğin ikinci muayenesi yeni gebelik sayılmaz.
        if (!pregnant && inWindow(e.date)) {
          pregnancies += 1;
          if (calving !== undefined && service !== undefined) open.push(diffDays(service, calving));
        }
        pregnant = true;
      } else if (e.type === 'abortion') {
        settle(true);
        if (inWindow(e.date)) abortions += 1;
        pregnant = false;
      }
    }
  }

  return {
    calvingInterval: mean(intervals),
    daysOpen: mean(open),
    firstServiceDays: mean(firstService),
    servicesPerConception: {
      value: ratio(services, pregnancies).value,
      n: pregnancies,
    },
    conceptionRate: ratio(conceived, resolved, 100),
    firstCalvingAge: mean(firstAge),
    abortionRate: ratio(abortions, pregnancies, 100),
  };
}
