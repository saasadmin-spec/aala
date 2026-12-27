import type { FeedItem, Transaction } from '@suru/domain';
import { t } from '../i18n/t';
import { categoryLabel, money } from './money';

/** Onay ve listede tek satır: "Gider · Enerji · 3.500 TL". */
export const headline = (tx: Transaction) =>
  [t(`finance.direction.${tx.direction}`), categoryLabel(tx.category), money(tx.amount, 2)].join(
    ' · ',
  );

export function detail(tx: Transaction, feeds: readonly FeedItem[] = []): string {
  const feed = feeds.find((f) => f.id === tx.feedItemId);
  const kg = tx.feedKg?.toLocaleString('tr-TR');
  return [
    tx.liters && `${tx.liters.toLocaleString('tr-TR')} L`,
    kg && (feed ? `${feed.name} ${kg} kg` : `${kg} kg`),
    tx.counterparty,
    tx.description,
  ]
    .filter(Boolean)
    .join(' · ');
}
