import { describe, expect, it } from 'vitest';
import { invoiceToFields, matchFeed, spokenToFields } from './proposals';

const feeds = [
  { id: 'tmr', name: 'TMR' },
  { id: 's', name: 'Mısır silajı' },
  { id: 'y', name: 'Yonca silajı' },
];
const today = '2026-12-27';

describe('öneriden form', () => {
  it('yem adı tek eşleşirse bağlanır, belirsizse bağlanmaz', () => {
    expect(matchFeed('tmr yemi', feeds)?.id).toBe('tmr');
    expect(matchFeed('silajı', feeds)).toBeUndefined();
    expect(matchFeed('', feeds)).toBeUndefined();
  });

  it('sesli yem alımı: ton kg olur; tutar söylenmediyse boş kalır', () => {
    const fields = spokenToFields(
      {
        direction: 'expense',
        category: 'feed',
        date: today,
        item: 'TMR',
        quantity: 5,
        unit: 'ton',
      },
      feeds,
      today,
    );
    expect(fields).toMatchObject({ feedItemId: 'tmr', feedKg: '5000', amount: '' });
  });

  it('yöne uymayan kategori "diğer" olur', () => {
    expect(
      spokenToFields({ direction: 'income', category: 'energy', date: today }, [], today).category,
    ).toBe('other');
  });

  it('fatura: tek yem satırı stoğa bağlanır, çok satırlı bağlanmaz; tarih yoksa boş', () => {
    const line = { name: 'TMR', quantity: 6, unit: 'Ton' };
    const one = invoiceToFields(
      { kind: 'invoice', total: 58800.5, supplier: 'Yemci', lines: [line] },
      feeds,
      today,
    );
    expect(one).toMatchObject({
      category: 'feed',
      amount: '58800,5',
      feedItemId: 'tmr',
      feedKg: '6000',
      date: '',
    });
    const two = invoiceToFields({ kind: 'invoice', lines: [line, line] }, feeds, today);
    expect(two).toMatchObject({ category: 'feed', feedItemId: '', feedKg: '' });
  });
});
