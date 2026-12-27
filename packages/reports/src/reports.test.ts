import { describe, expect, it } from 'vitest';
import { canSeeReport, isReportId, REPORT_IDS, ReportParamsSchema, REPORTS, reportById } from '.';
import { rangeOf, resolveRange } from './range';

describe('katalog', () => {
  it('her kimliğin tek tanımı var', () => {
    expect(REPORTS.map((r) => r.id)).toEqual([...REPORT_IDS]);
    expect(isReportId('feed_cost_per_liter')).toBe(false);
  });

  it('parametreler katı doğrulanır', () => {
    expect(ReportParamsSchema.safeParse({ animalId: 'imp-0012', from: '2026-01-01' }).success).toBe(
      true,
    );
    expect(ReportParamsSchema.safeParse({ animalId: 'a/b' }).success).toBe(false);
    expect(ReportParamsSchema.safeParse({ group: 'x' }).success).toBe(false);
  });

  it('aylık sayaç raporu yalnızca sahip ve yöneticiye', () => {
    const def = reportById('herd_milk_trend');
    expect(canSeeReport('owner', def)).toBe(true);
    expect(canSeeReport('manager', def)).toBe(true);
    expect(canSeeReport('worker', def)).toBe(false);
  });
});

describe('aralık', () => {
  const today = '2026-03-31';
  it('ay ve yıl sınırları', () => {
    expect(rangeOf('this_month', today)).toEqual({ from: '2026-03-01', to: '2026-03-31' });
    expect(rangeOf('next_month', today)).toEqual({ from: '2026-04-01', to: '2026-04-30' });
    expect(rangeOf('this_year', today)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(rangeOf('last_7_days', today)).toEqual({ from: '2026-03-25', to: today });
    expect(rangeOf('last_2_months', today)).toEqual({ from: '2026-02-01', to: today });
  });

  it('açık tarih önceliklidir, geçersizse sözlü aralığa düşer', () => {
    expect(resolveRange({ from: '2026-02-01', range: 'this_year' }, today)).toEqual({
      from: '2026-02-01',
      to: today,
    });
    expect(resolveRange({ from: '2026-13-01', range: 'this_month' }, today)?.from).toBe(
      '2026-03-01',
    );
    expect(resolveRange({ from: '2026-05-01' }, today)).toBeUndefined();
    expect(resolveRange({ range: 'geçen yaz' }, today)).toBeUndefined();
  });
});

describe('finans raporları', () => {
  it('yalnızca finans yetkisi olan roller görür', () => {
    for (const id of ['milk_cost', 'finance_summary', 'calf_compare'] as const) {
      expect(canSeeReport('advisor', reportById(id))).toBe(true);
      expect(canSeeReport('worker', reportById(id))).toBe(false);
      expect(canSeeReport('vet', reportById(id))).toBe(false);
    }
  });
});
