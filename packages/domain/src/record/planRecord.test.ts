import { describe, expect, it } from 'vitest';
import { addDays } from '../date';
import { cow, T0 } from '../rules/testkit';
import { RECENT_EVENT_LIMIT, type RecentEvent } from '../schemas/animal';
import { affectedAnimalIds, planRecord } from './planRecord';
import { context, event, fieldsOf, opAt, record } from './testkit';

const id = cow().id;
const animalPath = `animals/${id}`;
const calving: RecentEvent = { id: 'c1', type: 'calving', date: addDays(T0, -100) };

describe('planRecord', () => {
  it('tohumlama: olay, hayvan, görev, özet ve sayaç tek planda', () => {
    const plan = planRecord(context([record([calving])]), [event('e1', 'insemination', T0)]);
    expect(plan.ops.map((o) => o.path.split('/')[0])).toEqual(
      expect.arrayContaining(['events', 'animals', 'tasks', 'summary', 'stats']),
    );
    const animal = fieldsOf(opAt(plan.ops, animalPath));
    expect(animal.repro).toMatchObject({ value: 'inseminated' });
    expect(animal['recent.e1']).toMatchObject({ value: { type: 'insemination', date: T0 } });
    const summary = fieldsOf(opAt(plan.ops, 'summary/current'));
    expect(summary.version).toMatchObject({ increment: 1 });
    expect(summary[`animals.${id}`]).toMatchObject({ value: { repro: 'inseminated' } });
    expect(fieldsOf(opAt(plan.ops, 'stats/2026-03')).inseminations).toMatchObject({ increment: 1 });
    expect(plan.missing).toEqual([]);
  });

  it('yalnızca 30 gün içindeki görevler yazılır', () => {
    const service = event('e1', 'insemination', T0);
    const check = event('e2', 'pregnancy_check', T0, { result: 'positive' });
    const plan = planRecord(context([record([calving])]), [service, check]);
    const dues = plan.ops.flatMap((o) =>
      o.op === 'set' && o.path.startsWith('tasks/') ? [o.data.dueDate as string] : [],
    );
    expect(dues.every((d) => d <= addDays(T0, 30))).toBe(true);
  });

  it('koşulu kalkan görev kapatılır, hayvandan ve özetten silinir', () => {
    const first = planRecord(context([record([calving])]), [event('e1', 'insemination', T0)]);
    const before = record([calving, { id: 'e1', type: 'insemination', date: T0 }]);
    before.tasks = first.ops.flatMap((o) =>
      o.op === 'set' && o.path.startsWith('tasks/') ? [o.data as never] : [],
    );
    expect(before.tasks.length).toBeGreaterThan(0);
    const next = planRecord(context([before], 5), [event('e2', 'heat_observed', addDays(T0, 5))]);
    const closed = before.tasks[0]!.id;
    expect(opAt(next.ops, `tasks/${closed}`)).toMatchObject({
      data: { status: 'dismissed', closedReason: 'rule_resolved' },
    });
    expect(fieldsOf(opAt(next.ops, animalPath))[`tasks.${closed}`]).toMatchObject({ remove: true });
    expect(fieldsOf(opAt(next.ops, 'summary/current'))[`tasks.${closed}`]).toMatchObject({
      remove: true,
    });
  });

  it('süt ve not kaydı hayvana ve özete dokunmaz (2 yazma)', () => {
    const milk = event('m1', 'milk_session', T0, { measurements: [{ animalId: id, liters: 12 }] });
    expect(affectedAnimalIds([milk])).toEqual([]);
    const plan = planRecord(context([]), [milk]);
    expect(plan.ops.map((o) => o.path)).toEqual(['events/m1', 'stats/2026-03']);
    expect(planRecord(context([]), [event('n1', 'note', T0, { text: 'x' })]).ops).toHaveLength(1);
  });

  it('grup değişikliği grubu yazar', () => {
    const plan = planRecord(context([record([calving])]), [
      event('g1', 'group_move', T0, { toGroup: 'Yakın kuru' }),
    ]);
    expect(fieldsOf(opAt(plan.ops, animalPath)).group).toMatchObject({ value: 'Yakın kuru' });
  });

  it('yerelde olmayan hayvan: olay ve zaman çizgisi yine yazılır', () => {
    const plan = planRecord(context([]), [event('e1', 'heat_observed', T0)]);
    expect(plan.missing).toEqual([id]);
    expect(Object.keys(fieldsOf(opAt(plan.ops, animalPath)))).toEqual(['recent.e1']);
    expect(opAt(plan.ops, 'summary/current')).toBeUndefined();
  });

  it('zaman çizgisi sınırı aşılınca en eski silinir; düşen doğum sayaca eklenir', () => {
    const heats: RecentEvent[] = Array.from({ length: RECENT_EVENT_LIMIT - 1 }, (_, i) => ({
      id: `h${i}`,
      type: 'heat_observed',
      date: addDays(T0, -50 + i),
    }));
    const plan = planRecord(context([record([calving, ...heats])]), [
      event('e1', 'heat_observed', T0),
    ]);
    const fields = fieldsOf(opAt(plan.ops, animalPath));
    expect(fields['recent.c1']).toMatchObject({ remove: true });
    expect(fields.priorLactations).toMatchObject({ value: 1 });
  });

  it('boş (undefined) alanlar yazılmaz', () => {
    const note = {
      ...event('n1', 'note', T0, { text: 'x' }),
      time: undefined,
      animalIds: undefined,
    };
    const op = planRecord(context([]), [note]).ops[0] as { data: object };
    expect(Object.keys(op.data)).not.toContain('time');
    expect(Object.keys(op.data)).not.toContain('animalIds');
  });

  it('geçersiz olay plan üretmez', () => {
    expect(() => planRecord(context([]), [event('e1', 'pregnancy_check', T0)])).toThrow();
  });
});
