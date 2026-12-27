import { describe, expect, it } from 'vitest';
import { transactionsCsv } from './csv';
import {
  emptyTransaction,
  parseAmount,
  planTransaction,
  planVoidTransaction,
  toTransaction,
} from './transactions';

const meta = {
  id: 't1',
  createdBy: 'u1',
  createdAt: '2026-12-27T10:00:00+03:00',
  source: 'manual' as const,
};
const fields = (patch = {}) => ({ ...emptyTransaction('2026-12-27'), ...patch });
const by = { voidedBy: 'u1', voidedAt: '2026-12-28T10:00:00+03:00' };

describe('tutar okuma', () => {
  it.each([
    ['3500', 3500],
    ['3.500', 3500],
    ['3.500,50', 3500.5],
    ['12,5', 12.5],
    ['3500.5', 3500.5],
    [' 1.250.000 TL', 1250000],
  ])('%s', (text, n) => expect(parseAmount(text)).toBe(n));
  it.each(['', '0', '-5', 'abc'])('geçersiz: "%s"', (t) => expect(parseAmount(t)).toBeUndefined());
});

describe('işlem', () => {
  it('eksik tutar, geçersiz gün ya da yöne uymayan kategori kayıt üretmez', () => {
    expect(toTransaction(fields(), meta)).toBeUndefined();
    expect(toTransaction(fields({ amount: '5', date: '2026-02-30' }), meta)).toBeUndefined();
    expect(toTransaction(fields({ amount: '5', category: 'milk_sales' }), meta)).toBeUndefined();
  });

  it('süt satışında litre aylık özete girer; iptal aynı tutarları düşer', () => {
    const tx = toTransaction(
      fields({ direction: 'income', category: 'milk_sales', amount: '20.000', liters: '1000' }),
      meta,
    )!;
    const { ops } = planTransaction(tx);
    expect(ops).toHaveLength(2);
    expect(ops[1]).toEqual({
      op: 'merge',
      path: 'financeStats/2026-12',
      fields: [
        { field: ['income'], increment: 20000 },
        { field: ['income_milk_sales'], increment: 20000 },
        { field: ['milkLiters'], increment: 1000 },
      ],
    });
    const voided = planVoidTransaction(tx, by);
    expect(voided[1]).toMatchObject({
      fields: [{ increment: -20000 }, { increment: -20000 }, { increment: -1000 }],
    });
    expect(planVoidTransaction({ ...tx, ...by }, by)).toEqual([]);
  });

  it('yem alımı olay, stok satırı ve birim fiyat da yazar; iptal hepsini geri alır', () => {
    const input = toTransaction(
      fields({ category: 'feed', amount: '49000', feedItemId: 'tmr', feedKg: '5000' }),
      meta,
    )!;
    const { transaction, ops } = planTransaction(input, {
      feed: { id: 'tmr', name: 'TMR' },
      eventId: 'e1',
      priceId: 'p1',
    });
    expect(ops.map((o) => o.path)).toEqual([
      'transactions/t1',
      'financeStats/2026-12',
      'events/e1',
      'feedItems/tmr',
      'prices/p1',
    ]);
    expect(ops[4]).toMatchObject({ data: { unit: 'kg', unitPrice: 9.8, item: 'TMR' } });
    expect(ops[2]).not.toHaveProperty('data.payload.amount');
    expect(planVoidTransaction(transaction, by).map((o) => o.path)).toEqual([
      'transactions/t1',
      'financeStats/2026-12',
      'events/e1',
      'feedItems/tmr',
      'prices/p1',
    ]);
  });
});

describe('CSV', () => {
  const tx = toTransaction(
    fields({ amount: '1.234,5', description: '=HYPERLINK("x")', counterparty: 'A; B' }),
    meta,
  )!;
  const labels = {
    headers: ['Tarih', 'Tür', 'Kategori', 'Tutar', 'Litre', 'Kg', 'Kimden', 'Açıklama'] as const,
    direction: () => 'Gider',
    category: () => 'Diğer',
  };
  it('ondalık virgül, kaçış ve formül koruması; iptaller dışarıda', () => {
    const csv = transactionsCsv([tx, { ...tx, id: 't2', ...by }], labels);
    const rows = csv.slice(1).split('\r\n');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toBe(`2026-12-27;Gider;Diğer;1234,5;;;"A; B";"'=HYPERLINK(""x"")"`);
  });
});
