import { diffTasks } from '../rules/diffTasks';
import { deriveEquipment } from '../rules/equipment';
import { toAnimalTask } from '../schemas/animalDoc';
import type { EquipmentEvent, EquipmentRecord } from '../schemas/equipmentDoc';
import type { DomainEvent } from '../schemas/events';
import type { Task, TaskDraft } from '../schemas/task';
import { toCompactTask } from '../summary';
import type { FieldWrite, WriteOp } from './ops';
import type { PlanClock } from './replanAnimal';
import { taskIdFor } from './taskId';

/** Saklanan sayaç okuması sayısı; bakım ve arıza kayıtları kırpılmaz (az ve küçüktür). */
export const HOUR_READING_LIMIT = 20;

export interface EquipmentChange {
  add?: readonly EquipmentEvent[];
  removeIds?: readonly string[];
  completeTaskIds?: readonly string[];
  userId?: string;
}

export function toEquipmentEvents(
  equipmentId: string,
  events: readonly DomainEvent[],
): EquipmentEvent[] {
  return events.flatMap((e) => {
    if (e.equipmentId !== equipmentId || e.voidedAt !== undefined) return [];
    if (e.type !== 'maintenance_done' && e.type !== 'breakdown' && e.type !== 'hour_meter')
      return [];
    const p = e.payload as { planId?: string; hours?: number };
    return [
      {
        id: e.id,
        type: e.type,
        date: e.date,
        ...(p.planId !== undefined && { planId: p.planId }),
        ...(p.hours !== undefined && { hours: p.hours }),
      },
    ];
  });
}

function trim(events: readonly EquipmentEvent[]) {
  const readings = events
    .filter((e) => e.type === 'hour_meter')
    .sort((a, b) => a.date.localeCompare(b.date) || (a.hours ?? 0) - (b.hours ?? 0));
  const dropped = readings.slice(0, Math.max(0, readings.length - HOUR_READING_LIMIT));
  const gone = new Set(dropped.map((e) => e.id));
  return { recent: events.filter((e) => !gone.has(e.id)), dropped };
}

const fromDraft = (draft: TaskDraft, previous?: Task): Task => ({
  ...draft,
  id: previous?.id ?? taskIdFor(draft.dedupeKey),
  status: previous?.status ?? 'open',
  ...(previous?.snoozedUntil !== undefined && { snoozedUntil: previous.snoozedUntil }),
});

/**
 * Bir ekipmanın kayıt sonrası görevlerini hesaplar (saf). Kayıt, iptal ve plan düzenleme aynı yolu
 * kullanır. Hayvanlardaki 30 günlük ufuk burada yoktur: ekipman günlük bakımda okunmaz.
 */
export function replanEquipment(
  record: EquipmentRecord,
  change: EquipmentChange,
  clock: PlanClock,
): { ops: WriteOp[]; summary: FieldWrite[]; next: EquipmentRecord } {
  const byId = new Map(record.recent.map((e) => [e.id, e]));
  for (const id of change.removeIds ?? []) byId.delete(id);
  for (const e of change.add ?? []) byId.set(e.id, e);
  const { recent, dropped } = trim([...byId.values()]);
  const drafts = deriveEquipment(record.equipment, recent, clock.settings, clock.today).tasks;

  const fields: FieldWrite[] = [];
  for (const { id } of [...dropped, ...(change.removeIds ?? []).map((id) => ({ id }))])
    fields.push({ field: ['recent', id], remove: true });
  for (const { id, ...rest } of change.add ?? [])
    if (recent.some((e) => e.id === id)) fields.push({ field: ['recent', id], value: rest });

  const ops: WriteOp[] = [];
  const summary: FieldWrite[] = [];
  const nextTasks = new Map(record.tasks.map((t) => [t.id, t]));
  const writeTask = (task: Task) => {
    nextTasks.set(task.id, task);
    ops.push({ op: 'set', path: `tasks/${task.id}`, data: { ...task } });
    fields.push({ field: ['tasks', task.id], value: toAnimalTask(task) });
    summary.push({ field: ['tasks', task.id], value: toCompactTask(task) });
  };
  const forget = (id: string) => {
    nextTasks.delete(id);
    fields.push({ field: ['tasks', id], remove: true });
  };

  const diff = diffTasks(record.tasks, drafts);
  const completing = new Set(change.completeTaskIds ?? []);
  for (const draft of diff.create) writeTask(fromDraft(draft));
  for (const { id, draft } of diff.update)
    if (!completing.has(id)) writeTask(fromDraft(draft, nextTasks.get(id)));
  for (const task of diff.close) {
    if (completing.has(task.id)) continue;
    ops.push({
      op: 'set',
      path: `tasks/${task.id}`,
      data: { ...task, status: 'dismissed', closedReason: 'rule_resolved', closedAt: clock.now },
    });
    summary.push({ field: ['tasks', task.id], remove: true });
    forget(task.id);
  }
  const resolved = new Set(diff.close.map((t) => t.id));
  for (const task of record.tasks.filter((t) => completing.has(t.id))) {
    // Kayıt koşulu kaldırdıysa `rule_resolved`: kayıt iptal edilirse görev geri gelir.
    const byRule = resolved.has(task.id);
    const closed: Task = {
      ...task,
      status: 'done',
      closedReason: byRule ? 'rule_resolved' : 'user',
      closedAt: clock.now,
      ...(change.userId !== undefined && { closedBy: change.userId }),
    };
    ops.push({ op: 'set', path: `tasks/${task.id}`, data: { ...closed } });
    summary.push({ field: ['tasks', task.id], remove: true });
    if (byRule) forget(task.id);
    else {
      nextTasks.set(task.id, closed);
      fields.push({ field: ['tasks', task.id], value: toAnimalTask(closed) });
    }
  }

  // Sayaç göstergesi: kalan okumaların en yenisi; iptal edilen okuma gösterimden de düşer.
  const latest = recent
    .filter((e) => e.hours !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.hours ?? 0) - (b.hours ?? 0))
    .at(-1);
  const { hourMeter: previous, ...rest } = record.equipment;
  const hourMeter =
    latest?.hours !== undefined ? { hours: latest.hours, asOf: latest.date } : undefined;
  const equipment = { ...rest, ...(hourMeter && { hourMeter }) };
  if (hourMeter?.hours !== previous?.hours || hourMeter?.asOf !== previous?.asOf)
    fields.push(
      hourMeter
        ? { field: ['hourMeter'], value: hourMeter }
        : { field: ['hourMeter'], remove: true },
    );

  if (fields.length > 0) ops.unshift({ op: 'update', path: `equipment/${equipment.id}`, fields });
  return { ops, summary, next: { equipment, recent, tasks: [...nextTasks.values()] } };
}
