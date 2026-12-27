import { describe, expect, it } from 'vitest';
import { day } from '../rules/testkit';
import type { Equipment } from '../schemas/business';
import { planEquipmentSave } from './saveEquipment';
import { context, fieldsOf, opAt } from './testkit';

const tank: Equipment = {
  id: 'e2',
  type: 'milk_tank',
  name: 'Süt tankı',
  aliases: [],
  brand: 'Deneme',
  active: true,
  maintenancePlans: [{ id: 'p', title: 'Temizlik', intervalDays: 7, lastDoneDate: day(0) }],
};

describe('ekipman kaydetme', () => {
  it('yeni ekipman: doküman görevleriyle birlikte yazılır', () => {
    const { ops, next } = planEquipmentSave(undefined, tank, context([], 1));
    expect(ops.map((o) => o.path.split('/')[0])).toEqual(['equipment', 'tasks', 'summary']);
    expect(ops[0]).toMatchObject({ op: 'set', data: { name: 'Süt tankı' } });
    expect(next.tasks).toMatchObject([{ dueDate: day(7) }]);
  });
  it('düzenleme: aralık değişince görev güncellenir, boşalan alan silinir', () => {
    const { next } = planEquipmentSave(undefined, tank, context([], 1));
    const edited = {
      ...tank,
      brand: undefined,
      maintenancePlans: [{ id: 'p', title: 'Temizlik', intervalDays: 10, lastDoneDate: day(0) }],
    };
    const { ops, next: after } = planEquipmentSave(next, edited, context([], 2));
    expect(fieldsOf(opAt(ops, 'equipment/e2')).brand).toMatchObject({ remove: true });
    expect(after.tasks).toMatchObject([{ dueDate: day(10) }]);
  });
  it('pasife alınınca açık görev kapanır', () => {
    const { next } = planEquipmentSave(undefined, tank, context([], 1));
    const { ops, next: after } = planEquipmentSave(
      next,
      { ...tank, active: false },
      context([], 2),
    );
    expect(after.tasks).toEqual([]);
    expect(ops.find((o) => o.op === 'set' && o.path.startsWith('tasks/'))).toMatchObject({
      data: { status: 'dismissed' },
    });
  });
});
