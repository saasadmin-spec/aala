import { describe, expect, it } from 'vitest';
import { isInWithdrawal } from '../summary';
import { day, ev, run } from './testkit';

/** R-HEALTH-01: yalnızca kullanıcının girdiği tarih izlenir (ilke 7). Görev veya öneri üretilmez. */
describe('R-HEALTH-01 arınma takibi', () => {
  const treated = [
    ev('treatment', 0, { milkWithdrawalUntil: day(4), meatWithdrawalUntil: day(10) }),
  ];
  it('bitiş günü dahil arınmada, ertesi gün değil', () => {
    const r = run(treated, 4);
    expect(r.state).toMatchObject({ milkWithdrawalUntil: day(4), meatWithdrawalUntil: day(10) });
    expect(isInWithdrawal(r.state, day(10))).toBe(true);
    expect(isInWithdrawal(r.state, day(11))).toBe(false);
  });
  it('birden fazla tedavide en geç tarih; tarih girilmemişse alan yok', () => {
    const two = [...treated, ev('treatment', 1, { milkWithdrawalUntil: day(8) })];
    expect(run(two, 2).state.milkWithdrawalUntil).toBe(day(8));
    expect(run([ev('treatment', 0)], 1).state.milkWithdrawalUntil).toBeUndefined();
  });
  it('iptal edilen tedavi zaman çizgisine girmez', () => {
    expect(run([], 1).state.milkWithdrawalUntil).toBeUndefined();
  });
});
