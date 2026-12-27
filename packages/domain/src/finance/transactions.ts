import { z } from 'zod';
import { monthKey, type ISODate } from '../date';
import type { WriteOp } from '../record/ops';
import { TRANSACTION_CATEGORIES, TransactionSchema, type Transaction } from '../schemas/business';
import { PriceSchema } from './prices';

/**
 * Gelir/gider planlayıcısı. Bir kayıt = tek batch: işlem + aylık finans özeti; yem alımında ayrıca
 * `feed_purchase` olayı, yem stoğu ve birim fiyat. Kayıt silinmez, iptal edilir.
 */
export type Category = (typeof TRANSACTION_CATEGORIES)[number];
export const INCOME_CATEGORIES = ['milk_sales', 'animal_sales', 'subsidy', 'other'] as const;
export const EXPENSE_CATEGORIES = [
  'feed',
  'veterinary',
  'insemination',
  'energy',
  'labor',
  'rent',
  'maintenance',
  'other',
] as const;

export const categoriesOf = (direction: Transaction['direction']): readonly Category[] =>
  direction === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

export interface TransactionFields {
  direction: Transaction['direction'];
  category: Category;
  date: string;
  amount: string;
  description: string;
  counterparty: string;
  liters: string;
  feedItemId: string;
  feedKg: string;
  /** Tarla gideri hangi sezona aitse. */
  seasonId?: string;
}

export const emptyTransaction = (today: ISODate): TransactionFields => ({
  direction: 'expense',
  category: 'other',
  date: today,
  amount: '',
  description: '',
  counterparty: '',
  liters: '',
  feedItemId: '',
  feedKg: '',
});

/** '3.500,50', '3500.5' ve '3500' biçimleri; boş ya da geçersizse `undefined`. */
export function parseAmount(text: string): number | undefined {
  let s = text.trim().replace(/\s|₺|TL/gi, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return s !== '' && Number.isFinite(n) && n > 0 ? n : undefined;
}

export interface TransactionMeta {
  id: string;
  createdBy: string;
  createdAt: string;
  source: Transaction['source'];
}

/** Alanlardan kaydedilecek işlem; eksik ya da geçersizse `undefined`. */
export function toTransaction(
  fields: TransactionFields,
  meta: TransactionMeta,
): Transaction | undefined {
  if (!categoriesOf(fields.direction).includes(fields.category)) return undefined;
  const milk = fields.direction === 'income' && fields.category === 'milk_sales';
  const feed = fields.direction === 'expense' && fields.category === 'feed';
  const liters = milk ? parseAmount(fields.liters) : undefined;
  const feedKg = feed && fields.feedItemId ? parseAmount(fields.feedKg) : undefined;
  if ((milk && fields.liters.trim() && !liters) || (feed && fields.feedKg.trim() && !feedKg))
    return undefined;
  const parsed = TransactionSchema.safeParse({
    ...meta,
    date: fields.date,
    direction: fields.direction,
    category: fields.category,
    amount: parseAmount(fields.amount),
    currency: 'TRY',
    ...(fields.description.trim() && { description: fields.description.trim() }),
    ...(fields.counterparty.trim() && { counterparty: fields.counterparty.trim() }),
    ...(liters && { liters }),
    ...(feed && fields.feedItemId && { feedItemId: fields.feedItemId }),
    ...(feedKg && { feedKg }),
    ...(fields.direction === 'expense' && fields.seasonId && { seasonId: fields.seasonId }),
  });
  return parsed.success ? parsed.data : undefined;
}

export const financeStatsPath = (date: ISODate): string => `financeStats/${monthKey(date)}`;

/** İşlemin aylık finans özetine katkısı; iptalde `sign = -1`. */
function statsOp(tx: Transaction, sign: 1 | -1): WriteOp {
  const fields: [string, number][] = [
    [tx.direction, tx.amount],
    [`${tx.direction}_${tx.category}`, tx.amount],
    ...(tx.liters ? [['milkLiters', tx.liters] as [string, number]] : []),
  ];
  return {
    op: 'merge',
    path: financeStatsPath(tx.date),
    fields: fields.map(([field, value]) => ({ field: [field], increment: sign * value })),
  };
}

/** Yem alımında birlikte yazılacak kalem ve yeni kimlikler. */
export interface FeedPurchaseContext {
  feed: { id: string; name: string };
  eventId: string;
  priceId: string;
}

export function planTransaction(
  input: Transaction,
  purchase?: FeedPurchaseContext,
): { transaction: Transaction; ops: WriteOp[] } {
  const bought = input.feedKg && purchase && purchase.feed.id === input.feedItemId;
  const transaction = TransactionSchema.parse({
    ...input,
    ...(bought && { eventId: purchase.eventId, priceId: purchase.priceId }),
  });
  const ops: WriteOp[] = [
    { op: 'set', path: `transactions/${transaction.id}`, data: { ...transaction } },
    statsOp(transaction, 1),
  ];
  if (bought) {
    const { createdBy, createdAt, date, amount, id, source } = transaction;
    const kg = input.feedKg!;
    const price = PriceSchema.parse({
      kind: 'feed_purchase',
      item: purchase.feed.name,
      unit: 'kg',
      unitPrice: Math.round((amount / kg) * 10000) / 10000,
      validFrom: date,
      createdBy,
      createdAt,
    });
    ops.push(
      {
        op: 'set',
        path: `events/${purchase.eventId}`,
        data: {
          id: purchase.eventId,
          type: 'feed_purchase',
          date,
          source: source === 'import' ? 'manual' : source,
          createdBy,
          createdAt,
          payload: {
            item: purchase.feed.name,
            quantity: kg,
            unit: 'kg',
            feedItemId: purchase.feed.id,
            transactionId: id,
          },
        },
      },
      {
        op: 'update',
        path: `feedItems/${purchase.feed.id}`,
        fields: [{ field: ['purchases', purchase.eventId], value: { date, kg } }],
      },
      { op: 'set', path: `prices/${purchase.priceId}`, data: { ...price } },
    );
  }
  return { transaction, ops };
}

const Voiding = z.object({ voidedBy: z.string().min(1), voidedAt: z.string().min(1) });

/** İptal; yem alımında olay, stok satırı ve fiyat da geri alınır. */
export function planVoidTransaction(tx: Transaction, by: z.input<typeof Voiding>): WriteOp[] {
  if (tx.voidedAt) return [];
  const voided = Voiding.parse(by);
  const update = (path: string): WriteOp => ({
    op: 'update',
    path,
    fields: Object.entries(voided).map(([field, value]) => ({ field: [field], value })),
  });
  return [
    update(`transactions/${tx.id}`),
    statsOp(tx, -1),
    ...(tx.eventId && tx.feedItemId
      ? [
          update(`events/${tx.eventId}`),
          {
            op: 'update',
            path: `feedItems/${tx.feedItemId}`,
            fields: [{ field: ['purchases', tx.eventId], remove: true }],
          } satisfies WriteOp,
        ]
      : []),
    ...(tx.priceId ? [update(`prices/${tx.priceId}`)] : []),
  ];
}
