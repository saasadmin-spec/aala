import { describe, expect, it } from 'vitest';
import { EquipmentSchema } from '../schemas/business';
import type { EquipmentEvent } from '../schemas/equipmentDoc';
import { defaultSettings } from '../schemas/settings';
import { TaskDraftSchema } from '../schemas/task';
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
const ev = (
  type: EquipmentEvent['type'],
  n: number,
  extra: Partial<EquipmentEvent> = {},
): EquipmentEvent => ({ id: `${type}-${n}`, type, date: day(n), ...extra });
const run = (events: EquipmentEvent[], n: number, e = eq) =>
  deriveEquipment(e, events, defaultSettings, day(n)).tasks;
const done = (n: number, planId?: string, hours?: number) =>
  ev('maintenance_done', n, { ...(planId && { planId }), ...(hours !== undefined && { hours }) });

describe('R-EQ-01', () => {
  it('başlangıçtan 30 gün sonrasına planlar; bakım yapılınca yeni döngü', () => {
    expect(run([], 1)).toMatchObject([{ dueDate: day(30), equipmentId: 'e1' }]);
    const after = run([done(28, 'oil')], 29);
    expect(after).toMatchObject([
      { dueDate: day(58), dedupeKey: `R-EQ-01:e1:oil:${day(28)}:maintenance_done-28` },
    ]);
    for (const t of after) TaskDraftSchema.parse(t);
  });
  it('başlangıç tarihi ve kayıt yoksa görev yok; ileri tarihli kayıt sayılmaz', () => {
    expect(run([], 29, { ...eq, installDate: undefined })).toEqual([]);
    expect(run([done(28, 'oil')], 27)).toMatchObject([{ dueDate: day(30) }]);
  });
  it('plandaki son bakım tarihi sayılır; pasif ekipman atlanır', () => {
    const plan = { id: 'oil', title: 'x', intervalDays: 30, lastDoneDate: day(10) };
    expect(run([], 11, { ...eq, maintenancePlans: [plan] })).toMatchObject([{ dueDate: day(40) }]);
    expect(run([], 11, { ...eq, active: false })).toEqual([]);
  });
});

describe('R-EQ-02', () => {
  const mixer = {
    ...eq,
    maintenancePlans: [{ id: 'h', title: 'Yağlama', intervalHours: 100, lastDoneHours: 1000 }],
  };
  const reading = (n: number, hours: number) => ev('hour_meter', n, { hours });

  it('iki okumadan günlük kullanımı çıkarır: 10 günde 20 saat → kalan 60 saat 30 gün', () => {
    const [task] = run([reading(0, 1020), reading(10, 1040)], 10, mixer);
    expect(task).toMatchObject({ ruleId: 'R-EQ-02', dueDate: day(40), titleKey: 'task.eq02' });
    expect(task?.params.dueHours).toBe(1100);
    TaskDraftSchema.parse(task);
  });
  it('eşik aşıldıysa okuma günü; tek okuma yeter', () => {
    expect(run([reading(5, 1100)], 6, mixer)).toMatchObject([{ dueDate: day(5) }]);
    expect(run([reading(5, 1099)], 6, mixer)).toEqual([]);
  });
  it('veri eksikse tahmin yok: okuma yok, taban yok, sayaç ilerlemiyor, eski okuma', () => {
    expect(run([], 10, mixer)).toEqual([]);
    const noBase = { ...mixer, maintenancePlans: [{ id: 'h', title: 'x', intervalHours: 100 }] };
    expect(run([reading(0, 1020), reading(10, 1040)], 10, noBase)).toEqual([]);
    expect(run([reading(0, 1040), reading(10, 1040)], 10, mixer)).toEqual([]);
    expect(run([reading(0, 1020), reading(100, 1040)], 100, mixer)).toEqual([]);
  });
  it('bakım yapılınca taban değişir: saat yazılmadıysa o güne kadarki son okuma', () => {
    const events = [reading(0, 1080), reading(10, 1100), done(10, 'h'), reading(20, 1120)];
    expect(run(events, 20, mixer)).toMatchObject([
      { dedupeKey: 'R-EQ-02:e1:h:1100:maintenance_done-10', dueDate: day(60) },
    ]);
    expect(
      run([...events.slice(0, 2), done(10, 'h', 1105), reading(20, 1125)], 20, mixer),
    ).toMatchObject([{ dedupeKey: 'R-EQ-02:e1:h:1105:maintenance_done-10' }]);
  });
});

describe('R-EQ-03', () => {
  const broken = [ev('breakdown', 5)];
  const open = (events: EquipmentEvent[], n: number) =>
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
