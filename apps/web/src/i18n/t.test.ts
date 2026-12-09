import { describe, expect, it } from 'vitest';
import { t } from './t';

describe('t()', () => {
  it('anahtarı Türkçe metne çevirir', () => {
    expect(t('app.name')).toBe('Sürü Asistanı');
  });
  it('yer tutucusuz metni değiştirmez', () => {
    expect(t('app.tagline', { x: 1 })).toBe(t('app.tagline'));
  });
});
