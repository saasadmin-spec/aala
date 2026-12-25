import type { Task, TaskDraft } from '../schemas/task';

export interface TaskDiff {
  create: TaskDraft[];
  /** Aynı görev, değişen alanlar (ör. ayar değişince kayan tarih). */
  update: { id: string; draft: TaskDraft }[];
  /** Koşulu ortadan kalkan açık görevler: `dismissed`, `closedReason: 'rule_resolved'`. */
  close: Task[];
  unchanged: Task[];
}

const fingerprint = (t: TaskDraft | Task): string =>
  JSON.stringify([
    t.kind,
    t.dueDate,
    t.windowEnd ?? null,
    t.titleKey,
    t.protocolRef ?? null,
    Object.entries(t.params).sort(([a], [b]) => a.localeCompare(b)),
  ]);

/**
 * Var olan görevlerle yeni taslakları karşılaştırır (saf). `existing` ve `drafts` aynı kapsamda
 * olmalı (tek hayvan veya tek ekipman), yoksa kapsam dışındaki görevler kapatılır.
 * `suppressedKeys` ve `existing` içindeki kullanıcının kapattığı görevler yeniden üretilmez.
 * Kural motorunun kapattığı (`rule_resolved`) görev ise koşul geri dönerse yeniden oluşur.
 */
export function diffTasks(
  existing: readonly Task[],
  drafts: readonly TaskDraft[],
  suppressedKeys: readonly string[] = [],
): TaskDiff {
  const suppressed = new Set(suppressedKeys);
  const open = new Map<string, Task>();
  const diff: TaskDiff = { create: [], update: [], close: [], unchanged: [] };
  for (const t of existing) {
    if (t.status === 'open' || t.status === 'snoozed') {
      if (open.has(t.dedupeKey)) diff.close.push(t);
      else open.set(t.dedupeKey, t);
    } else if (t.closedReason !== 'rule_resolved') suppressed.add(t.dedupeKey);
  }
  const seen = new Set<string>();
  for (const draft of drafts) {
    if (seen.has(draft.dedupeKey)) continue;
    seen.add(draft.dedupeKey);
    const current = open.get(draft.dedupeKey);
    if (!current) {
      if (!suppressed.has(draft.dedupeKey)) diff.create.push(draft);
    } else if (fingerprint(current) === fingerprint(draft)) diff.unchanged.push(current);
    else diff.update.push({ id: current.id, draft });
  }
  for (const [key, task] of open) if (!seen.has(key)) diff.close.push(task);
  return diff;
}
