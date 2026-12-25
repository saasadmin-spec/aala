import { addDays } from '../date';
import { deriveAnimal } from '../rules/deriveAnimal';
import type { Animal, AnimalIdentity, RecentEvent } from '../schemas/animal';
import { animalToDoc, toAnimalTask, type AnimalRecord } from '../schemas/animalDoc';
import type { EventOf } from '../schemas/events';
import type { Task } from '../schemas/task';
import { toCompactAnimal, toCompactTask } from '../summary';
import type { FieldWrite, WriteOp } from './ops';
import { TASK_HORIZON_DAYS, type PlanClock } from './replanAnimal';
import { taskIdFor } from './taskId';

/** Buzağı kimliği olaydan türetilir: aynı kayıt iki kez yazılırsa aynı hayvan üzerine yazılır. */
export const calfId = (eventId: string, index: number) => `calf-${eventId}-${index}`;

export const calfIdsOf = (e: EventOf<'calving'>): string[] =>
  e.payload.calves.flatMap((c, i) => (c.stillborn ? [] : [calfId(e.id, i)]));

/** Yeni hayvanın dokümanı, görevleri ve özet alanları (saf). */
export function createAnimal(
  identity: AnimalIdentity,
  clock: PlanClock,
  createdByEventId?: string,
  recent: readonly RecentEvent[] = [],
): { ops: WriteOp[]; summary: FieldWrite[] } {
  const { state, tasks: drafts } = deriveAnimal(identity, recent, clock.settings, clock.today);
  const animal = { ...identity, ...state, recent: [...recent] } as Animal;
  const horizon = addDays(clock.today, TASK_HORIZON_DAYS);
  const tasks: Task[] = drafts
    .filter((d) => d.dueDate <= horizon)
    .map((d) => ({ ...d, id: taskIdFor(d.dedupeKey), status: 'open' }));
  const record: AnimalRecord = {
    animal,
    tasks,
    ...(createdByEventId !== undefined && { createdByEventId }),
  };
  // Şema denetimi: yazılacak hayvan okunabilir olmalı.
  const doc = animalToDoc(record);
  tasks.forEach(toAnimalTask);
  return {
    ops: [
      { op: 'set', path: `animals/${identity.id}`, data: doc },
      ...tasks.map((t): WriteOp => ({ op: 'set', path: `tasks/${t.id}`, data: { ...t } })),
    ],
    summary: [
      { field: ['animals', identity.id], value: toCompactAnimal(animal) },
      ...tasks.map((t) => ({ field: ['tasks', t.id], value: toCompactTask(t) })),
    ],
  };
}

/** Doğum olayındaki canlı buzağılar (ölü doğum hayvan oluşturmaz). */
export function calvesOf(e: EventOf<'calving'>): AnimalIdentity[] {
  const damId = e.animalIds?.[0];
  return e.payload.calves.flatMap((calf, i) => {
    if (calf.stillborn) return [];
    return [
      {
        id: calfId(e.id, i),
        ...(calf.earTag !== undefined && {
          earTag: calf.earTag,
          shortTag: calf.earTag.slice(-4),
        }),
        ...(calf.name !== undefined && { name: calf.name }),
        aliases: [],
        sex: calf.sex,
        birthDate: e.date,
        ...(damId !== undefined && { damId }),
        active: true,
      },
    ];
  });
}
