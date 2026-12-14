import { z } from 'zod';
import { EquipmentTypeSchema } from './business';
import { NonEmptyString, TimeSchema } from './primitives';

/**
 * İlk açılış ve kurulum kartı cevapları (`docs/10-onboarding.md`).
 * Her alan isteğe bağlıdır: cevaplanmayan soru "atlandı" sayılır ve kurulum kartına dönüşür.
 */
export const OnboardingAnswersSchema = z
  .object({
    farmName: NonEmptyString.optional(),
    province: NonEmptyString.optional(),
    district: NonEmptyString.optional(),
    logoAssetPath: NonEmptyString.optional(),
    activity: z.enum(['livestock', 'crop', 'both']).optional(),
    production: z.enum(['dairy', 'beef', 'both']).optional(),
    milkingsPerDay: z.union([z.literal(2), z.literal(3)]).optional(),
    milkingTimes: z.array(TimeSchema).min(2).max(3).optional(),
    milkMeasurement: z
      .enum(['none', 'mechanical_meter', 'electronic_meter', 'tank_only'])
      .optional(),
    testDayFrequency: z.enum(['every_milking', 'weekly', 'twice_monthly', 'monthly']).optional(),
    herdSizeBand: z.enum(['1-20', '21-50', '51-150', '150+']).optional(),
    parcelCountBand: z.enum(['1-5', '6-20', '20+']).optional(),
    landTenure: z.enum(['owned', 'leased', 'both']).optional(),
    // kurulum kartlarından gelenler
    feedSupply: z.enum(['bought_tmr', 'own_mix', 'own_production']).optional(),
    breed: NonEmptyString.optional(),
    inseminationBy: z
      .object({
        kind: z.enum(['vet', 'technician', 'bull']),
        names: z.array(NonEmptyString),
      })
      .strict()
      .optional(),
    equipment: z.array(EquipmentTypeSchema).optional(),
    milkBuyer: NonEmptyString.optional(),
  })
  .strict()
  .refine(
    (a) =>
      a.milkingsPerDay === undefined ||
      a.milkingTimes === undefined ||
      a.milkingTimes.length === a.milkingsPerDay,
    { path: ['milkingTimes'], message: 'Sağım saatleri sayısı günlük sağım sayısına eşit olmalı' },
  );
export type OnboardingAnswers = z.infer<typeof OnboardingAnswersSchema>;

export const ModulesSchema = z.object({ livestock: z.boolean(), crop: z.boolean() }).strict();
export type Modules = z.infer<typeof ModulesSchema>;

export const FeaturesSchema = z
  .object({
    milking: z.boolean(),
    milkingMode: z.boolean(),
    fattening: z.boolean(),
    feedCostFromInvoices: z.boolean(),
  })
  .strict();
export type Features = z.infer<typeof FeaturesSchema>;

export const OnboardingStateSchema = z
  .object({
    completedSteps: z.array(NonEmptyString),
    skipped: z.array(NonEmptyString),
    completedAt: NonEmptyString.optional(),
  })
  .strict();
export type OnboardingState = z.infer<typeof OnboardingStateSchema>;

/** Tenant dokümanından `applyOnboarding`'in okuduğu kısım. */
export const TenantConfigSchema = z
  .object({
    modules: ModulesSchema,
    features: FeaturesSchema,
    onboarding: OnboardingStateSchema.optional(),
  })
  .strict();
export type TenantConfig = z.infer<typeof TenantConfigSchema>;
