import { describe, expect, it } from 'vitest';
import { dateLabel, dateParts } from './dates';

describe('tarih etiketi', () => {
  it('bugün, aynı yıl, farklı yıl', () => {
    expect(dateLabel('2026-10-15', '2026-10-15')).toBe('Bugün');
    expect(dateLabel('2026-10-04', '2026-10-15')).toBe('4 Eki');
    expect(dateLabel('2027-02-01', '2026-10-15')).toBe('1 Şub 2027');
    expect(dateParts('2026-01-09')).toMatchObject({ day: 9, month: 'Oca' });
  });
});
