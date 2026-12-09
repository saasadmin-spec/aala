import { z } from 'zod';
import { ISODateSchema, NonEmptyString, TimestampSchema } from './primitives';

/** 'R-REPRO-04' gibi; `docs/05` ile eşleşir. */
export const RuleIdSchema = z.string().regex(/^R-[A-Z]+-\d{2}$/, "'R-XXXX-NN' biçiminde olmalı");

export const TaskFields = {
  ruleId: RuleIdSchema,
  /** `ruleId:targetId:cycleKey`; aynı görev iki kez üretilmez. */
  dedupeKey: NonEmptyString,
  kind: z.enum(['action', 'watch', 'info', 'warning']),
  dueDate: ISODateSchema,
  windowEnd: ISODateSchema.optional(),
  animalId: NonEmptyString.optional(),
  equipmentId: NonEmptyString.optional(),
  parcelId: NonEmptyString.optional(),
  leaseId: NonEmptyString.optional(),
  /** i18n anahtarı ve parametreleri; metin kodda değil `tr.ts`'tedir. */
  titleKey: NonEmptyString,
  params: z.record(z.string(), z.union([z.string(), z.number()])),
  protocolRef: NonEmptyString.optional(),
};

/** Kural motorunun çıktısı: henüz kalıcı olmayan görev taslağı. */
export const TaskDraftSchema = z
  .object(TaskFields)
  .strict()
  .refine((t) => t.windowEnd === undefined || t.windowEnd >= t.dueDate, {
    path: ['windowEnd'],
    message: 'Pencere sonu vade tarihinden önce olamaz',
  });
export type TaskDraft = z.infer<typeof TaskDraftSchema>;

export const TaskSchema = z
  .object({
    ...TaskFields,
    id: NonEmptyString,
    status: z.enum(['open', 'done', 'snoozed', 'dismissed']),
    snoozedUntil: ISODateSchema.optional(),
    closedBy: NonEmptyString.optional(),
    closedAt: TimestampSchema.optional(),
    /** Otomatik kapanma sebebi (R: koşul ortadan kalktı). */
    closedReason: z.enum(['user', 'rule_resolved']).optional(),
  })
  .strict()
  .superRefine((t, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    if (t.windowEnd !== undefined && t.windowEnd < t.dueDate)
      issue('windowEnd', 'Pencere sonu vadeden önce olamaz');
    if (t.status === 'snoozed' && !t.snoozedUntil)
      issue('snoozedUntil', 'Ertelenen görev için tarih gerekli');
    if ((t.status === 'done' || t.status === 'dismissed') && !t.closedAt)
      issue('closedAt', 'Kapanış zamanı gerekli');
  });
export type Task = z.infer<typeof TaskSchema>;
