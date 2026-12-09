import { describe, expect, it } from 'vitest';
import { AnimalSchema, RECENT_EVENT_LIMIT } from './animal';

const cow = {
  id: 'a1',
  earTag: 'TR100000000312',
  shortTag: '0312',
  name: 'Sarıkız',
  aliases: ['Sarıkız', 'Sarı Kız'],
  sex: 'female' as const,
  active: true,
  stage: 'lactating_cow' as const,
  repro: 'voluntary_waiting' as const,
  derivedAt: 'rules-1@2026-10-15',
  recent: [{ id: 'e1', type: 'calving' as const, date: '2026-09-01' }],
};
const parse = (a: unknown) => AnimalSchema.safeParse(a);

describe('Animal', () => {
  it('geçerli inek', () => expect(parse(cow).success).toBe(true));
  it('küpe biçimi: TR + 12 hane', () => {
    expect(parse({ ...cow, earTag: 'TR12345' }).success).toBe(false);
    expect(parse({ ...cow, earTag: 'tr100000000312' }).success).toBe(false);
  });
  it('shortTag küpenin son 4 hanesi', () =>
    expect(parse({ ...cow, shortTag: '0313' }).success).toBe(false));
  it('erkek hayvan dişi aşamasında olamaz', () =>
    expect(parse({ ...cow, sex: 'male' }).success).toBe(false));
  it('dişi hayvan dana olamaz', () =>
    expect(parse({ ...cow, stage: 'young_bull' }).success).toBe(false));
  it('erkek dana geçerli', () =>
    expect(
      parse({ ...cow, sex: 'male', stage: 'young_bull', repro: 'not_applicable' }).success,
    ).toBe(true));
  it('yakın kuru yalnızca kuru dönem veya gebe düvede', () => {
    expect(parse({ ...cow, closeUp: true }).success).toBe(false);
    expect(parse({ ...cow, stage: 'dry_cow', closeUp: true }).success).toBe(true);
  });
  it('süt ve et arınması ayrı alanlar', () =>
    expect(
      parse({ ...cow, milkWithdrawalUntil: '2026-10-20', meatWithdrawalUntil: '2026-11-15' })
        .success,
    ).toBe(true));
  it('yaşam çizgisi üst sınırı', () => {
    const many = Array.from({ length: RECENT_EVENT_LIMIT + 1 }, (_, i) => ({
      id: `e${i}`,
      type: 'heat_observed' as const,
      date: '2026-09-01',
    }));
    expect(parse({ ...cow, recent: many }).success).toBe(false);
    expect(parse({ ...cow, recent: many.slice(0, RECENT_EVENT_LIMIT) }).success).toBe(true);
  });
  it('yaşam çizgisinde yalnızca anahtar olay türleri', () =>
    expect(
      parse({ ...cow, recent: [{ id: 'e', type: 'hoof_trim', date: '2026-09-01' }] }).success,
    ).toBe(false));
});
