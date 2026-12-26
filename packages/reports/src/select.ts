/** Rapor verisinin saf seçicileri: tarih ve sayım burada, model hesap yapmaz. */
import {
  addMonths,
  monthKey,
  type Animal,
  type AnimalView,
  type ISODate,
  type TaskView,
} from '@suru/domain';
import type { DateRange } from './range';

export const tasksWithPrefix = (tasks: readonly TaskView[], prefix: string): TaskView[] =>
  tasks.filter((t) => t.titleKey.startsWith(prefix));

const HEIFER_STAGES = ['pregnant_heifer', 'heifer', 'weaned_calf', 'suckling_calf'];

/** Düveler ve dişi buzağılar, doğuma en yakın aşamadan başlayarak. */
export const heiferPipeline = (animals: readonly AnimalView[]): AnimalView[] =>
  animals
    .filter((a) => !a.male && HEIFER_STAGES.includes(a.stage))
    .sort(
      (a, b) =>
        HEIFER_STAGES.indexOf(a.stage) - HEIFER_STAGES.indexOf(b.stage) || a.id.localeCompare(b.id),
    );

export interface ExpectedCalving {
  animalId: string;
  name?: string | undefined;
  tag?: string | undefined;
  date: ISODate;
  /** false: tohumlandı, gebelik muayenesi henüz yok. */
  confirmed: boolean;
}

export function expectedCalvings(animals: readonly Animal[], range: DateRange): ExpectedCalving[] {
  return animals
    .flatMap((a) => {
      const date = a.expectedCalvingDate;
      if (!a.active || !date || date < range.from || date > range.to) return [];
      return [
        {
          animalId: a.id,
          name: a.name,
          tag: a.shortTag,
          date,
          confirmed: a.repro === 'pregnant',
        },
      ];
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.animalId.localeCompare(b.animalId));
}

/** Aralıktaki ay anahtarları (en çok 24, eskiden yeniye). */
export function monthsBetween({ from, to }: DateRange): string[] {
  const out: string[] = [];
  const last = monthKey(to);
  let cursor = `${monthKey(from)}-01`;
  while (monthKey(cursor) <= last) {
    out.push(monthKey(cursor));
    cursor = addMonths(cursor, 1);
  }
  return out.slice(-24);
}
