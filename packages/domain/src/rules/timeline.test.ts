import { describe, expect, it } from 'vitest';
import type { DomainEvent } from '../schemas/events';
import { sortTimeline, toRecentEvents } from './timeline';

const base = { source: 'manual', createdBy: 'u', createdAt: '2026-01-01T08:00:00+03:00' } as const;
const ev = (id: string, type: string, date: string, extra: object = {}): DomainEvent =>
  ({ ...base, id, type, date, animalIds: ['a'], payload: {}, ...extra }) as DomainEvent;

describe('toRecentEvents', () => {
  it('iptal edilen, başka hayvana ait ve ilgisiz olayları atar', () => {
    const out = toRecentEvents('a', [
      ev('1', 'insemination', '2026-01-05'),
      ev('2', 'insemination', '2026-01-06', { voidedAt: base.createdAt, voidedBy: 'u' }),
      ev('3', 'heat_observed', '2026-01-04', { animalIds: ['b'] }),
      ev('4', 'note', '2026-01-04'),
    ]);
    expect(out.map((e) => e.id)).toEqual(['1']);
  });

  it('muayene sonucu, arınma tarihleri ve ağırlığı taşır', () => {
    const out = toRecentEvents('a', [
      ev('1', 'pregnancy_check', '2026-02-01', { payload: { result: 'positive' } }),
      ev('2', 'treatment', '2026-02-02', { payload: { milkWithdrawalUntil: '2026-02-09' } }),
      ev('3', 'weight', '2026-02-03', { payload: { kg: 400 } }),
    ]);
    expect(out).toEqual([
      { id: '1', type: 'pregnancy_check', date: '2026-02-01', result: 'positive' },
      { id: '2', type: 'treatment', date: '2026-02-02', milkWithdrawalUntil: '2026-02-09' },
      { id: '3', type: 'weight', date: '2026-02-03', kg: 400 },
    ]);
  });
});

describe('sortTimeline', () => {
  it('aynı günde kızgınlık tohumlamadan, tohumlama muayeneden önce gelir', () => {
    const out = sortTimeline([
      { id: 'c', type: 'pregnancy_check', date: '2026-01-01' },
      { id: 'b', type: 'insemination', date: '2026-01-01' },
      { id: 'a', type: 'heat_observed', date: '2026-01-01' },
    ]);
    expect(out.map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });
});
