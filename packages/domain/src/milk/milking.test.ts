import { describe, expect, it } from 'vitest';
import {
  MILKING_SLOTS,
  MilkingSlotSchema,
  allowedMilkings,
  compareMilkings,
  isValidMilking,
} from './milking';

describe('MilkingSlotSchema', () => {
  it('dört adlandırılmış seansı kabul eder', () => {
    for (const s of MILKING_SLOTS) expect(MilkingSlotSchema.safeParse(s).success).toBe(true);
  });
  it('numara, bilinmeyen ad ve eski alan değerlerini reddeder', () => {
    for (const v of [1, 3, '1', 'night', '', null]) {
      expect(MilkingSlotSchema.safeParse(v).success).toBe(false);
    }
  });
});

describe('allowedMilkings / isValidMilking', () => {
  it('2 sağım: sabah, akşam, gün toplamı', () => {
    expect(allowedMilkings(2)).toEqual(['morning', 'evening', 'day']);
    expect(isValidMilking('noon', 2)).toBe(false);
    expect(isValidMilking('evening', 2)).toBe(true);
  });
  it('3 sağım: sabah, öğlen, akşam, gün toplamı', () => {
    expect(allowedMilkings(3)).toEqual(['morning', 'noon', 'evening', 'day']);
    expect(isValidMilking('noon', 3)).toBe(true);
  });
  it('gün toplamı her durumda geçerli', () => {
    expect(isValidMilking('day', 2)).toBe(true);
    expect(isValidMilking('day', 3)).toBe(true);
  });
});

describe('compareMilkings', () => {
  it('sabah < öğlen < akşam', () => {
    expect(compareMilkings('morning', 'noon')).toBeLessThan(0);
    expect(compareMilkings('noon', 'evening')).toBeLessThan(0);
    expect(compareMilkings('evening', 'morning')).toBeGreaterThan(0);
    expect(compareMilkings('noon', 'noon')).toBe(0);
  });
  it('gün toplamı karşılaştırılamaz', () => {
    expect(compareMilkings('day', 'morning')).toBeNull();
    expect(compareMilkings('evening', 'day')).toBeNull();
  });
});
