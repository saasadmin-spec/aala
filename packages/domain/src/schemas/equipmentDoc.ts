import { z } from 'zod';
import { EquipmentSchema, type Equipment } from './business';
import { ISODateSchema, NonEmptyString, NonNegativeNumber } from './primitives';
import { toAnimalTask, AnimalTaskSchema } from './animalDoc';
import type { Task } from './task';

/** Kural motorunun gördüğü ekipman olayı: olay dokümanının kompakt özeti. */
export const EquipmentEventSchema = z
  .object({
    id: NonEmptyString,
    type: z.enum(['maintenance_done', 'breakdown', 'hour_meter']),
    date: ISODateSchema,
    planId: NonEmptyString.optional(),
    hours: NonNegativeNumber.optional(),
  })
  .strict();
export type EquipmentEvent = z.infer<typeof EquipmentEventSchema>;

/**
 * `equipment/{id}` dokümanı: ekipman alanları + `recent` ve `tasks` haritaları (hayvandaki gibi,
 * K025). Kayıt sırasında olay sorgusu gerekmez, çevrimdışı yazmalar anahtar bazında birleşir.
 */
const Extras = z.object({
  recent: z.record(z.string(), EquipmentEventSchema.omit({ id: true })).default({}),
  tasks: z.record(z.string(), AnimalTaskSchema).default({}),
});

export interface EquipmentRecord {
  equipment: Equipment;
  recent: EquipmentEvent[];
  tasks: Task[];
}

export function equipmentFromDoc(data: unknown): EquipmentRecord {
  const raw = z.record(z.string(), z.unknown()).parse(data);
  const { recent, tasks, ...rest } = raw;
  const extras = Extras.parse({ recent, tasks });
  const equipment = EquipmentSchema.parse(rest);
  return {
    equipment,
    recent: Object.entries(extras.recent).map(([id, e]) => ({ id, ...e })),
    tasks: Object.entries(extras.tasks).map(([id, t]) => ({
      id,
      ...t,
      equipmentId: equipment.id,
    })),
  };
}

export function equipmentToDoc({ equipment, recent, tasks }: EquipmentRecord) {
  return {
    ...equipment,
    recent: Object.fromEntries(recent.map(({ id, ...e }) => [id, e])),
    tasks: Object.fromEntries(tasks.map((t) => [t.id, toAnimalTask(t)])),
  };
}
