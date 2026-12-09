import { beforeEach, describe, expect, it } from 'vitest';
import { countReads, countWrites, getCounts, resetCounts } from './readCounter';

describe('readCounter (dev modu)', () => {
  beforeEach(() => resetCounts());
  it('okuma ve yazmaları toplar', () => {
    countReads(3, 'summary');
    countReads(1);
    countWrites(5, 'commitRecord');
    expect(getCounts()).toEqual({ reads: 4, writes: 5 });
  });
  it('sıfır ve negatif değerleri yok sayar', () => {
    countReads(0);
    countWrites(-2);
    expect(getCounts()).toEqual({ reads: 0, writes: 0 });
  });
  it('resetCounts sıfırlar', () => {
    countReads(2);
    resetCounts();
    expect(getCounts()).toEqual({ reads: 0, writes: 0 });
  });
});
