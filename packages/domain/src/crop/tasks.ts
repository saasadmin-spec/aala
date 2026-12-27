import { diffTasks } from '../rules/diffTasks';
import type { FieldWrite, WriteOp } from '../record/ops';
import { taskIdFor } from '../record/taskId';
import type { Task, TaskDraft } from '../schemas/task';
import { toCompactTask } from '../summary';

/**
 * Parsel ve kira görevlerini taslaklarla eşitler (saf). `existing`, hedefin `tasks`
 * koleksiyonundaki görevleridir. `creatable` yalnızca yeni görevleri süzer: eski açık görev kalır.
 */
export function syncTasks(
  existing: readonly Task[],
  drafts: readonly TaskDraft[],
  now: string,
  creatable: (draft: TaskDraft) => boolean = () => true,
): { ops: WriteOp[]; summary: FieldWrite[] } {
  const ops: WriteOp[] = [];
  const summary: FieldWrite[] = [];
  const write = (task: Task) => {
    ops.push({ op: 'set', path: `tasks/${task.id}`, data: { ...task } });
    summary.push({ field: ['tasks', task.id], value: toCompactTask(task) });
  };
  const diff = diffTasks(existing, drafts);
  for (const d of diff.create.filter(creatable))
    write({ ...d, id: taskIdFor(d.dedupeKey), status: 'open' });
  for (const { id, draft } of diff.update) {
    const old = existing.find((t) => t.id === id)!;
    write({
      ...draft,
      id,
      status: old.status,
      ...(old.snoozedUntil !== undefined && { snoozedUntil: old.snoozedUntil }),
    });
  }
  for (const task of diff.close) {
    ops.push({
      op: 'set',
      path: `tasks/${task.id}`,
      data: { ...task, status: 'dismissed', closedReason: 'rule_resolved', closedAt: now },
    });
    summary.push({ field: ['tasks', task.id], remove: true });
  }
  return { ops, summary };
}
