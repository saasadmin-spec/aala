import { z } from 'zod';
import type { WriteOp } from '../record/ops';
import {
  ISODateSchema,
  NonEmptyString,
  NonNegativeNumber,
  PositiveNumber,
  TimestampSchema,
} from '../schemas/primitives';

/**
 * Fatura ve ekipman plakası taslakları (`drafts/{id}`). Muhasebe (Faz 12) ve ekipman (Faz 11)
 * gelene kadar yalnızca saklanır; `transactions` veya `equipment` yazılmaz.
 */
const InvoiceDraft = z.object({
  kind: z.literal('invoice'),
  supplier: NonEmptyString.optional(),
  date: ISODateSchema.optional(),
  total: PositiveNumber.optional(),
  vat: NonNegativeNumber.optional(),
  lines: z
    .array(
      z
        .object({
          name: NonEmptyString,
          quantity: PositiveNumber.optional(),
          unit: NonEmptyString.optional(),
          amount: NonNegativeNumber.optional(),
        })
        .strict(),
    )
    .max(50),
});

const EquipmentDraft = z.object({
  kind: z.literal('equipment'),
  brand: NonEmptyString.optional(),
  model: NonEmptyString.optional(),
  serialNo: NonEmptyString.optional(),
});

export const PhotoDraftSchema = z.discriminatedUnion('kind', [
  InvoiceDraft.strict(),
  EquipmentDraft.strict(),
]);
export type PhotoDraft = z.infer<typeof PhotoDraftSchema>;

const Meta = z
  .object({ id: NonEmptyString, createdBy: NonEmptyString, createdAt: TimestampSchema })
  .strict();

/** Kullanıcının onayladığı taslağı yazar; geçersizse hata verir. */
export function planPhotoDraft(draft: PhotoDraft, meta: z.input<typeof Meta>): WriteOp {
  const parsed = PhotoDraftSchema.parse(JSON.parse(JSON.stringify(draft)));
  const { id, ...by } = Meta.parse(meta);
  return { op: 'set', path: `drafts/${id}`, data: { ...parsed, id, ...by } };
}
