import { describe, expect, it } from 'vitest';
import { SETTING_RANGES, SettingsSchema, defaultSettings, resolveSettings } from './settings';

describe('defaultSettings', () => {
  it('şemadan geçer', () => expect(SettingsSchema.safeParse(defaultSettings).success).toBe(true));
  it('docs/05 tablosundaki değerler', () => {
    expect(defaultSettings).toMatchObject({
      gestationDays: 280,
      estrusCycleDays: 21,
      returnHeatWindow: [18, 24],
      pregnancyCheckDays: 32,
      voluntaryWaitingDays: 50,
      noHeatAlertDays: 70,
      dryOffBeforeCalving: 60,
      closeUpBeforeCalving: 21,
      weaningAgeDays: 60,
      heiferBreedingAgeMonths: 14,
      heiferBreedingWeightRatio: 0.55,
      matureWeightKg: 650,
      colostrumHours: 2,
      freshCowCheckDays: 10,
    });
  });
  it('her aralıklı ayar kendi aralığı içinde', () => {
    for (const [key, [min, max]] of Object.entries(SETTING_RANGES)) {
      const v = defaultSettings[key as keyof typeof SETTING_RANGES];
      expect(v, key).toBeGreaterThanOrEqual(min);
      expect(v, key).toBeLessThanOrEqual(max);
    }
  });
});

describe('resolveSettings', () => {
  it('boş girdi varsayılanları verir', () => expect(resolveSettings()).toEqual(defaultSettings));
  it('tenant değeri varsayılanı ezer, geri kalan korunur', () => {
    const s = resolveSettings({ voluntaryWaitingDays: 60 });
    expect(s.voluntaryWaitingDays).toBe(60);
    expect(s.gestationDays).toBe(280);
  });
  it('undefined değerler varsayılanı bozmaz', () =>
    expect(resolveSettings({ gestationDays: undefined }).gestationDays).toBe(280));
  it('sınır değerleri kabul edilir, bir ötesi reddedilir', () => {
    for (const [key, [min, max]] of Object.entries(SETTING_RANGES)) {
      if (key === 'dryOffBeforeCalving' || key === 'closeUpBeforeCalving') continue; // çapraz kural
      expect(() => resolveSettings({ [key]: min }), `${key} min`).not.toThrow();
      expect(() => resolveSettings({ [key]: max }), `${key} max`).not.toThrow();
      expect(() => resolveSettings({ [key]: max + 1 }), `${key} max+1`).toThrow();
      expect(() => resolveSettings({ [key]: min - 1 }), `${key} min-1`).toThrow();
    }
  });
  it('kuruya ayırma yakın kurudan önce olmalı', () =>
    expect(() =>
      resolveSettings({ dryOffBeforeCalving: 45, closeUpBeforeCalving: 28 }),
    ).not.toThrow());
  it('sağım saatleri sayısı sağım sayısıyla eşleşmeli', () => {
    expect(() => resolveSettings({ milkingsPerDay: 3 })).toThrow();
    expect(() =>
      resolveSettings({ milkingsPerDay: 3, milkingTimes: ['05:00', '13:00', '21:00'] }),
    ).not.toThrow();
  });
  it('geri dönüş penceresi artan olmalı', () =>
    expect(() => resolveSettings({ returnHeatWindow: [24, 18] })).toThrow());
});
