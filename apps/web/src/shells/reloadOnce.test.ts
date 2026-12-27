import { describe, expect, it } from 'vitest';
import { mayReload } from './reloadOnce';

describe('mayReload', () => {
  it('ilk hatada yenilemeye izin verir', () => {
    expect(mayReload(null, 1_000_000)).toBe(true);
  });
  it('bir dakika içinde ikinci kez yenilemez', () => {
    expect(mayReload('1000000', 1_000_000 + 60_000)).toBe(false);
  });
  it('bir dakika sonra yeniden izin verir', () => {
    expect(mayReload('1000000', 1_000_000 + 60_001)).toBe(true);
  });
});
