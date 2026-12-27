import type { ISODate } from '../date';
import { toAnimalTask } from '../schemas/animalDoc';
import { TaskSchema, type Task } from '../schemas/task';
import { toCompactTask } from '../summary';
import { summaryOp, type WriteOp } from './ops';

export type TaskAction =
  { type: 'done' } | { type: 'dismiss' } | { type: 'snooze'; until: ISODate };

/** Kullanıcının görevi tamamlaması, silmesi veya ertelemesi: görev, hayvan kopyası ve özet (saf). */
export function planTaskAction(
  task: Task,
  action: TaskAction,
  by: { userId: string; now: string },
): WriteOp[] {
  const next: Task = TaskSchema.parse(
    action.type === 'snooze'
      ? { ...task, status: 'snoozed', snoozedUntil: action.until }
      : {
          ...task,
          status: action.type === 'done' ? 'done' : 'dismissed',
          closedBy: by.userId,
          closedAt: by.now,
          closedReason: 'user',
        },
  );
  const open = next.status === 'snoozed';
  const ops: WriteOp[] = [{ op: 'set', path: `tasks/${task.id}`, data: { ...next } }];
  if (task.animalId !== undefined)
    ops.push({
      op: 'update',
      path: `animals/${task.animalId}`,
      fields: [{ field: ['tasks', task.id], value: toAnimalTask(next) }],
    });
  if (task.equipmentId !== undefined)
    ops.push({
      op: 'update',
      path: `equipment/${task.equipmentId}`,
      fields: [{ field: ['tasks', task.id], value: toAnimalTask(next) }],
    });
  ops.push(
    summaryOp(
      [
        open
          ? { field: ['tasks', task.id], value: toCompactTask(next) }
          : { field: ['tasks', task.id], remove: true },
      ],
      by.now,
    ),
  );
  return ops;
}
