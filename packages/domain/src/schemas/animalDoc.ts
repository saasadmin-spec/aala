import { z } from 'zod';
import { sortTimeline } from '../rules/timeline';
import { AnimalSchema, RecentEventSchema, type Animal } from './animal';
import { NonEmptyString, ISODateSchema } from './primitives';
import { TaskFields, type Task } from './task';

/**
 * `animals/{id}` dokümanının saklanan biçimi (K025). `recent` ve `tasks` haritadır: çevrimdışı iki
 * cihazın aynı hayvana yazdığı kayıtlar anahtar bazında birleşir. Kural motoru `Animal` görür.
 */
const StoredRecentSchema = RecentEventSchema.omit({ id: true });

/** Hayvanın görevlerinin kompakt kopyası: `diffTasks` ek okuma yapmadan çalışır. */
export const AnimalTaskSchema = z
  .object({
    ruleId: TaskFields.ruleId,
    dedupeKey: TaskFields.dedupeKey,
    kind: TaskFields.kind,
    dueDate: TaskFields.dueDate,
    windowEnd: TaskFields.windowEnd,
    titleKey: TaskFields.titleKey,
    params: TaskFields.params,
    protocolRef: TaskFields.protocolRef,
    status: z.enum(['open', 'done', 'snoozed', 'dismissed']),
    snoozedUntil: ISODateSchema.optional(),
    closedReason: z.enum(['user', 'rule_resolved']).optional(),
  })
  .strict();
export type AnimalTask = z.infer<typeof AnimalTaskSchema>;

const AnimalDocExtras = z.object({
  recent: z.record(z.string(), StoredRecentSchema).default({}),
  tasks: z.record(z.string(), AnimalTaskSchema).default({}),
  /** Buzağıyı oluşturan doğum olayı; olay yazabilen roller bu sayede hayvan ekleyebilir. */
  createdByEventId: NonEmptyString.optional(),
});

export interface AnimalRecord {
  animal: Animal;
  /** Görev kimliği dahil; `diffTasks` girdisi. */
  tasks: Task[];
  createdByEventId?: string;
}

export function animalFromDoc(data: unknown): AnimalRecord {
  const raw = z.record(z.string(), z.unknown()).parse(data);
  const { recent, tasks, createdByEventId, ...rest } = raw;
  const extras = AnimalDocExtras.parse({ recent, tasks, createdByEventId });
  const timeline = sortTimeline(Object.entries(extras.recent).map(([id, e]) => ({ id, ...e })));
  const animal = AnimalSchema.parse({ ...rest, recent: timeline });
  return {
    animal,
    tasks: Object.entries(extras.tasks).map(([id, t]) => ({ id, ...t, animalId: animal.id })),
    ...(extras.createdByEventId !== undefined && { createdByEventId: extras.createdByEventId }),
  };
}

export function toAnimalTask(task: Task): AnimalTask {
  return AnimalTaskSchema.parse({
    ruleId: task.ruleId,
    dedupeKey: task.dedupeKey,
    kind: task.kind,
    dueDate: task.dueDate,
    ...(task.windowEnd !== undefined && { windowEnd: task.windowEnd }),
    titleKey: task.titleKey,
    params: task.params,
    ...(task.protocolRef !== undefined && { protocolRef: task.protocolRef }),
    status: task.status,
    ...(task.snoozedUntil !== undefined && { snoozedUntil: task.snoozedUntil }),
    ...(task.closedReason !== undefined && { closedReason: task.closedReason }),
  });
}

export function animalToDoc({ animal, tasks, createdByEventId }: AnimalRecord) {
  const { recent, ...rest } = animal;
  return {
    ...rest,
    recent: Object.fromEntries(recent.map(({ id, ...e }) => [id, e])),
    tasks: Object.fromEntries(tasks.map((t) => [t.id, toAnimalTask(t)])),
    ...(createdByEventId !== undefined && { createdByEventId }),
  };
}
