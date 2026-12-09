import { z } from 'zod';
import { isValidISODate } from '../date';

/** 'YYYY-MM-DD', Europe/Istanbul. Geçersiz takvim günleri (2026-02-30) reddedilir. */
export const ISODateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD biçiminde olmalı')
  .refine(isValidISODate, 'Geçersiz takvim günü');

/** 'HH:mm' (24 saat). */
export const TimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:mm biçiminde olmalı');

/** Sunucu/istemci zaman damgası (ISO 8601, ofsetli). */
export const TimestampSchema = z.iso.datetime({ offset: true });

export const LIFECYCLE_STAGES = [
  'suckling_calf',
  'weaned_calf',
  'heifer',
  'pregnant_heifer',
  'young_bull',
  'lactating_cow',
  'dry_cow',
] as const;
export const LifecycleStageSchema = z.enum(LIFECYCLE_STAGES);
export type LifecycleStage = z.infer<typeof LifecycleStageSchema>;

export const REPRO_STATUSES = [
  'not_applicable',
  'too_young',
  'eligible',
  'voluntary_waiting',
  'inseminated',
  'pregnant',
  'open_problem',
] as const;
export const ReproStatusSchema = z.enum(REPRO_STATUSES);
export type ReproStatus = z.infer<typeof ReproStatusSchema>;

export const SexSchema = z.enum(['female', 'male']);
export type Sex = z.infer<typeof SexSchema>;

/** Boş olmayan, kırpılmış metin. */
export const NonEmptyString = z.string().trim().min(1);

export const PositiveNumber = z.number().finite().positive();
export const NonNegativeNumber = z.number().finite().nonnegative();

/** TÜRKVET kulak küpesi: 'TR' + 12 hane. Kullanıcı girdisini biçimlendirme `identity.ts`'dedir. */
export const EarTagSchema = z.string().regex(/^TR\d{12}$/, 'TR + 12 hane olmalı');
