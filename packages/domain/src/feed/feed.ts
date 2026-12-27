import { addDays, diffDays, type ISODate } from '../date';
import type { WriteOp } from '../record/ops';
import { FEED_GROUPS, FeedItemSchema, type FeedGroup, type FeedItem } from '../schemas/business';
import type { LifecycleStage } from '../schemas/primitives';

/** Yem kalemi: günlük tüketim, stok ve gruptaki baş sayısı. Hepsi deterministik. */
export const STAGE_GROUP: Record<LifecycleStage, FeedGroup> = {
  lactating_cow: 'lactating',
  dry_cow: 'dry',
  heifer: 'heifer',
  pregnant_heifer: 'heifer',
  suckling_calf: 'calf',
  weaned_calf: 'calf',
  young_bull: 'fattening',
};

export function headCounts(
  animals: readonly { stage: LifecycleStage }[],
): Record<FeedGroup, number> {
  const counts = Object.fromEntries(FEED_GROUPS.map((g) => [g, 0])) as Record<FeedGroup, number>;
  for (const a of animals) counts[STAGE_GROUP[a.stage]] += 1;
  return counts;
}

/** `date` günü geçerli tüketim kaydı. */
export const rationOn = (feed: FeedItem, date: ISODate) =>
  feed.rations
    .filter((r) => r.from <= date)
    .sort((a, b) => a.from.localeCompare(b.from))
    .at(-1);

export function dailyKg(feed: FeedItem, date: ISODate, group?: FeedGroup): number {
  const ration = rationOn(feed, date)?.dailyKg ?? {};
  if (group) return ration[group] ?? 0;
  return FEED_GROUPS.reduce((sum, g) => sum + (ration[g] ?? 0), 0);
}

export interface Stock {
  kg: number;
  /** Günlük tüketimle kaç gün yeter; tüketim yoksa `undefined`. */
  daysLeft?: number;
}

/**
 * Son sayım + sonraki alımlar − sayım gününden sonraki günlerin tüketimi (sayım gün sonunda sayılır).
 * Sayım yoksa ilk alımdan hesaplanır. Veri yoksa `undefined`.
 */
export function stockOn(feed: FeedItem, today: ISODate): Stock | undefined {
  const purchases = Object.values(feed.purchases);
  const start =
    feed.count?.date ??
    purchases.map((p) => addDays(p.date, -1)).sort((a, b) => a.localeCompare(b))[0];
  if (!start) return undefined;
  let kg = feed.count?.kg ?? 0;
  for (const p of purchases) if (p.date > start && p.date <= today) kg += p.kg;
  for (let i = 1; i <= diffDays(today, start); i += 1) kg -= dailyKg(feed, addDays(start, i));
  const left = Math.max(0, Math.round(kg));
  const daily = dailyKg(feed, today);
  return { kg: left, ...(daily > 0 && { daysLeft: Math.floor(left / daily) }) };
}

const set = (feed: FeedItem): WriteOp => ({
  op: 'set',
  path: `feedItems/${feed.id}`,
  data: JSON.parse(JSON.stringify(FeedItemSchema.parse(feed))) as Record<string, unknown>,
});

export const planFeedItem = (feed: FeedItem): WriteOp[] => [set(feed)];

/** Yeni tüketim `from` gününden geçerlidir; aynı günün kaydı değiştirilir. */
export function withRation(
  feed: FeedItem,
  from: ISODate,
  daily: Partial<Record<FeedGroup, number>>,
): FeedItem {
  const rations = [...feed.rations.filter((r) => r.from !== from), { from, dailyKg: daily }];
  return { ...feed, rations: rations.sort((a, b) => a.from.localeCompare(b.from)) };
}

/** Sayım: olay yazılır, kalemdeki son sayım yenilenir ve öncesindeki alımlar düşer. */
export function planStockCount(
  feed: FeedItem,
  count: { date: ISODate; kg: number },
  meta: { eventId: string; createdBy: string; createdAt: string },
): { feed: FeedItem; ops: WriteOp[] } {
  const next = FeedItemSchema.parse({
    ...feed,
    count,
    purchases: Object.fromEntries(
      Object.entries(feed.purchases).filter(([, p]) => p.date > count.date),
    ),
  });
  return {
    feed: next,
    ops: [
      {
        op: 'set',
        path: `events/${meta.eventId}`,
        data: {
          id: meta.eventId,
          type: 'feed_stock_count',
          date: count.date,
          source: 'manual',
          createdBy: meta.createdBy,
          createdAt: meta.createdAt,
          payload: { feedItemId: feed.id, quantity: count.kg, unit: 'kg' },
        },
      },
      set(next),
    ],
  };
}
