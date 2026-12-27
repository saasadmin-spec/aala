import { addDays, diffDays, type ISODate } from '../date';
import type { Equipment, MaintenancePlan } from '../schemas/business';
import type { EquipmentEvent } from '../schemas/equipmentDoc';
import type { Settings } from '../schemas/settings';
import type { TaskDraft } from '../schemas/task';

/** Günlük ortalama kullanım bu süredeki sayaç okumalarından hesaplanır. */
export const HOUR_RATE_WINDOW_DAYS = 90;
/** Bundan uzak bir tahmin anlamsızdır; görev üretilmez. */
const MAX_ESTIMATE_DAYS = 3650;

interface Reading {
  date: ISODate;
  hours: number;
}

/** Sayaç okumaları yalnızca olaylardan gelir; `hourMeter` alanı gösterim içindir. */
const readingsOf = (events: readonly EquipmentEvent[]): Reading[] =>
  events.flatMap((e) => (e.hours === undefined ? [] : [{ date: e.date, hours: e.hours }]));

/** R-EQ-02: sayaç eşiğinin dolacağı gün. Veri yetmiyorsa `undefined`. */
function hourDue(
  plan: MaintenancePlan,
  done: EquipmentEvent | undefined,
  readings: readonly Reading[],
): { dueDate: ISODate; dueHours: number; baseline: number } | undefined {
  if (plan.intervalHours === undefined) return undefined;
  // Yapılan bakımın saati yoksa o güne kadarki son okuma alınır.
  const baseline = done
    ? (done.hours ?? readings.filter((r) => r.date <= done.date).at(-1)?.hours)
    : plan.lastDoneHours;
  const current = readings.at(-1);
  if (baseline === undefined || !current) return undefined;
  const dueHours = baseline + plan.intervalHours;
  const remaining = dueHours - current.hours;
  if (remaining <= 0) return { dueDate: current.date, dueHours, baseline };

  const from = addDays(current.date, -HOUR_RATE_WINDOW_DAYS);
  const first = readings.find((r) => r.date >= from && r.date < current.date);
  if (!first) return undefined;
  const perDay = (current.hours - first.hours) / diffDays(current.date, first.date);
  if (perDay <= 0) return undefined;
  const days = Math.ceil(remaining / perDay);
  if (days > MAX_ESTIMATE_DAYS) return undefined;
  return { dueDate: addDays(current.date, days), dueHours, baseline };
}

/**
 * R-EQ-01 (takvim bakımı), R-EQ-02 (çalışma saati, tahmini) ve R-EQ-03 (açık arıza).
 * `events` iptal edilmemiş kayıtlardır. `settings` docs/05 imzası gereği alınır.
 */
export function deriveEquipment(
  equipment: Equipment,
  events: readonly EquipmentEvent[],
  _settings: Settings,
  today: ISODate,
): { tasks: TaskDraft[] } {
  const past = events
    .filter((e) => e.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.hours ?? 0) - (b.hours ?? 0));
  const done = past.filter((e) => e.type === 'maintenance_done');
  const readings = readingsOf(past);
  const tasks: TaskDraft[] = [];
  const base = { equipmentId: equipment.id };

  for (const plan of equipment.active ? equipment.maintenancePlans : []) {
    const lastDone = done.filter((e) => e.planId === plan.id).at(-1);
    const params = { equipment: equipment.name, plan: plan.title, planId: plan.id };

    const lastDate =
      [plan.lastDoneDate, lastDone?.date]
        .filter((d): d is string => d !== undefined && d <= today)
        .sort()
        .at(-1) ?? equipment.installDate;
    if (plan.intervalDays !== undefined && lastDate) {
      tasks.push({
        ...base,
        ruleId: 'R-EQ-01',
        // Aynı günkü ikinci bakım da yeni döngüdür: anahtar kaydın kimliğini taşır.
        dedupeKey: `R-EQ-01:${equipment.id}:${plan.id}:${lastDate}${
          lastDone?.date === lastDate ? `:${lastDone.id}` : ''
        }`,
        kind: 'action',
        dueDate: addDays(lastDate, plan.intervalDays),
        titleKey: 'task.eq01',
        params,
      });
    }

    const hours = hourDue(plan, lastDone, readings);
    if (hours) {
      tasks.push({
        ...base,
        ruleId: 'R-EQ-02',
        dedupeKey: `R-EQ-02:${equipment.id}:${plan.id}:${hours.baseline}${
          lastDone ? `:${lastDone.id}` : ''
        }`,
        kind: 'action',
        dueDate: hours.dueDate,
        titleKey: 'task.eq02',
        params: { ...params, dueHours: hours.dueHours },
      });
    }
  }

  // Arızayı yalnızca plana bağlı olmayan (onarım) bakım kaydı kapatır.
  const repairs = done.filter((e) => e.planId === undefined).map((e) => e.date);
  for (const b of past.filter((e) => e.type === 'breakdown')) {
    if (repairs.some((d) => d >= b.date)) continue;
    tasks.push({
      ...base,
      ruleId: 'R-EQ-03',
      dedupeKey: `R-EQ-03:${equipment.id}:${b.id}`,
      kind: 'warning',
      dueDate: b.date,
      titleKey: 'task.eq03',
      params: { equipment: equipment.name },
    });
  }
  return { tasks: tasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate)) };
}
