import { describe, expect, it } from 'vitest';
import { FeedItemSchema } from '../schemas/business';
import { dailyKg, headCounts, planStockCount, stockOn, withRation } from './feed';

const base = FeedItemSchema.parse({ id: 'tmr', name: 'TMR', kind: 'tmr', origin: 'purchased' });
const fed = withRation(base, '2026-12-01', { lactating: 200, dry: 40 });

describe('yem stoğu', () => {
  it('alım ve sayım yoksa bilinmiyor', () => expect(stockOn(fed, '2026-12-10')).toBeUndefined());

  it('ilk alımdan başlar; alım günü tüketilir', () => {
    const feed = { ...fed, purchases: { e1: { date: '2026-12-10', kg: 1000 } } };
    expect(stockOn(feed, '2026-12-10')).toEqual({ kg: 760, daysLeft: 3 });
    expect(stockOn(feed, '2026-12-20')).toEqual({ kg: 0, daysLeft: 0 });
  });

  it('sayım gün sonudur: aynı günün tüketimi ve alımı düşülmez', () => {
    const { feed, ops } = planStockCount(
      { ...fed, purchases: { e1: { date: '2026-12-10', kg: 1000 } } },
      { date: '2026-12-10', kg: 500 },
      { eventId: 'c1', createdBy: 'u1', createdAt: '2026-12-10T20:00:00+03:00' },
    );
    expect(feed.purchases).toEqual({});
    expect(stockOn(feed, '2026-12-10')).toEqual({ kg: 500, daysLeft: 2 });
    expect(stockOn(feed, '2026-12-11')).toEqual({ kg: 260, daysLeft: 1 });
    expect(ops.map((o) => o.path)).toEqual(['events/c1', 'feedItems/tmr']);
  });

  it('tüketim değişince geçmiş günler eski miktarla kalır', () => {
    const next = withRation(fed, '2026-12-05', { lactating: 100 });
    const feed = { ...next, count: { date: '2026-12-03', kg: 1000 } };
    expect(stockOn(feed, '2026-12-05')?.kg).toBe(1000 - 240 - 100);
  });

  it('geriye dönük kayıt, sonraki kayda kadar geçerlidir', () => {
    const feed = withRation(fed, '2026-09-01', { lactating: 150 });
    expect(dailyKg(feed, '2026-08-31')).toBe(0);
    expect(dailyKg(feed, '2026-11-30')).toBe(150);
    expect(dailyKg(feed, '2026-12-01')).toBe(240);
  });

  it('baş sayıları evreden gruba', () => {
    expect(
      headCounts([{ stage: 'lactating_cow' }, { stage: 'pregnant_heifer' }, { stage: 'heifer' }]),
    ).toMatchObject({ lactating: 1, heifer: 2, dry: 0 });
  });
});
