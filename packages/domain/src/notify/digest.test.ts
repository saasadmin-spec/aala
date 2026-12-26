import { describe, expect, it } from 'vitest';
import type { Summary } from '../schemas/summary';
import { planDigest, PUSH_SLOTS, PushSchema, slotOf } from './digest';

const today = '2026-03-10';
const task = (titleKey: string, dueDate: string, extra: object = {}) => ({
  ruleId: 'R',
  kind: 'action' as const,
  dueDate,
  titleKey,
  params: {},
  animalId: 'a1',
  ...extra,
});
const summary = (tasks: Summary['tasks']): Summary => ({
  schema: 2,
  version: 1,
  updatedAt: '2026-03-10T06:00:00+03:00',
  animals: { a1: { name: 'Sarıkız', stage: 'dry_cow', repro: 'pregnant' } },
  tasks,
});

describe('planDigest', () => {
  const s = summary({
    old: task('task.dry02', '2026-01-01'),
    today: task('task.dry01', today),
    tomorrow: task('task.dry03', '2026-03-11'),
    snoozed: task('task.calf02', '2026-03-01', { snoozedUntil: '2026-03-12' }),
    setup: task('setup.team.title', '2026-03-01', { kind: 'info' }),
    late: task('task.dry04', '2026-03-02', { kind: 'warning' }),
  });

  it('bugünü ve gecikenleri alır; yarın, ertelenen ve kurulum kartı girmez', () => {
    const d = planDigest(s, today, 'owner')!;
    expect(d.items.map((i) => i.titleKey)).toEqual(['task.dry04', 'task.dry01', 'task.dry02']);
    expect(d.count).toBe(3);
    expect(d.items[0]!.animal).toBe('Sarıkız');
  });
  it('erteleme günü gelince görev geri gelir (sınır günü)', () => {
    const d = planDigest(s, '2026-03-12', 'owner')!;
    expect(d.items.map((i) => i.titleKey)).toContain('task.calf02');
  });
  it('veteriner yalnızca sağlık ve üreme işlerini alır; danışman almaz', () => {
    expect(planDigest(s, today, 'vet')!.items.map((i) => i.titleKey)).toEqual(['task.dry04']);
    expect(planDigest(s, today, 'advisor')).toBeUndefined();
  });
  it('iş yoksa ve hayvanı olmayan görevde', () => {
    expect(planDigest(summary({}), today, 'owner')).toBeUndefined();
    const d = planDigest(
      summary({ e: task('task.eq01', today, { animalId: undefined }) }),
      today,
      'worker',
    )!;
    expect(d.items[0]).not.toHaveProperty('animal');
  });
});

describe('dilimler', () => {
  it('yarım saate yuvarlar ve 48 dilim üretir', () => {
    expect([slotOf('07:29'), slotOf('07:30'), slotOf('7:05')]).toEqual(['07:00', '07:30', '07:00']);
    expect(PUSH_SLOTS).toHaveLength(48);
    expect(PushSchema.safeParse({ slot: '07:15' }).success).toBe(false);
    expect(PushSchema.safeParse({ slot: 'off' }).success).toBe(true);
  });
});
