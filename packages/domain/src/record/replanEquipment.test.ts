import { describe, expect, it } from 'vitest';
import { EquipmentSchema } from '../schemas/business';
import { equipmentFromDoc, equipmentToDoc, type EquipmentRecord } from '../schemas/equipmentDoc';
import { DomainEventSchema, type DomainEvent } from '../schemas/events';
import { day } from '../rules/testkit';
import { planRecord } from './planRecord';
import { HOUR_READING_LIMIT, replanEquipment } from './replanEquipment';
import { context, event, fieldsOf, opAt } from './testkit';

const fresh = (): EquipmentRecord => ({
  equipment: EquipmentSchema.parse({
    id: 'e1',
    type: 'mixer_wagon',
    name: 'Karma makinesi',
    aliases: [],
    active: true,
    maintenancePlans: [{ id: 'oil', title: 'Yağlama', intervalDays: 30, lastDoneDate: day(0) }],
  }),
  recent: [],
  tasks: [],
});
const eqEvent = (
  id: string,
  type: DomainEvent['type'],
  n: number,
  payload: object,
): DomainEvent => {
  const e = event(id, type, day(n), payload as Record<string, unknown>);
  delete e.animalIds;
  return DomainEventSchema.parse({ ...e, equipmentId: 'e1' }) as DomainEvent;
};
const ctx = (r: EquipmentRecord, n: number) => ({
  ...context([], n),
  equipment: new Map([['e1', r]]),
});
const planned = () => replanEquipment(fresh(), {}, context([], 1)).next;

describe('ekipman kayıt planı', () => {
  it('plan eklenince ufka bakmadan görev yazılır; ek yazma yalnızca görev, ekipman, özet', () => {
    const plan = replanEquipment(fresh(), {}, context([], 1));
    expect(plan.next.tasks).toMatchObject([{ dueDate: day(30), status: 'open' }]);
    expect(plan.ops.map((o) => o.path.split('/')[0])).toEqual(['equipment', 'tasks']);
  });

  it('bakım kaydı görevi kapatır ve sonrakini açar; iptal geri getirir', () => {
    const before = planned();
    const old = before.tasks[0]!;
    const done = eqEvent('d1', 'maintenance_done', 20, { description: 'x', planId: 'oil' });
    const plan = planRecord(ctx(before, 20), [done], [], [old.id]);
    expect(opAt(plan.ops, `tasks/${old.id}`)).toMatchObject({ data: { status: 'done' } });
    const next = plan.ops.filter((o) => o.op === 'set' && o.path.startsWith('tasks/'));
    expect(next).toHaveLength(2);
    expect(fieldsOf(opAt(plan.ops, 'equipment/e1'))['recent.d1']).toBeDefined();

    const after = replanEquipment(
      before,
      { add: [{ id: 'd1', type: 'maintenance_done', date: day(20), planId: 'oil' }] },
      context([], 20),
    ).next;
    expect(after.tasks).toMatchObject([{ dueDate: day(50) }]);
    const undone = replanEquipment(after, { removeIds: ['d1'] }, context([], 21)).next;
    expect(undone.tasks).toMatchObject([{ dueDate: day(30), status: 'open' }]);
  });

  it('aynı gün iki kez "Yapıldı": her seferinde yeni görev açılır', () => {
    const done = (id: string) => ({
      id,
      type: 'maintenance_done' as const,
      date: day(20),
      planId: 'oil',
    });
    const first = replanEquipment(planned(), { add: [done('d1')] }, context([], 20)).next;
    const open = first.tasks[0]!;
    const second = replanEquipment(
      first,
      { add: [done('d2')], completeTaskIds: [open.id] },
      context([], 20),
    ).next;
    expect(second.tasks.filter((t) => t.status === 'open')).toMatchObject([{ dueDate: day(50) }]);
  });

  it('arıza görevi açılır, onarımla kapanır; doküman okunamazsa yalnızca kayıt yazılır', () => {
    const broken = eqEvent('b1', 'breakdown', 5, { description: 'kayış koptu' });
    const plan = planRecord(ctx(planned(), 5), [broken]);
    expect(plan.ops.some((o) => o.op === 'set' && o.data.ruleId === 'R-EQ-03')).toBe(true);
    const blind = planRecord(context([], 5), [broken]);
    expect(blind.ops.map((o) => o.path)).toEqual(['events/b1', 'equipment/e1']);
  });

  it('sayaç göstergesi en yeni okumadır; iptal edilirse öncekine döner', () => {
    const readings = [
      { id: 'h1', type: 'hour_meter' as const, date: day(1), hours: 100 },
      { id: 'h2', type: 'hour_meter' as const, date: day(2), hours: 900 },
    ];
    const both = replanEquipment(planned(), { add: readings }, context([], 2)).next;
    expect(both.equipment.hourMeter).toEqual({ hours: 900, asOf: day(2) });
    const one = replanEquipment(both, { removeIds: ['h2'] }, context([], 3)).next;
    expect(one.equipment.hourMeter).toEqual({ hours: 100, asOf: day(1) });
  });

  it('eski okumalar kırpılır; doküman biçimi gidip gelir', () => {
    const readings = Array.from({ length: HOUR_READING_LIMIT + 2 }, (_, i) => ({
      id: `h${i}`,
      type: 'hour_meter' as const,
      date: day(i),
      hours: i,
    }));
    const next = replanEquipment(planned(), { add: readings }, context([], 40)).next;
    expect(next.recent).toHaveLength(HOUR_READING_LIMIT);
    expect(equipmentFromDoc(equipmentToDoc(next)).recent).toHaveLength(HOUR_READING_LIMIT);
  });
});
