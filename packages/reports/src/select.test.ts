import { describe, expect, it } from 'vitest';
import type { Animal, AnimalView, TaskView } from '@suru/domain';
import { expectedCalvings, heiferPipeline, monthsBetween, tasksWithPrefix } from './select';

const animal = (id: string, over: Partial<Animal>) =>
  ({ id, active: true, repro: 'pregnant', ...over }) as Animal;

describe('beklenen doğumlar', () => {
  const range = { from: '2026-01-01', to: '2026-12-31' };
  it('aralık sınırları dahil, pasif ve tarihsiz olanlar yok', () => {
    const list = expectedCalvings(
      [
        animal('b', { expectedCalvingDate: '2026-12-31', repro: 'inseminated' }),
        animal('a', { expectedCalvingDate: '2026-01-01' }),
        animal('c', { expectedCalvingDate: '2027-01-01' }),
        animal('d', { expectedCalvingDate: '2026-05-01', active: false }),
        animal('e', {}),
      ],
      range,
    );
    expect(list.map((x) => [x.animalId, x.confirmed])).toEqual([
      ['a', true],
      ['b', false],
    ]);
  });
});

describe('seçiciler', () => {
  it('düve listesi erkekleri ve inekleri dışarıda bırakır', () => {
    const view = (id: string, stage: AnimalView['stage'], male?: true) =>
      ({ id, stage, ...(male && { male }) }) as AnimalView;
    const list = heiferPipeline([
      view('1', 'suckling_calf'),
      view('2', 'suckling_calf', true),
      view('3', 'lactating_cow'),
      view('4', 'pregnant_heifer'),
    ]);
    expect(list.map((a) => a.id)).toEqual(['4', '1']);
  });

  it('görev öneki', () => {
    const tasks = [{ titleKey: 'task.dry01' }, { titleKey: 'task.repro01' }] as TaskView[];
    expect(tasksWithPrefix(tasks, 'task.dry')).toHaveLength(1);
  });

  it('ay anahtarları yıl sınırını geçer ve 24 ile sınırlıdır', () => {
    expect(monthsBetween({ from: '2025-11-30', to: '2026-01-01' })).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
    ]);
    expect(monthsBetween({ from: '2020-01-01', to: '2026-01-01' })).toHaveLength(24);
  });
});
