import type { AnimalRecord } from '../schemas/animalDoc';
import { SUMMARY_SCHEMA_VERSION, type Summary } from '../schemas/summary';
import type { Task } from '../schemas/task';
import { buildSummary, toCompactAnimal, toCompactTask } from '../summary';
import { summaryOp, type FieldWrite, type WriteOp } from './ops';
import { replanAnimal, type PlanClock } from './replanAnimal';

export interface MaintenanceInput extends PlanClock {
  /** Aktif hayvanların TAMAMI ve sunucudan okunmuş olmalı; eksik liste özetten hayvan siler. */
  animals: readonly AnimalRecord[];
  /** Geçerli özet; eski biçimdeyse ya da yoksa `undefined` (baştan kurulur). */
  summary: Summary | undefined;
  /** Yalnızca baştan kurarken: hayvana bağlı olmayan açık görevler (kurulum, ekipman). */
  otherTasks?: readonly Task[];
}

/** Anahtar sırasından bağımsız karşılaştırma (Firestore harita sırasını korumaz). */
function stable(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

function reconcile(
  field: 'animals' | 'tasks',
  current: Record<string, unknown>,
  wanted: Record<string, unknown>,
  removable: (id: string) => boolean,
): FieldWrite[] {
  const out: FieldWrite[] = [];
  for (const [id, value] of Object.entries(wanted))
    if (stable(current[id]) !== stable(value)) out.push({ field: [field, id], value });
  for (const id of Object.keys(current))
    if (!(id in wanted) && removable(id)) out.push({ field: [field, id], remove: true });
  return out;
}

/**
 * Günün ilk açılışında (K025): zamana bağlı görevleri üretir ve özeti hayvan dokümanlarıyla
 * uzlaştırır. Yalnızca farkları yazar; aynı gün tekrar çalışması zararsızdır (saf).
 */
export function planMaintenance(input: MaintenanceInput): WriteOp[] {
  const plans = input.animals.map((record) => replanAnimal(record, {}, input));
  const records = plans.map((p) => p.next);
  const animalTasks = records.flatMap((r) =>
    r.tasks.filter((t) => t.status === 'open' || t.status === 'snoozed'),
  );
  // Özet aşağıda bütünüyle uzlaştırıldığı için hayvan planlarının özet alanları kullanılmaz.
  const ops = plans.flatMap((p) => p.ops);
  const stamp: FieldWrite = { field: ['maintainedOn'], value: input.today };

  if (!input.summary) {
    const tasks = [...animalTasks, ...(input.otherTasks ?? [])];
    const built = buildSummary({
      animals: records.map((r) => r.animal),
      tasks,
      version: 0,
      updatedAt: input.now,
    });
    ops.push(
      summaryOp(
        [
          stamp,
          { field: ['schema'], value: SUMMARY_SCHEMA_VERSION },
          { field: ['animals'], value: built.animals },
          { field: ['tasks'], value: built.tasks },
          // Eski biçimin alanları.
          ...['counts', 'aliasIndex', 'openTasks', 'equipmentDue'].map((key) => ({
            field: [key],
            remove: true as const,
          })),
        ],
        input.now,
      ),
    );
    return ops;
  }

  const wantedAnimals = Object.fromEntries(
    records.filter((r) => r.animal.active).map((r) => [r.animal.id, toCompactAnimal(r.animal)]),
  );
  const wantedTasks = Object.fromEntries(animalTasks.map((t) => [t.id, toCompactTask(t)]));
  const existing = input.summary.tasks;
  ops.push(
    summaryOp(
      [
        stamp,
        ...reconcile('animals', input.summary.animals, wantedAnimals, () => true),
        // Hayvana bağlı olmayan görevler (kurulum, ekipman) korunur.
        ...reconcile('tasks', existing, wantedTasks, (id) => existing[id]?.animalId !== undefined),
      ],
      input.now,
    ),
  );
  return ops;
}
