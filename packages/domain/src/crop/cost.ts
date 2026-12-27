import type { Price } from '../finance/prices';
import { PriceSchema } from '../finance/prices';
import type { WriteOp } from '../record/ops';
import type { Season, Transaction } from '../schemas/business';
import type { DomainEvent } from '../schemas/events';

export interface SeasonCost {
  /** Sezona bağlı giderler (iptal edilenler hariç). */
  expenses: number;
  rent: number;
  total: number;
  harvestKg: number;
  /** Stoğa bağlanan hasadın yem kalemi. */
  feedItemId?: string;
  firstHarvest?: string;
  kgPerDecare?: number;
  costPerKg?: number;
  costPerDecare: number;
}

const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

/**
 * Sezon maliyeti (saf). Maliyetin tek kaynağı giderlerdir; kira payı ayrıca eklenir. Çok biçimli
 * üründe (yonca) bütün biçimler tek toplamdır, yani maliyet biçimlere miktar oranında dağılır.
 */
export function seasonCost(
  season: Season,
  events: readonly DomainEvent[],
  transactions: readonly Transaction[],
  rent: number,
): SeasonCost {
  const expenses = transactions
    .filter((t) => t.seasonId === season.id && t.direction === 'expense' && !t.voidedAt)
    .reduce((sum, t) => sum + t.amount, 0);
  const harvests = events
    .filter((e) => e.seasonId === season.id && e.type === 'harvest' && !e.voidedAt)
    .sort((a, b) => a.date.localeCompare(b.date));
  const payloads = harvests.map((e) => e.payload as { kg?: number; feedItemId?: string });
  const harvestKg = payloads.reduce((sum, p) => sum + (p.kg ?? 0), 0);
  const total = round(expenses + rent);
  const feedItemId = payloads.find((p) => p.feedItemId)?.feedItemId;
  return {
    expenses: round(expenses),
    rent: round(rent),
    total,
    harvestKg,
    ...(feedItemId && { feedItemId }),
    ...(harvests[0] && { firstHarvest: harvests[0].date }),
    ...(harvestKg && {
      kgPerDecare: round(harvestKg / season.areaDecare, 0),
      ...(total && { costPerKg: round(total / harvestKg, 4) }),
    }),
    costPerDecare: round(total / season.areaDecare),
  };
}

/**
 * Sezonu kapatır; hasat yem kalemine bağlıysa kendi üretimin kg maliyeti, ilk hasat gününden
 * geçerli yem fiyatı olarak yazılır (süt maliyeti böylece bunu kullanır).
 */
export function planSeasonClose(
  season: Season,
  cost: SeasonCost,
  feed: { id: string; name: string } | undefined,
  by: { priceId: string; createdBy: string; createdAt: string },
): { season: Season; price?: Price; ops: WriteOp[] } {
  const closed: Season = { ...season, status: 'closed' };
  const ops: WriteOp[] = [{ op: 'set', path: `seasons/${season.id}`, data: { ...closed } }];
  if (!feed || feed.id !== cost.feedItemId || !cost.costPerKg || !cost.firstHarvest)
    return { season: closed, ops };
  const price = PriceSchema.parse({
    kind: 'feed_purchase',
    item: feed.name,
    unit: 'kg',
    unitPrice: cost.costPerKg,
    validFrom: cost.firstHarvest,
    createdBy: by.createdBy,
    createdAt: by.createdAt,
  });
  ops.push({ op: 'set', path: `prices/${by.priceId}`, data: { ...price } });
  return { season: closed, price, ops };
}
