import { buildAliasIndex } from './identity';
import { addDays, type ISODate } from './date';
import type { Animal } from './schemas/animal';
import {
  SUMMARY_OPEN_TASK_LIMIT,
  SUMMARY_SCHEMA_VERSION,
  type CompactAnimal,
  type CompactTask,
  type Summary,
} from './schemas/summary';
import { LIFECYCLE_STAGES, type LifecycleStage } from './schemas/primitives';
import type { Task } from './schemas/task';

export function toCompactTask(task: Task): CompactTask {
  const { ruleId, kind, dueDate, windowEnd, animalId, equipmentId, parcelId, leaseId } = task;
  return {
    ruleId,
    kind,
    dueDate,
    ...(windowEnd !== undefined && { windowEnd }),
    ...(animalId !== undefined && { animalId }),
    ...(equipmentId !== undefined && { equipmentId }),
    ...(parcelId !== undefined && { parcelId }),
    ...(leaseId !== undefined && { leaseId }),
    titleKey: task.titleKey,
    params: task.params,
    ...(task.status === 'snoozed' &&
      task.snoozedUntil !== undefined && { snoozedUntil: task.snoozedUntil }),
  };
}

export function toCompactAnimal(a: Animal): CompactAnimal {
  const until = [a.milkWithdrawalUntil, a.meatWithdrawalUntil]
    .filter((d): d is ISODate => d !== undefined)
    .sort()
    .at(-1);
  return {
    ...(a.shortTag !== undefined && { tag: a.shortTag }),
    ...(a.name !== undefined && { name: a.name }),
    ...(a.aliases.length > 0 && { aliases: a.aliases }),
    stage: a.stage,
    repro: a.repro,
    ...(a.sex === 'male' && { male: true as const }),
    ...(a.closeUp && { closeUp: true as const }),
    ...(until !== undefined && { withdrawalUntil: until }),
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
  version: number;
  updatedAt: string;
}

/** Hayvan ve görevlerden özet dokümanı kurar (saf). Pasif hayvanlar yer almaz. */
export function buildSummary({ animals, tasks, version, updatedAt }: BuildSummaryInput): Summary {
  return {
    schema: SUMMARY_SCHEMA_VERSION,
    version,
    updatedAt,
    animals: Object.fromEntries(
      animals.filter((a) => a.active).map((a) => [a.id, toCompactAnimal(a)]),
    ),
    tasks: Object.fromEntries(
      tasks
        .filter((t) => t.status === 'open' || t.status === 'snoozed')
        .map((t) => [t.id, toCompactTask(t)]),
    ),
  };
}

export type AnimalFlag = 'closeUp' | 'withdrawal';
export type TaskView = CompactTask & { id: string };
export type AnimalView = CompactAnimal & {
  id: string;
  flags: AnimalFlag[];
  /** Hayvanın en yakın görünür görev tarihi. */
  next?: ISODate;
};

export interface SummaryView {
  counts: Record<LifecycleStage, number>;
  animals: AnimalView[];
  /** Normalize edilmiş takma ad → hayvan kimliği (yalnızca çakışmasız anahtarlar). */
  aliasIndex: Record<string, string>;
  openTasks: TaskView[];
  equipmentDue: TaskView[];
}

/** Saklanan özetten ekranın okuduğu görünüm (saf): sayaçlar, işaretler, sıralı görevler. */
export function viewSummary(summary: Summary, today: ISODate): SummaryView {
  const visible: TaskView[] = Object.entries(summary.tasks)
    .filter(([, t]) => t.snoozedUntil === undefined || t.snoozedUntil <= today)
    .map(([id, t]) => ({ id, ...t }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));
  const next = new Map<string, ISODate>();
  for (const t of visible)
    if (t.animalId !== undefined && !next.has(t.animalId)) next.set(t.animalId, t.dueDate);

  const counts = Object.fromEntries(LIFECYCLE_STAGES.map((s) => [s, 0])) as SummaryView['counts'];
  const entries = Object.entries(summary.animals).sort(([a], [b]) => a.localeCompare(b));
  const animals: AnimalView[] = entries.map(([id, a]) => {
    counts[a.stage] += 1;
    const flags: AnimalFlag[] = [];
    if (a.closeUp) flags.push('closeUp');
    if (a.withdrawalUntil !== undefined && a.withdrawalUntil >= today) flags.push('withdrawal');
    const n = next.get(id);
    return { id, ...a, flags, ...(n !== undefined && { next: n }) };
  });

  const aliasIndex = buildAliasIndex(
    entries.map(([id, a]) => ({
      id,
      name: a.name,
      aliases: a.aliases ?? [],
      earTag: a.tag,
      active: true,
    })),
  ).index;

  return {
    counts,
    animals,
    aliasIndex,
    openTasks: visible.filter((t) => t.equipmentId === undefined).slice(0, SUMMARY_OPEN_TASK_LIMIT),
    equipmentDue: visible
      .filter((t) => t.equipmentId !== undefined)
      .slice(0, SUMMARY_OPEN_TASK_LIMIT),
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
