import { addDays, type ISODate } from '../date';
import { deriveAnimal } from '../rules/deriveAnimal';
import { diffTasks } from '../rules/diffTasks';
import { sortTimeline } from '../rules/timeline';
import type { Warning } from '../rules/types';
import {
  RECENT_EVENT_LIMIT,
  type Animal,
  type AnimalIdentity,
  type RecentEvent,
} from '../schemas/animal';
import { toAnimalTask, type AnimalRecord } from '../schemas/animalDoc';
import type { Settings } from '../schemas/settings';
import type { Task, TaskDraft } from '../schemas/task';
import { toCompactAnimal, toCompactTask } from '../summary';
import type { FieldWrite, WriteOp } from './ops';
import { taskIdFor } from './taskId';

/** Yalnızca bu süre içinde vadesi gelen görevler yazılır; kalanı günlük bakım ekler. */
export const TASK_HORIZON_DAYS = 30;

export interface PlanClock {
  settings: Settings;
  today: ISODate;
  /** ISO zaman damgası (ofsetli). */
  now: string;
}

export interface AnimalChange {
  /** Değişen kimlik alanları (grup, aktiflik…). */
  identity?: Partial<AnimalIdentity>;
  add?: readonly RecentEvent[];
  removeIds?: readonly string[];
  /** "Yapıldı" denen görevler; kayıtla aynı batch'te kapanır. */
  completeTaskIds?: readonly string[];
  /** `completeTaskIds` için kapatan kullanıcı. */
  userId?: string;
}

export interface AnimalPlan {
  ops: WriteOp[];
  summary: FieldWrite[];
  warnings: Warning[];
  next: AnimalRecord;
}

const DERIVED_KEYS = [
  'stage',
  'closeUp',
  'repro',
  'lactationNo',
  'lastCalvingDate',
  'lastInseminationDate',
  'expectedCalvingDate',
  'milkWithdrawalUntil',
  'meatWithdrawalUntil',
  'derivedAt',
] as const;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function mergeTimeline(current: readonly RecentEvent[], change: AnimalChange) {
  const byId = new Map(current.map((e) => [e.id, e]));
  for (const id of change.removeIds ?? []) byId.delete(id);
  for (const e of change.add ?? []) byId.set(e.id, e);
  const all = sortTimeline([...byId.values()]);
  const dropped = all.slice(0, Math.max(0, all.length - RECENT_EVENT_LIMIT));
  return { recent: all.slice(dropped.length), dropped };
}

const fromDraft = (draft: TaskDraft, previous?: Task): Task => ({
  ...draft,
  id: previous?.id ?? taskIdFor(draft.dedupeKey),
  status: previous?.status ?? 'open',
  ...(previous?.snoozedUntil !== undefined && { snoozedUntil: previous.snoozedUntil }),
});

/**
 * Bir hayvanın yeni durumunu hesaplar ve yalnızca değişen alanları yazan planı üretir (saf).
 * Olay kaydı, iptal ve günlük bakım aynı yolu kullanır.
 */
export function replanAnimal(
  record: AnimalRecord,
  change: AnimalChange,
  clock: PlanClock,
): AnimalPlan {
  const before = record.animal;
  const { recent, dropped } = mergeTimeline(before.recent, change);
  // Kırpılan doğumlar sayacı küçültmesin (K024).
  const calvings = dropped.filter((e) => e.type === 'calving').length;

  const identity = {
    ...before,
    ...change.identity,
    ...(calvings > 0 && { priorLactations: (before.priorLactations ?? 0) + calvings }),
  };
  const {
    state,
    tasks: drafts,
    warnings,
  } = deriveAnimal(identity, recent, clock.settings, clock.today);

  const after: Animal = { ...identity, recent } as Animal;
  for (const key of DERIVED_KEYS) {
    if (state[key] === undefined) delete after[key];
    else Object.assign(after, { [key]: state[key] });
  }

  const animalFields: FieldWrite[] = [];
  const identityKeys = [...Object.keys(change.identity ?? {}), 'priorLactations'];
  for (const key of [...identityKeys, ...DERIVED_KEYS] as (keyof Animal)[]) {
    if (same(before[key], after[key])) continue;
    animalFields.push(
      after[key] === undefined
        ? { field: [key], remove: true }
        : { field: [key], value: after[key] },
    );
  }
  for (const e of [...dropped, ...(change.removeIds ?? []).map((id) => ({ id }))])
    animalFields.push({ field: ['recent', e.id], remove: true });
  for (const { id, ...rest } of change.add ?? [])
    if (recent.some((e) => e.id === id)) animalFields.push({ field: ['recent', id], value: rest });

  const ops: WriteOp[] = [];
  const summary: FieldWrite[] = [];
  const nextTasks = new Map(record.tasks.map((t) => [t.id, t]));
  const writeTask = (task: Task) => {
    nextTasks.set(task.id, task);
    ops.push({ op: 'set', path: `tasks/${task.id}`, data: { ...task } });
    animalFields.push({ field: ['tasks', task.id], value: toAnimalTask(task) });
    summary.push({ field: ['tasks', task.id], value: toCompactTask(task) });
  };
  const forget = (id: string) => {
    nextTasks.delete(id);
    animalFields.push({ field: ['tasks', id], remove: true });
  };

  const diff = diffTasks(record.tasks, drafts);
  const completing = new Set(change.completeTaskIds ?? []);
  const done = record.tasks.filter((t) => completing.has(t.id));
  const resolved = new Set(diff.close.map((t) => t.id));
  const notDone = <T extends { id: string }>(t: T) => !completing.has(t.id);
  diff.update = diff.update.filter(notDone);
  diff.close = diff.close.filter(notDone);
  const horizon = addDays(clock.today, TASK_HORIZON_DAYS);
  for (const draft of diff.create)
    if (draft.dueDate <= horizon) writeTask(fromDraft({ ...draft, animalId: before.id }));
  for (const { id, draft } of diff.update)
    writeTask(fromDraft({ ...draft, animalId: before.id }, nextTasks.get(id)));
  for (const task of diff.close) {
    ops.push({
      op: 'set',
      path: `tasks/${task.id}`,
      data: { ...task, status: 'dismissed', closedReason: 'rule_resolved', closedAt: clock.now },
    });
    summary.push({ field: ['tasks', task.id], remove: true });
    forget(task.id);
  }
  for (const task of done) {
    // Kayıt koşulu zaten kaldırdıysa `rule_resolved`: kayıt iptal edilirse görev geri gelir.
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
      animalFields.push({ field: ['tasks', task.id], value: toAnimalTask(closed) });
    }
  }
  // Kullanıcının kapattığı görevin anahtarı, koşul sürdükçe saklanır; sonra atılır.
  const live = new Set(drafts.map((d) => d.dedupeKey));
  for (const t of record.tasks)
    if (
      !completing.has(t.id) &&
      (t.status === 'done' || t.status === 'dismissed') &&
      !live.has(t.dedupeKey)
    )
      forget(t.id);

  if (!after.active) summary.push({ field: ['animals', before.id], remove: true });
  else if (!before.active || !same(toCompactAnimal(before), toCompactAnimal(after)))
    summary.push({ field: ['animals', before.id], value: toCompactAnimal(after) });

  // Yalnızca hesaplama tarihi değiştiyse yazma (yoksa günlük bakım her hayvanı yeniden yazar).
  if (animalFields.some((f) => f.field[0] !== 'derivedAt'))
    ops.unshift({ op: 'update', path: `animals/${before.id}`, fields: animalFields });

  return {
    ops,
    summary,
    warnings,
    next: { ...record, animal: after, tasks: [...nextTasks.values()] },
  };
}
