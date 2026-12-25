import { z } from 'zod';
import {
  EarTagSchema,
  ISODateSchema,
  LifecycleStageSchema,
  NonEmptyString,
  PositiveNumber,
  ReproStatusSchema,
  SexSchema,
} from './primitives';

/** Hayvan başına tutulan kompakt olay sayısı üst sınırı (K007). */
export const RECENT_EVENT_LIMIT = 20;

/** Kural motorunun ek okuma yapmadan ve çevrimdışı çalışması için hayvanda tutulan anahtar olaylar. */
export const RECENT_EVENT_TYPES = [
  'calving',
  'heat_observed',
  'insemination',
  'natural_service',
  'pregnancy_check',
  'abortion',
  'dry_off',
  'weaning',
  'treatment',
  'weight',
  'colostrum_given',
] as const;

export const RecentEventSchema = z
  .object({
    id: NonEmptyString,
    type: z.enum(RECENT_EVENT_TYPES),
    date: ISODateSchema,
    /** Yalnızca `pregnancy_check` için. */
    result: z.enum(['positive', 'negative', 'uncertain']).optional(),
    /** Yalnızca `treatment` için: kullanıcının girdiği arınma bitişleri. */
    milkWithdrawalUntil: ISODateSchema.optional(),
    meatWithdrawalUntil: ISODateSchema.optional(),
    /** Yalnızca `weight` için. */
    kg: PositiveNumber.optional(),
  })
  .strict();
export type RecentEvent = z.infer<typeof RecentEventSchema>;

const FEMALE_ONLY_STAGES = new Set(['heifer', 'pregnant_heifer', 'lactating_cow', 'dry_cow']);

const IdentityShape = {
  id: NonEmptyString,
  /** Yeni doğan buzağıda küpe takılana kadar boş. */
  earTag: EarTagSchema.optional(),
  /** Günlük kullanılan son 4 hane (`earTag`'den türetilir). */
  shortTag: z
    .string()
    .regex(/^\d{4}$/)
    .optional(),
  name: NonEmptyString.optional(),
  /** Ses için takma adlar (normalize edilmemiş, kullanıcının yazdığı biçim). */
  aliases: z.array(NonEmptyString),
  sex: SexSchema,
  birthDate: ISODateSchema.optional(),
  breed: NonEmptyString.optional(),
  damId: NonEmptyString.optional(),
  sireInfo: NonEmptyString.optional(),
  /** Satılan/ölen = false. */
  active: z.boolean(),
  /** Uygulamadan önceki laktasyon sayısı (kayıtlı `calving` olaylarına eklenir). */
  priorLactations: z.number().int().nonnegative().optional(),
  /** Uygulamaya kuru dönemdeyken girildi; kuruya ayırma tarihi bilinmediği için olay yazılmaz. */
  priorDry: z.boolean().optional(),
  group: NonEmptyString.optional(),
};

const DerivedShape = {
  stage: LifecycleStageSchema,
  closeUp: z.boolean().optional(),
  repro: ReproStatusSchema,
  lactationNo: z.number().int().nonnegative().optional(),
  lastCalvingDate: ISODateSchema.optional(),
  lastInseminationDate: ISODateSchema.optional(),
  expectedCalvingDate: ISODateSchema.optional(),
  /** Kullanıcının girdiği tedavi kaydından; öneri değil (ilke 7). Süt ve et ayrı. */
  milkWithdrawalUntil: ISODateSchema.optional(),
  meatWithdrawalUntil: ISODateSchema.optional(),
  /** Kural motoru sürümü + tarih. */
  derivedAt: NonEmptyString,
  recent: z.array(RecentEventSchema).max(RECENT_EVENT_LIMIT),
};

type IdentityLike = { earTag?: string | undefined; shortTag?: string | undefined };
function checkShortTag(a: IdentityLike, ctx: z.RefinementCtx) {
  if (a.shortTag !== a.earTag?.slice(-4)) {
    ctx.addIssue({
      code: 'custom',
      path: ['shortTag'],
      message: 'shortTag küpenin son 4 hanesi olmalı',
    });
  }
}

/** Kural motorunun girdisi: kimlik alanları (türetilmiş alanlar olmadan). */
export const AnimalIdentitySchema = z.object(IdentityShape).strict().superRefine(checkShortTag);
export type AnimalIdentity = z.infer<typeof AnimalIdentitySchema>;

export const AnimalSchema = z
  .object({ ...IdentityShape, ...DerivedShape })
  .strict()
  .superRefine((a, ctx) => {
    checkShortTag(a, ctx);
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    if (a.sex === 'male' && FEMALE_ONLY_STAGES.has(a.stage))
      issue('stage', 'Erkek hayvan dişi aşamasında olamaz');
    if (a.sex === 'female' && a.stage === 'young_bull')
      issue('stage', 'Dişi hayvan dana aşamasında olamaz');
    if (a.closeUp && a.stage !== 'dry_cow' && a.stage !== 'pregnant_heifer') {
      issue('closeUp', 'Yakın kuru yalnızca kuru dönem veya gebe düvede olabilir');
    }
  });
export type Animal = z.infer<typeof AnimalSchema>;
