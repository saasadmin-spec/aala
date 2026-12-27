import { addDays, type ISODate } from '../date';
import { dailyKg } from '../feed/feed';
import type { FeedGroup, FeedItem } from '../schemas/business';
import { priceOn, type PriceRecord } from './prices';

/**
 * Süt maliyeti (docs/06 "Ekonomi"). Yem maliyeti = günlük tüketim × o günkü fiyat. Yalnızca tank
 * kaydı olan günler sayılır; böylece girilmeyen günler litre maliyetini şişirmez.
 */
export interface FeedCostDay {
  cost: number;
  /** O gün tüketimi olup fiyatı bulunmayan yemler. */
  missing: string[];
}

export function feedCostOn(
  feeds: readonly FeedItem[],
  prices: readonly PriceRecord[],
  date: ISODate,
  group?: FeedGroup,
): FeedCostDay {
  let cost = 0;
  const missing: string[] = [];
  for (const feed of feeds) {
    const kg = dailyKg(feed, date, group);
    if (kg === 0) continue;
    const price = priceOn(prices, date, 'feed_purchase', feed.name);
    if (!price) missing.push(feed.name);
    else cost += kg * (price.unit === 'ton' ? price.unitPrice / 1000 : price.unitPrice);
  }
  return { cost, missing };
}

export interface MilkCost {
  /** Hesaba giren (tank kaydı olan) gün sayısı. */
  days: number;
  liters: number;
  /** Sağmal grubunun yemi / süt. */
  feedPerLiter: number | null;
  /** Bütün grupların yemi / süt. */
  herdFeedPerLiter: number | null;
  /** Sağmal inek başına günlük yem maliyeti. */
  feedPerCow: number | null;
  /** (Süt geliri − sağmal yemi) / sağmal inek / gün. */
  iofc: number | null;
  missingFeedPrices: string[];
  missingMilkPrice: boolean;
}

export interface MilkCostInput {
  from: ISODate;
  to: ISODate;
  /** Gün → tank litresi. */
  tank: Readonly<Record<string, number>>;
  feeds: readonly FeedItem[];
  prices: readonly PriceRecord[];
  /** Güncel sağmal sayısı. */
  lactating: number;
}

export function milkCost(input: MilkCostInput): MilkCost {
  const { from, to, tank, feeds, prices, lactating } = input;
  const missing = new Set<string>();
  let days = 0;
  let liters = 0;
  let cows = 0;
  let herd = 0;
  let revenue = 0;
  let missingMilkPrice = false;
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const milk = tank[date];
    if (!milk) continue;
    days += 1;
    liters += milk;
    const lact = feedCostOn(feeds, prices, date, 'lactating');
    const all = feedCostOn(feeds, prices, date);
    for (const name of all.missing) missing.add(name);
    cows += lact.cost;
    herd += all.cost;
    const price = priceOn(prices, date, 'milk_sale');
    if (price) revenue += milk * price.unitPrice;
    else missingMilkPrice = true;
  }
  // Eksik fiyat ya da tüketimle bulunan sayı yanıltır: gösterilmez.
  const feedKnown = missing.size === 0 && liters > 0;
  return {
    days,
    liters,
    feedPerLiter: feedKnown && cows > 0 ? cows / liters : null,
    herdFeedPerLiter: feedKnown && herd > 0 ? herd / liters : null,
    feedPerCow: feedKnown && cows > 0 && lactating > 0 ? cows / days / lactating : null,
    iofc:
      feedKnown && cows > 0 && lactating > 0 && !missingMilkPrice
        ? (revenue - cows) / days / lactating
        : null,
    missingFeedPrices: [...missing].sort((a, b) => a.localeCompare(b, 'tr')),
    missingMilkPrice,
  };
}

/** `financeStats/{YYYY-MM}` dokümanı (düz alanlar). */
export type FinanceMonth = Readonly<Record<string, number>>;

export interface FinanceRow {
  month: string;
  income: number;
  expense: number;
  net: number;
  /** Dönemin başından beri birikimli net (basit nakit akışı). */
  cumulative: number;
  /** Tüm giderler / satılan süt. */
  costPerLiter: number | null;
}

export function financeRows(
  months: readonly string[],
  stats: Readonly<Record<string, FinanceMonth | undefined>>,
): FinanceRow[] {
  let cumulative = 0;
  return months.map((month) => {
    const s = stats[month] ?? {};
    const income = s.income ?? 0;
    const expense = s.expense ?? 0;
    cumulative += income - expense;
    const sold = s.milkLiters ?? 0;
    return {
      month,
      income,
      expense,
      net: income - expense,
      cumulative,
      costPerLiter: sold > 0 && expense > 0 ? expense / sold : null,
    };
  });
}

/** Dönemde kategori bazında gider, büyükten küçüğe. */
export function expenseByCategory(
  months: readonly string[],
  stats: Readonly<Record<string, FinanceMonth | undefined>>,
): { category: string; amount: number }[] {
  const totals = new Map<string, number>();
  for (const month of months) {
    for (const [key, value] of Object.entries(stats[month] ?? {})) {
      if (!key.startsWith('expense_')) continue;
      const category = key.slice('expense_'.length);
      totals.set(category, (totals.get(category) ?? 0) + value);
    }
  }
  return [...totals]
    .map(([category, amount]) => ({ category, amount }))
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}
