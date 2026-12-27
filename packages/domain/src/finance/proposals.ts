import type { ISODate } from '../date';
import type { PhotoDraft } from '../photo/draft';
import {
  categoriesOf,
  emptyTransaction,
  type Category,
  type TransactionFields,
} from './transactions';

/**
 * Ses ve fatura fotoğrafı önerisi → form alanları. Kayıt yine onay kartından geçer. Model hesap
 * yapmaz: ton → kg çevirimi ve yem eşlemesi buradadır.
 */
export interface SpokenTransaction {
  direction: 'income' | 'expense';
  category: Category;
  date: ISODate;
  amount?: number | undefined;
  counterparty?: string | undefined;
  description?: string | undefined;
  liters?: number | undefined;
  /** Söylenen yem adı. */
  item?: string | undefined;
  quantity?: number | undefined;
  unit?: 'kg' | 'ton' | undefined;
}

interface Feed {
  id: string;
  name: string;
}

const fold = (s: string) => s.toLocaleLowerCase('tr-TR').trim();
const text = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));

/** Adı metnin içinde geçen (ya da metni adında geçen) tek yem; birden fazlaysa seçilmez. */
export function matchFeed(said: string, feeds: readonly Feed[]): Feed | undefined {
  const q = fold(said);
  if (!q) return undefined;
  const exact = feeds.filter((f) => fold(f.name) === q);
  const hits = exact.length
    ? exact
    : feeds.filter((f) => q.includes(fold(f.name)) || fold(f.name).includes(q));
  return hits.length === 1 ? hits[0] : undefined;
}

export function kgOf(quantity: number | undefined, unit: string | undefined): number | undefined {
  const u = fold(unit ?? '');
  if (quantity === undefined) return undefined;
  if (u === 'kg') return quantity;
  return u === 'ton' || u === 't' ? quantity * 1000 : undefined;
}

export function spokenToFields(
  entry: SpokenTransaction,
  feeds: readonly Feed[],
  today: ISODate,
): TransactionFields {
  const category = categoriesOf(entry.direction).includes(entry.category)
    ? entry.category
    : 'other';
  const feed = category === 'feed' && entry.item ? matchFeed(entry.item, feeds) : undefined;
  return {
    ...emptyTransaction(today),
    direction: entry.direction,
    category,
    date: entry.date,
    amount: text(entry.amount),
    description: entry.description ?? (feed ? '' : (entry.item ?? '')),
    counterparty: entry.counterparty ?? '',
    liters: text(entry.liters),
    feedItemId: feed?.id ?? '',
    feedKg: feed ? text(kgOf(entry.quantity, entry.unit)) : '',
  };
}

/** Fatura taslağı → gider. Yem yalnızca tek satırlı faturada stoğa bağlanır. */
export function invoiceToFields(
  draft: Extract<PhotoDraft, { kind: 'invoice' }>,
  feeds: readonly Feed[],
  today: ISODate,
): TransactionFields {
  const matched = draft.lines.map((l) => matchFeed(l.name, feeds));
  const [line] = draft.lines;
  const feed = draft.lines.length === 1 ? matched[0] : undefined;
  return {
    ...emptyTransaction(today),
    category: matched.some(Boolean) ? 'feed' : 'other',
    date: draft.date ?? '',
    amount: text(draft.total),
    counterparty: draft.supplier ?? '',
    description: draft.lines
      .map((l) => l.name)
      .join(', ')
      .slice(0, 200),
    feedItemId: feed?.id ?? '',
    feedKg: feed ? text(kgOf(line?.quantity, line?.unit)) : '',
  };
}
