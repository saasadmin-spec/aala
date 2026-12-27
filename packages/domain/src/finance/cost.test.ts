import { describe, expect, it } from 'vitest';
import { withRation } from '../feed/feed';
import { FeedItemSchema } from '../schemas/business';
import { compareCalf } from './calf';
import { expenseByCategory, financeRows, milkCost } from './cost';
import type { PriceRecord } from './prices';

const tmr = withRation(
  FeedItemSchema.parse({ id: 'tmr', name: 'TMR', kind: 'tmr', origin: 'purchased' }),
  '2026-12-01',
  { lactating: 320, dry: 40 },
);
const price = (p: Partial<PriceRecord>): PriceRecord => ({
  id: 'p',
  kind: 'feed_purchase',
  item: 'TMR',
  unit: 'kg',
  unitPrice: 10,
  validFrom: '2026-12-01',
  createdBy: 'u',
  createdAt: '2026-12-01T00:00:00+03:00',
  ...p,
});
const prices = [
  price({}),
  price({ id: 'm', kind: 'milk_sale', item: undefined, unit: 'l', unitPrice: 20 }),
];
const input = {
  from: '2026-12-01',
  to: '2026-12-31',
  tank: { '2026-12-01': 160, '2026-12-02': 160 },
  feeds: [tmr],
  prices,
  lactating: 8,
};

describe('süt maliyeti (elle hesap)', () => {
  it('litre, inek ve IOFC: yalnızca tank kaydı olan günler', () => {
    // Günlük: sağmal yemi 320 kg × 10 = 3200 TL, süt 160 L × 20 = 3200 TL.
    expect(milkCost(input)).toMatchObject({
      days: 2,
      liters: 320,
      feedPerLiter: 20,
      herdFeedPerLiter: 22.5,
      feedPerCow: 400,
      iofc: 0,
    });
  });

  it('fiyat yoksa sayı gösterilmez ve eksik yem söylenir', () => {
    const result = milkCost({ ...input, prices: [prices[1]!] });
    expect(result).toMatchObject({ feedPerLiter: null, iofc: null, missingFeedPrices: ['TMR'] });
  });

  it('süt fiyatı yoksa yalnızca IOFC boş; tank kaydı yoksa hepsi boş', () => {
    expect(milkCost({ ...input, prices: [prices[0]!] })).toMatchObject({
      feedPerLiter: 20,
      iofc: null,
      missingMilkPrice: true,
    });
    expect(milkCost({ ...input, tank: {} })).toMatchObject({ days: 0, feedPerLiter: null });
  });

  it('iptal edilen fiyat kullanılmaz', () => {
    const newer = price({ id: 'p2', unitPrice: 99, validFrom: '2026-12-02', voidedAt: 'x' });
    expect(milkCost({ ...input, prices: [...prices, newer] }).feedPerLiter).toBe(20);
  });
});

describe('aylık tablo', () => {
  const stats = {
    '2026-11': { income: 100, expense: 60, expense_feed: 50, expense_energy: 10, milkLiters: 30 },
    '2026-12': { expense: 90, expense_energy: 90 },
  };
  it('net, birikimli ve litre başına toplam maliyet', () => {
    expect(financeRows(['2026-11', '2026-12'], stats)).toEqual([
      { month: '2026-11', income: 100, expense: 60, net: 40, cumulative: 40, costPerLiter: 2 },
      { month: '2026-12', income: 0, expense: 90, net: -90, cumulative: -50, costPerLiter: null },
    ]);
  });
  it('kategori dağılımı büyükten küçüğe', () => {
    expect(expenseByCategory(['2026-11', '2026-12'], stats)).toEqual([
      { category: 'energy', amount: 100 },
      { category: 'feed', amount: 50 },
    ]);
  });
});

describe('erkek buzağı karşılaştırması', () => {
  const i = {
    sellNow: 15000,
    days: 300,
    dailyFeedCost: 100,
    otherCost: 5000,
    saleKg: 400,
    pricePerKg: 150,
  };
  it('fark ve başabaş fiyatı', () => {
    expect(compareCalf(i)).toEqual({
      fatteningCost: 35000,
      saleRevenue: 60000,
      difference: 10000,
      breakEvenPricePerKg: 125,
    });
  });
  it('eksik ya da geçersiz girdi sonuç üretmez', () => {
    expect(compareCalf({ ...i, days: 0 })).toBeUndefined();
    expect(compareCalf({ ...i, saleKg: NaN })).toBeUndefined();
  });
});
