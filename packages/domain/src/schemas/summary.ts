import { z } from 'zod';
import {
  ISODateSchema,
  LifecycleStageSchema,
  NonEmptyString,
  ReproStatusSchema,
  TimestampSchema,
} from './primitives';
import { TaskFields } from './task';

/**
 * Ana ekran dokümanı `tenants/{t}/summary/current` (tek canlı dinleyici), sürüm 2.
 * Hayvan ve görevler kimlikle anahtarlanan haritalardır: yazar yalnızca değişen anahtarı günceller,
 * böylece çevrimdışı iki cihazın kayıtları birbirini ezmeden birleşir (K025).
 * Sayaçlar ve takma ad dizini saklanmaz; okuma anında `viewSummary` hesaplar.
 * Boyut bütçesi: hayvan başına ≤ 400 bayt, 300 hayvan < 150 KB (`size.ts`).
 */
export const SUMMARY_SCHEMA_VERSION = 2;

export const CompactAnimalSchema = z
  .object({
    /** shortTag; küpesiz buzağıda yok. */
    tag: z
      .string()
      .regex(/^\d{4}$/)
      .optional(),
    name: NonEmptyString.optional(),
    /** Boşsa alan hiç yazılmaz. */
    aliases: z.array(NonEmptyString).min(1).optional(),
    stage: LifecycleStageSchema,
    repro: ReproStatusSchema,
    /** Yalnızca erkeklerde; elle kayıt formu ve uyarılar için. */
    male: z.literal(true).optional(),
    closeUp: z.literal(true).optional(),
    /** Süt/et arınmasının geç olanı; işaret okuma anında hesaplanır. */
    withdrawalUntil: ISODateSchema.optional(),
  })
  .strict();
export type CompactAnimal = z.infer<typeof CompactAnimalSchema>;

export const CompactTaskSchema = z
  .object({
    ruleId: TaskFields.ruleId,
    kind: TaskFields.kind,
    dueDate: TaskFields.dueDate,
    windowEnd: TaskFields.windowEnd,
    animalId: TaskFields.animalId,
    equipmentId: TaskFields.equipmentId,
    parcelId: TaskFields.parcelId,
    leaseId: TaskFields.leaseId,
    titleKey: TaskFields.titleKey,
    params: TaskFields.params,
    /** Ertelenmiş görev bu tarihe kadar gösterilmez. */
    snoozedUntil: ISODateSchema.optional(),
  })
  .strict();
export type CompactTask = z.infer<typeof CompactTaskSchema>;

/** Ekranda gösterilen en yakın açık görev sayısı (docs/03). */
export const SUMMARY_OPEN_TASK_LIMIT = 50;

export const SummarySchema = z
  .object({
    schema: z.literal(SUMMARY_SCHEMA_VERSION),
    /** Her yazmada `increment(1)` ile artar. */
    version: z.number().int().nonnegative(),
    updatedAt: TimestampSchema,
    /** Günlük bakımın son çalıştığı gün. */
    maintainedOn: ISODateSchema.optional(),
    /** Hayvan kimliği → kompakt hayvan (yalnızca aktifler). */
    animals: z.record(z.string(), CompactAnimalSchema),
    /** Görev kimliği → açık veya ertelenmiş görev. */
    tasks: z.record(z.string(), CompactTaskSchema),
    kpi: z
      .object({
        asOf: ISODateSchema,
        values: z.record(z.string(), z.number().nullable()),
        n: z.record(z.string(), z.number().int().nonnegative()),
      })
      .strict()
      .optional(),
    parcels: z
      .array(
        z
          .object({ id: NonEmptyString, name: NonEmptyString, aliases: z.array(NonEmptyString) })
          .strict(),
      )
      .optional(),
  })
  .strict();
export type Summary = z.infer<typeof SummarySchema>;
