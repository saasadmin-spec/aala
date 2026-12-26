import { describe, expect, it } from 'vitest';
import { priceOn, toPrice, type PriceRecord } from './prices';

const by = { createdBy: 'u1', createdAt: '2026-03-10T08:00:00+03:00' };
const fields = {
  kind: 'feed_purchase' as const,
  item: 'TMR',
  unit: 'ton' as const,
  price: '12500,50',
  validFrom: '2026-03-01',
};
const price = (id: string, validFrom: string, extra: Partial<PriceRecord> = {}): PriceRecord => ({
  id,
  kind: 'milk_sale',
  unit: 'l',
  unitPrice: 20,
  validFrom,
  ...by,
  ...extra,
});

describe('toPrice', () => {
  it('virgüllü fiyatı okur; süt fiyatında birim litredir, ad yoktur', () => {
    expect(toPrice(fields, by)).toMatchObject({ item: 'TMR', unit: 'ton', unitPrice: 12500.5 });
    const milk = toPrice({ ...fields, kind: 'milk_sale' }, by);
    expect(milk).toMatchObject({ unit: 'l' });
    expect(milk).not.toHaveProperty('item');
  });
  it('eksik ya da geçersiz alanda kayıt üretmez', () => {
    for (const bad of [
      { price: '' },
      { price: '0' },
      { price: '-3' },
      { item: ' ' },
      { validFrom: '' },
    ])
      expect(toPrice({ ...fields, ...bad }, by), JSON.stringify(bad)).toBeUndefined();
  });
});

describe('priceOn', () => {
  const list = [
    price('ocak', '2026-01-01'),
    price('mart', '2026-03-01'),
    price('iptal', '2026-03-05', { voidedAt: by.createdAt, voidedBy: 'u1' }),
  ];
  it('geçerlilik gününde yeni fiyata geçer, iptali saymaz', () => {
    expect(priceOn(list, '2026-02-28', 'milk_sale')?.id).toBe('ocak');
    expect(priceOn(list, '2026-03-01', 'milk_sale')?.id).toBe('mart');
    expect(priceOn(list, '2026-04-01', 'milk_sale')?.id).toBe('mart');
    expect(priceOn(list, '2025-12-31', 'milk_sale')).toBeUndefined();
  });
  it('yem adını Türkçe harflerle büyük-küçük ayırmadan eşler', () => {
    const feed = [
      price('y', '2026-01-01', { kind: 'feed_purchase', unit: 'kg', item: 'İthal Arpa' }),
    ];
    expect(priceOn(feed, '2026-02-01', 'feed_purchase', 'ithal arpa')?.id).toBe('y');
  });
});
