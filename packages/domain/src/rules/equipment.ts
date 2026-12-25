import { addDays, type ISODate } from '../date';
import type { Equipment } from '../schemas/business';
import { isEventOfType, type DomainEvent } from '../schemas/events';
import type { Settings } from '../schemas/settings';
import type { TaskDraft } from '../schemas/task';

/**
 * R-EQ-01 (takvim bakımı) ve R-EQ-03 (açık arıza). R-EQ-02 (çalışma saati tahmini) Faz 11'de.
 * `settings` docs/05 imzası gereği alınır; bu iki kural kullanmaz.
 */
export function deriveEquipment(
  equipment: Equipment,
  events: readonly DomainEvent[],
  _settings: Settings,
  today: ISODate,
): { tasks: TaskDraft[] } {
  const mine = events.filter(
    (e) => e.equipmentId === equipment.id && e.voidedAt === undefined && e.date <= today,
  );
  const done = mine.filter(isEventOfType('maintenance_done'));
  const tasks: TaskDraft[] = [];
  const base = { equipmentId: equipment.id };

  // Ekipman iskeleti (ayrıntı Faz 11); saat aralıklı planlar R-EQ-02'de.
  for (const plan of equipment.active ? equipment.maintenancePlans : []) {
    if (plan.intervalDays === undefined) continue;
    const last =
      [plan.lastDoneDate, ...done.filter((e) => e.payload.planId === plan.id).map((e) => e.date)]
        .filter((d): d is string => d !== undefined && d <= today)
        .sort()
        .at(-1) ?? equipment.installDate;
    if (!last) continue;
    tasks.push({
      ...base,
      ruleId: 'R-EQ-01',
      dedupeKey: `R-EQ-01:${equipment.id}:${plan.id}:${last}`,
      kind: 'action',
      dueDate: addDays(last, plan.intervalDays),
      titleKey: 'task.eq01',
      params: { equipment: equipment.name, plan: plan.title },
    });
  }

  // Arızayı yalnızca plana bağlı olmayan (onarım) bakım kaydı kapatır.
  const repairs = done.filter((e) => e.payload.planId === undefined).map((e) => e.date);
  for (const b of mine.filter(isEventOfType('breakdown'))) {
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
