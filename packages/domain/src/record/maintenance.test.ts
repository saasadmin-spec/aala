import { describe, expect, it } from 'vitest';
import { addDays } from '../date';
import { cow, T0 } from '../rules/testkit';
import type { RecentEvent } from '../schemas/animal';
import type { Summary } from '../schemas/summary';
import { buildSummary, toCompactAnimal } from '../summary';
import { planMaintenance } from './maintenance';
import { context, fieldsOf, NOW, opAt, record } from './testkit';

const id = cow().id;
const calving: RecentEvent = { id: 'c1', type: 'calving', date: addDays(T0, -100) };
const summaryOf = (over: Partial<Summary> = {}): Summary => ({
  ...buildSummary({ animals: [record([calving]).animal], tasks: [], version: 3, updatedAt: NOW }),
  ...over,
});
const run = (summary: Summary | undefined, day = 0, records = [record([calving])]) => {
  const c = context(records, day);
  return planMaintenance({ ...c, animals: records, summary });
};

describe('planMaintenance', () => {
  it('kayıt girilmeden de zamana bağlı görev oluşur', () => {
    const ops = run(summaryOf());
    expect(ops.some((o) => o.path.startsWith('tasks/'))).toBe(true);
    const fields = fieldsOf(opAt(ops, 'summary/current'));
    expect(fields.maintainedOn).toMatchObject({ value: T0 });
    expect(Object.keys(fields).some((k) => k.startsWith('tasks.'))).toBe(true);
  });

  it('ikinci çalıştırma yalnızca tarihi yazar', () => {
    const first = run(summaryOf());
    const animal = record([calving]);
    animal.tasks = first.flatMap((o) =>
      o.op === 'set' && o.path.startsWith('tasks/') ? [o.data as never] : [],
    );
    const tasks = Object.fromEntries(
      Object.entries(fieldsOf(opAt(first, 'summary/current'))).flatMap(([k, f]) =>
        k.startsWith('tasks.') && 'value' in f ? [[k.slice(6), f.value]] : [],
      ),
    ) as Summary['tasks'];
    const ops = run(summaryOf({ tasks }), 0, [animal]);
    // Ertesi gün de değişen bir şey yoksa hayvan yazılmaz (derivedAt tek başına yazma sebebi değil).
    expect(run(summaryOf({ tasks }), 1, [animal]).map((o) => o.path)).toEqual(['summary/current']);
    expect(ops.map((o) => o.path)).toEqual(['summary/current']);
    expect(Object.keys(fieldsOf(ops[0]))).toEqual(['version', 'updatedAt', 'maintainedOn']);
  });

  it('özette bozulan hayvanı düzeltir, artık olmayanı siler, kurulum görevini korur', () => {
    const ghost = { ...toCompactAnimal(record([calving]).animal) };
    const setup = {
      ruleId: 'R-SETUP-01',
      kind: 'action' as const,
      dueDate: T0,
      titleKey: 'task.setupFeed',
      params: {},
    };
    const ops = run(
      summaryOf({
        animals: { [id]: { ...ghost, repro: 'pregnant' }, gone: ghost },
        tasks: { s1: setup, orphan: { ...setup, animalId: 'gone' } },
      }),
    );
    const fields = fieldsOf(opAt(ops, 'summary/current'));
    expect(fields[`animals.${id}`]).toHaveProperty('value');
    expect(fields['animals.gone']).toMatchObject({ remove: true });
    expect(fields['tasks.orphan']).toMatchObject({ remove: true });
    expect(fields['tasks.s1']).toBeUndefined();
  });

  it('eski biçimli özet baştan kurulur', () => {
    const fields = fieldsOf(opAt(run(undefined), 'summary/current'));
    expect(fields.schema).toMatchObject({ value: 2 });
    expect(fields.animals).toHaveProperty('value');
    expect(fields.openTasks).toMatchObject({ remove: true });
  });
});

it('parametre değişince açık görevin günü de değişir (sütten kesme)', () => {
  const calfRecord = () => record([], { birthDate: addDays(T0, -40) });
  const due = (weaningAgeDays: number, animal = calfRecord()) => {
    const c = context([animal]);
    const ops = planMaintenance({
      ...c,
      settings: { ...c.settings, weaningAgeDays },
      animals: [animal],
      summary: undefined,
    });
    return ops.flatMap((o) => {
      const data = o.op === 'set' ? (o.data as { titleKey?: string; dueDate?: string }) : {};
      return data.titleKey === 'task.calf02' ? [data] : [];
    });
  };
  const first = due(60);
  expect(first.map((t) => t.dueDate)).toEqual([addDays(T0, 20)]);
  const animal = calfRecord();
  animal.tasks = first as never;
  expect(due(75, animal).map((t) => t.dueDate)).toEqual([addDays(T0, 35)]);
});
