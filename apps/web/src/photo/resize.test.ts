import { describe, expect, it } from 'vitest';
import { targetSize } from './resize';

describe('targetSize', () => {
  it('uzun kenarı sınıra indirir, küçüğü büyütmez', () => {
    expect(targetSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(targetSize(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(targetSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
