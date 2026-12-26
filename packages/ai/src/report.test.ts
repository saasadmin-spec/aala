import { describe, expect, it } from 'vitest';
import { animalIndex, toActions } from './actions';
import { scoreCase } from './score';
import { functionDeclarations, type ToolCall } from './tools';

const animals = [{ id: 'a1', tag: '0101', name: 'Sarıkız' }];
const call = (args: Record<string, unknown>): ToolCall => ({
  tool: 'show_report',
  args: { transcript: 't', ...args },
});
const run = (args: Record<string, unknown>) => toActions([call(args)], animals, '2026-03-31')[0];

describe('show_report', () => {
  it('katalog açıklamaları araca eklenir', () => {
    const tool = functionDeclarations().find((f) => f.name === 'show_report');
    expect(tool?.description).toContain('upcoming_calvings: Beklenen doğumlar');
  });

  it('hayvan ve sözlü aralık istemcide çözülür', () => {
    expect(
      run({
        reportId: 'animal_milk_curve',
        params: { animalRef: 'Sarıkız', range: 'last_2_months' },
      }),
    ).toMatchObject({
      kind: 'show_report',
      reportId: 'animal_milk_curve',
      params: { animalId: 'a1', from: '2026-02-01', to: '2026-03-31' },
    });
  });

  it('raporun kabul etmediği ve eşlenemeyen parametre atılır', () => {
    expect(run({ reportId: 'herd_overview', params: { range: 'this_year' } })).toMatchObject({
      params: {},
    });
    expect(run({ reportId: 'animal_milk_curve', params: { animalRef: 'Yok' } })).toMatchObject({
      params: {},
    });
  });

  it('katalog dışı kimlik anlaşılmadı sayılır', () => {
    expect(run({ reportId: 'feed_cost_per_liter' })).toEqual({ kind: 'not_understood' });
  });

  it('puanlayıcı rapor hayvanını ve dönemini ölçer', () => {
    const idx = animalIndex(animals);
    const expected = [
      { tool: 'show_report', params: { animalRef: 'Sarıkız', range: 'last_2_months' } },
    ];
    const good = call({ params: { animalRef: '0101', range: 'last_2_months' } });
    expect(scoreCase(expected, [good], idx)).toMatchObject({ animals: true, date: true });
    expect(scoreCase(expected, [call({})], idx)).toMatchObject({ animals: false, date: false });
  });

  it('puanlayıcı rapor kimliğini yalnızca beklenende varsa karşılaştırır', () => {
    const idx = animalIndex(animals);
    const actual = [call({ reportId: 'kpi_milk' })];
    expect(scoreCase([{ tool: 'show_report' }], actual, idx).tool).toBe(true);
    expect(scoreCase([{ tool: 'show_report', reportId: 'kpi_milk' }], actual, idx).tool).toBe(true);
    expect(scoreCase([{ tool: 'show_report', reportId: 'kpi_repro' }], actual, idx).tool).toBe(
      false,
    );
  });
});
