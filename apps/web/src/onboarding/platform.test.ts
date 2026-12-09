import { describe, expect, it } from 'vitest';
import { needsIosInstallGuide } from './platform';

describe('needsIosInstallGuide', () => {
  it('iPhone tarayıcısında gösterir; ana ekrandaysa ve diğer cihazlarda göstermez', () => {
    expect(needsIosInstallGuide({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' })).toBe(
      true,
    );
    expect(needsIosInstallGuide({ userAgent: 'Mozilla/5.0 (iPhone)', standalone: true })).toBe(
      false,
    );
    expect(needsIosInstallGuide({ userAgent: 'Mozilla/5.0 (Linux; Android 14)' })).toBe(false);
  });
});
