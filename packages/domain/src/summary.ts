import { buildAliasIndex } from './identity';
import { addDays, type ISODate } from './date';
import type { Animal } from './schemas/animal';
import {
  SUMMARY_OPEN_TASK_LIMIT,
  type CompactAnimal,
  type CompactTask,
  type Summary,
} from './schemas/summary';
import { LIFECYCLE_STAGES } from './schemas/primitives';
import type { Task } from './schemas/task';

export function toCompactTask(task: Task): CompactTask {
  const {
    id,
    ruleId,
    kind,
    dueDate,
    windowEnd,
    animalId,
    equipmentId,
    parcelId,
    leaseId,
    titleKey,
    params,
  } = task;
  return {
    id,
    ruleId,
    kind,
    dueDate,
    ...(windowEnd !== undefined && { windowEnd }),
    ...(animalId !== undefined && { animalId }),
    ...(equipmentId !== undefined && { equipmentId }),
    ...(parcelId !== undefined && { parcelId }),
    ...(leaseId !== undefined && { leaseId }),
    titleKey,
    params,
  };
}

/** Arınma bitiş tarihi bugün dahil bugüne eşit veya sonrasıysa hayvan arınma süresindedir. */
export function isInWithdrawal(
  animal: Pick<Animal, 'milkWithdrawalUntil' | 'meatWithdrawalUntil'>,
  today: ISODate,
): boolean {
  return [animal.milkWithdrawalUntil, animal.meatWithdrawalUntil].some(
    (d) => d !== undefined && d >= today,
  );
}

export interface BuildSummaryInput {
  animals: readonly Animal[];
  /** Açık ve ertelenmiş görevler; kapalı olanlar yok sayılır. */
  tasks: readonly Task[];
  today: ISODate;
  version: number;
  updatedAt: string;
}

/**
 * Hayvan ve görevlerden özet dokümanı kurar (saf). Pasif hayvanlar listede yer almaz.
 * Ertelenmiş görev `snoozedUntil` geçene kadar özette görünmez. En yakın 50 açık görev vade sırasıyla tutulur.
 */
export function buildSummary({
  animals,
  tasks,
  today,
  version,
  updatedAt,
}: BuildSummaryInput): Summary {
  const active = animals.filter((a) => a.active);
  const visible = tasks
    .filter(
      (t) =>
        t.status === 'open' ||
        (t.status === 'snoozed' && t.snoozedUntil !== undefined && t.snoozedUntil <= today),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));

  const nextByAnimal = new Map<string, ISODate>();
  for (const t of visible) {
    if (t.animalId !== undefined && !nextByAnimal.has(t.animalId))
      nextByAnimal.set(t.animalId, t.dueDate);
  }

  const counts = Object.fromEntries(LIFECYCLE_STAGES.map((s) => [s, 0])) as Summary['counts'];
  const compact: CompactAnimal[] = active.map((a) => {
    counts[a.stage] += 1;
    const flags: CompactAnimal['flags'] = [];
    if (a.closeUp) flags.push('closeUp');
    if (isInWithdrawal(a, today)) flags.push('withdrawal');
    const next = nextByAnimal.get(a.id);
    return {
      id: a.id,
      tag: a.shortTag,
      ...(a.name !== undefined && { name: a.name }),
      stage: a.stage,
      repro: a.repro,
      ...(flags.length > 0 && { flags }),
      ...(next !== undefined && { next }),
    };
  });

  const equipmentDue = visible
    .filter((t) => t.equipmentId !== undefined)
    .slice(0, SUMMARY_OPEN_TASK_LIMIT);
  const openTasks = visible
    .filter((t) => t.equipmentId === undefined)
    .slice(0, SUMMARY_OPEN_TASK_LIMIT);

  return {
    version,
    updatedAt,
    counts,
    animals: compact,
    aliasIndex: buildAliasIndex(active).index,
    openTasks: openTasks.map(toCompactTask),
    equipmentDue: equipmentDue.map(toCompactTask),
  };
}

/** Görevin gecikmiş sayılıp sayılmayacağı: vade bugünden önceyse (okuma anında, yazılmaz). */
export function isOverdue(task: Pick<CompactTask, 'dueDate'>, today: ISODate): boolean {
  return task.dueDate < today;
}

/** `today`'den itibaren `days` gün içindeki görevler (Bugün listesi pencereleri için). */
export function isDueWithin(
  task: Pick<CompactTask, 'dueDate'>,
  today: ISODate,
  days: number,
): boolean {
  return task.dueDate >= today && task.dueDate <= addDays(today, days);
}
