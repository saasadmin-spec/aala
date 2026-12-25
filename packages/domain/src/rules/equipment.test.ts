import { describe, expect, it } from 'vitest';
import type { DomainEvent } from '../schemas/events';
import { defaultSettings } from '../schemas/settings';
import { TaskDraftSchema } from '../schemas/task';
import { EquipmentSchema } from '../schemas/business';
import { deriveEquipment } from './equipment';
import { day } from './testkit';

const eq = EquipmentSchema.parse({
  id: 'e1',
  type: 'other',
  name: 'Vakum pompası',
  aliases: [],
  installDate: day(0),
  active: true,
  maintenancePlans: [{ id: 'oil', title: 'Yağ kontrolü', intervalDays: 30 }],
});
const ev = (type: string, n: number, extra: object = {}): DomainEvent =>
  ({
    id: `${type}-${n}`,
    type,
    date: day(n),
    equipmentId: 'e1',
    source: 'manual',
    createdBy: 'u',
    createdAt: '2026-01-01T08:00:00+03:00',
    payload: { description: 'x' },
    ...extra,
  }) as DomainEvent;
const run = (events: DomainEvent[], n: number, e = eq) =>
  deriveEquipment(e, events, defaultSettings, day(n)).tasks;
const done = (n: number, planId?: string) =>
  ev('maintenance_done', n, { payload: { description: 'x', ...(planId && { planId }) } });

describe('R-EQ-01', () => {
  it('başlangıçtan 30 gün sonrasına planlar; bakım yapılınca yeni döngü', () => {
    expect(run([], 1)).toMatchObject([{ dueDate: day(30), equipmentId: 'e1' }]);
    const after = run([done(28, 'oil')], 29);
    expect(after).toMatchObject([{ dueDate: day(58), dedupeKey: `R-EQ-01:e1:oil:${day(28)}` }]);
    for (const t of after) TaskDraftSchema.parse(t);
  });
  it('iptal edilen bakım sayılmaz; başlangıç ve kayıt yoksa görev yok', () => {
    const voided = { ...done(28, 'oil'), voidedAt: '2026-01-01T08:00:00+03:00', voidedBy: 'u' };
    expect(run([voided], 29)).toMatchObject([{ dueDate: day(30) }]);
    expect(run([], 29, { ...eq, installDate: undefined })).toEqual([]);
  });
});

describe('R-EQ-01 ek durumlar', () => {
  it('plandaki son bakım tarihi sayılır; yalnızca saat aralıklı ve pasif ekipman atlanır', () => {
    const plan = { id: 'oil', title: 'x', intervalDays: 30, lastDoneDate: day(10) };
    expect(run([], 11, { ...eq, maintenancePlans: [plan] })).toMatchObject([{ dueDate: day(40) }]);
    const hours = { ...eq, maintenancePlans: [{ id: 'h', title: 'x', intervalHours: 100 }] };
    expect(run([], 11, hours)).toEqual([]);
    expect(run([], 11, { ...eq, active: false })).toEqual([]);
  });
});

describe('R-EQ-03', () => {
  const broken = [ev('breakdown', 5)];
  const open = (events: DomainEvent[], n: number) =>
    run(events, n).filter((t) => t.ruleId === 'R-EQ-03');
  it('arıza günü açılır (bir gün önce yok), onarımla kapanır', () => {
    expect(open(broken, 4)).toEqual([]);
    expect(open(broken, 5)).toMatchObject([{ kind: 'warning', dueDate: day(5) }]);
    expect(open([...broken, done(7)], 8)).toEqual([]);
  });
  it('periyodik bakım arızayı kapatmaz', () => {
    expect(open([...broken, done(7, 'oil')], 8)).toHaveLength(1);
  });
});
