import { describe, expect, it } from 'vitest';
import { defaultSettings, resolveSettings } from '../schemas/settings';
import { parameterRange, planParameterChange } from './parameters';

const plan = (edits: Parameters<typeof planParameterChange>[1]) =>
  planParameterChange(defaultSettings, edits);

describe('planParameterChange', () => {
  it('yalnızca değişenleri döndürür, virgülü ondalık sayar', () => {
    const result = plan({ weaningAgeDays: '75', meterOverReadPct: '2,5', gestationDays: '280' });
    expect(result.changes).toEqual([
      { key: 'weaningAgeDays', from: 60, to: 75 },
      { key: 'meterOverReadPct', from: 3, to: 2.5 },
    ]);
    expect(result.invalid).toEqual([]);
  });
  it('aralık sınırları dahil; dışı, boş ve kesirli gün geçersiz', () => {
    const { min, max } = parameterRange('weaningAgeDays');
    expect(plan({ weaningAgeDays: String(min) }).invalid).toEqual([]);
    expect(plan({ weaningAgeDays: String(max) }).invalid).toEqual([]);
    for (const bad of [String(min - 1), String(max + 1), '', 'abc', '60,5'])
      expect(plan({ weaningAgeDays: bad }).invalid, bad).toEqual(['weaningAgeDays']);
  });
});

it('aralıklar içindeki her uç birleşim ayar şemasından geçer', () => {
  expect(() =>
    resolveSettings({ dryOffBeforeCalving: 45, closeUpBeforeCalving: 28 }),
  ).not.toThrow();
});
