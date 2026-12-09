import { z } from 'zod';
import {
  ISODateSchema,
  LIFECYCLE_STAGES,
  LifecycleStageSchema,
  NonEmptyString,
  ReproStatusSchema,
  TimestampSchema,
} from './primitives';
import { TaskFields } from './task';

/**
 * Ana ekran dokümanı `tenants/{t}/summary/current` (tek canlı dinleyici). Firestore iç içe diziyi
 * desteklemediğinden kompakt hayvan bir tuple değil, kısa alanlı nesnedir.
 * Boyut bütçesi: hayvan başına ≤ 400 bayt, 300 hayvan < 150 KB (`size.ts`).
 */
export const ANIMAL_FLAGS = ['closeUp', 'withdrawal'] as const;

export const CompactAnimalSchema = z
  .object({
    id: NonEmptyString,
    /** shortTag */
    tag: z.string().regex(/^\d{4}$/),
    name: NonEmptyString.optional(),
    stage: LifecycleStageSchema,
    repro: ReproStatusSchema,
    /** Boşsa alan hiç yazılmaz. */
    flags: z.array(z.enum(ANIMAL_FLAGS)).min(1).optional(),
    /** Hayvanın en yakın açık görev tarihi. */
    next: ISODateSchema.optional(),
  })
  .strict();
export type CompactAnimal = z.infer<typeof CompactAnimalSchema>;

export const CompactTaskSchema = z
  .object({
    id: NonEmptyString,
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
  })
  .strict();
export type CompactTask = z.infer<typeof CompactTaskSchema>;

/** Özette tutulan en yakın açık görev sayısı (docs/03). */
export const SUMMARY_OPEN_TASK_LIMIT = 50;

const StageCounts = z.object(
  Object.fromEntries(LIFECYCLE_STAGES.map((s) => [s, z.number().int().nonnegative()])) as Record<
    (typeof LIFECYCLE_STAGES)[number],
    z.ZodNumber
  >,
);

export const SummarySchema = z
  .object({
    /** Her yazmada artar; çakışmada toleranslı (K005). */
    version: z.number().int().nonnegative(),
    updatedAt: TimestampSchema,
    counts: StageCounts,
    animals: z.array(CompactAnimalSchema),
    /** Normalize edilmiş takma ad → hayvan kimliği (yalnızca çakışmasız anahtarlar). */
    aliasIndex: z.record(z.string(), NonEmptyString),
    openTasks: z.array(CompactTaskSchema).max(SUMMARY_OPEN_TASK_LIMIT),
    kpi: z
      .object({
        asOf: ISODateSchema,
        values: z.record(z.string(), z.number().nullable()),
        n: z.record(z.string(), z.number().int().nonnegative()),
      })
      .strict()
      .optional(),
    equipmentDue: z.array(CompactTaskSchema).max(SUMMARY_OPEN_TASK_LIMIT),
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
