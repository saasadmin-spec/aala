import { z } from 'zod';
import type { ISODate } from '../date';
import { ISODateSchema, NonEmptyString, TimestampSchema } from '../schemas/primitives';

/**
 * Tarihli birim fiyatlar (süt satışı, yem alışı), TL. Fiyat değiştirilmez: yenisi geçerlilik
 * tarihiyle eklenir, yanlış giriş `voidedAt` ile iptal edilir. Faz 12 hesapları bunu okur.
 */
export const PRICE_KINDS = ['milk_sale', 'feed_purchase'] as const;
export type PriceKind = (typeof PRICE_KINDS)[number];

export const PriceSchema = z
  .object({
    kind: z.enum(PRICE_KINDS),
    /** Yem adı; süt fiyatında yoktur. */
    item: NonEmptyString.optional(),
    unit: z.enum(['l', 'kg', 'ton']),
    unitPrice: z.number().positive(),
    validFrom: ISODateSchema,
    createdBy: NonEmptyString,
    createdAt: TimestampSchema,
    voidedAt: TimestampSchema.optional(),
    voidedBy: NonEmptyString.optional(),
  })
  .strict()
  .refine(
    (p) => (p.kind === 'milk_sale' ? p.unit === 'l' && !p.item : p.unit !== 'l' && !!p.item),
    {
      message: 'Süt TL/litre; yem ad ve TL/kg ya da TL/ton ister',
    },
  );
export type Price = z.infer<typeof PriceSchema>;
export type PriceRecord = Price & { id: string };

export interface PriceFields {
  kind: PriceKind;
  item: string;
  unit: 'kg' | 'ton';
  price: string;
  validFrom: string;
}

/** Ekrandaki alanlardan kaydedilecek fiyat; eksik ya da geçersizse `undefined`. */
export function toPrice(
  fields: PriceFields,
  by: { createdBy: string; createdAt: string },
): Price | undefined {
  const milk = fields.kind === 'milk_sale';
  const parsed = PriceSchema.safeParse({
    kind: fields.kind,
    ...(!milk && { item: fields.item.trim() }),
    unit: milk ? 'l' : fields.unit,
    unitPrice: Number(fields.price.trim().replace(',', '.')),
    validFrom: fields.validFrom,
    ...by,
  });
  return parsed.success ? parsed.data : undefined;
}

const sameItem = (a: string | undefined, b: string | undefined) =>
  (a ?? '').toLocaleLowerCase('tr-TR') === (b ?? '').toLocaleLowerCase('tr-TR');

/** `date` günü geçerli fiyat: iptal edilmemiş, o güne kadar başlamış en son kayıt. */
export function priceOn(
  prices: readonly PriceRecord[],
  date: ISODate,
  kind: PriceKind,
  item?: string,
): PriceRecord | undefined {
  return prices
    .filter((p) => p.kind === kind && sameItem(p.item, item) && !p.voidedAt && p.validFrom <= date)
    .sort(
      (a, b) => a.validFrom.localeCompare(b.validFrom) || a.createdAt.localeCompare(b.createdAt),
    )
    .at(-1);
}
