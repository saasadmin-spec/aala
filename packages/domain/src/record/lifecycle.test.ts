import { describe, expect, it } from 'vitest';
import { addDays } from '../date';
import { cow, T0 } from '../rules/testkit';
import type { RecentEvent } from '../schemas/animal';
import { animalFromDoc } from '../schemas/animalDoc';
import type { Task } from '../schemas/task';
import { calfId } from './createAnimal';
import { affectedAnimalIds, planRecord } from './planRecord';
import { planTaskAction } from './taskAction';
import { context, event, fieldsOf, NOW, opAt, record } from './testkit';

const id = cow().id;
const animalPath = `animals/${id}`;
const bred: RecentEvent = { id: 'i1', type: 'insemination', date: addDays(T0, -280) };
const calving = event('c9', 'calving', T0, {
  calves: [
    { sex: 'female', earTag: 'TR340108000777', stillborn: false },
    { sex: 'male', tempId: 'g1', stillborn: false },
    { sex: 'male', stillborn: true },
  ],
});

describe('doğum', () => {
  it('canlı buzağılar oluşur; küpesiz olan da kaydedilir', () => {
    const plan = planRecord(context([record([bred])]), [calving]);
    const first = opAt(plan.ops, `animals/${calfId('c9', 0)}`);
    const second = opAt(plan.ops, `animals/${calfId('c9', 1)}`);
    expect(opAt(plan.ops, `animals/${calfId('c9', 2)}`)).toBeUndefined();
    const calf = animalFromDoc((first as { data: unknown }).data);
    expect(calf.animal).toMatchObject({ shortTag: '0777', stage: 'suckling_calf', damId: id });
    expect(calf.createdByEventId).toBe('c9');
    expect(calf.tasks.map((t) => t.ruleId)).toContain('R-CALF-01');
    expect(animalFromDoc((second as { data: unknown }).data).animal.earTag).toBeUndefined();
    expect(fieldsOf(opAt(plan.ops, animalPath)).stage).toMatchObject({ value: 'lactating_cow' });
    expect(fieldsOf(opAt(plan.ops, 'summary/current'))[`animals.${calfId('c9', 1)}`]).toBeDefined();
  });

  it('doğum iptali buzağıları pasifler ve özetten siler', () => {
    const first = planRecord(context([record([bred])]), [calving]);
    const calf = animalFromDoc(
      (opAt(first.ops, `animals/${calfId('c9', 0)}`) as { data: unknown }).data,
    );
    const dam = record([bred, { id: 'c9', type: 'calving', date: T0 }]);
    expect(affectedAnimalIds([], [calving])).toContain(calfId('c9', 1));
    const plan = planRecord(context([dam, calf], 1), [], [calving]);
    expect(fieldsOf(opAt(plan.ops, `animals/${calfId('c9', 0)}`)).active).toMatchObject({
      value: false,
    });
    const summary = fieldsOf(opAt(plan.ops, 'summary/current'));
    expect(summary[`animals.${calfId('c9', 0)}`]).toMatchObject({ remove: true });
    expect(plan.missing).toEqual([calfId('c9', 1)]);
    expect(fieldsOf(opAt(plan.ops, animalPath))['recent.c9']).toMatchObject({ remove: true });
    expect(fieldsOf(opAt(plan.ops, 'events/c9')).voidedBy).toMatchObject({ value: 'u1' });
    expect(fieldsOf(opAt(plan.ops, 'stats/2026-03')).calvings).toMatchObject({ increment: -1 });
  });
});

describe('satış, ölüm, düzeltme', () => {
  it('satış hayvanı pasifler, görevlerini kapatır; iptali geri getirir', () => {
    const before = record([bred]);
    const sale = event('s1', 'sale', T0);
    const sold = planRecord(context([before]), [sale]);
    expect(fieldsOf(opAt(sold.ops, animalPath)).active).toMatchObject({ value: false });
    expect(fieldsOf(opAt(sold.ops, 'summary/current'))[`animals.${id}`]).toMatchObject({
      remove: true,
    });
    const gone = record([bred], { active: false });
    const back = planRecord(context([gone]), [], [sale]);
    expect(fieldsOf(opAt(back.ops, animalPath)).active).toMatchObject({ value: true });
    expect(fieldsOf(opAt(back.ops, 'summary/current'))[`animals.${id}`]).toHaveProperty('value');
  });

  it('düzeltme: eski olay iptal, yenisi yazılır; sayaçlar netleşir', () => {
    const old = event('e1', 'insemination', addDays(T0, -2));
    const fix = { ...event('e2', 'insemination', addDays(T0, -1)), replacesEventId: 'e1' };
    const before = record([{ id: 'e1', type: 'insemination', date: old.date }]);
    const plan = planRecord(context([before]), [fix], [old]);
    const fields = fieldsOf(opAt(plan.ops, animalPath));
    expect(fields['recent.e1']).toMatchObject({ remove: true });
    expect(fields['recent.e2']).toMatchObject({ value: { date: fix.date } });
    expect(fields.lastInseminationDate).toMatchObject({ value: fix.date });
    expect(plan.ops.filter((o) => o.path === 'stats/2026-02')).toHaveLength(1);
    expect(fieldsOf(opAt(plan.ops, 'stats/2026-02')).inseminations).toMatchObject({ increment: 0 });
  });

  it('iptal edilmiş olay yeniden iptal edilemez', () => {
    const voided = { ...event('e1', 'note', T0, { text: 'x' }), voidedAt: NOW, voidedBy: 'u1' };
    expect(() => planRecord(context([]), [], [voided])).toThrow();
  });
});

describe('görev işlemleri', () => {
  const task: Task = {
    id: 't1',
    ruleId: 'R-REPRO-05',
    dedupeKey: `R-REPRO-05:${id}:i1`,
    kind: 'action',
    dueDate: T0,
    animalId: id,
    titleKey: 'task.repro05',
    params: {},
    status: 'open',
  };
  const by = { userId: 'u1', now: NOW };

  it('tamamlama özetten siler, anahtarı hayvanda saklar', () => {
    const ops = planTaskAction(task, { type: 'done' }, by);
    expect(fieldsOf(opAt(ops, animalPath))['tasks.t1']).toMatchObject({
      value: { status: 'done', closedReason: 'user' },
    });
    expect(fieldsOf(opAt(ops, 'summary/current'))['tasks.t1']).toMatchObject({ remove: true });
  });
  it('erteleme özette tarihle kalır; ekipman görevi hayvana dokunmaz', () => {
    const ops = planTaskAction(
      { ...task, animalId: undefined, equipmentId: 'q1' },
      { type: 'snooze', until: addDays(T0, 3) },
      by,
    );
    expect(ops.map((o) => o.path)).toEqual(['tasks/t1', 'equipment/q1', 'summary/current']);
    expect(fieldsOf(opAt(ops, 'summary/current'))['tasks.t1']).toMatchObject({
      value: { snoozedUntil: addDays(T0, 3) },
    });
  });
});
