import { describe, expect, it } from 'vitest';
import { TaskDraftSchema, TaskSchema } from './task';

const draft = {
  ruleId: 'R-REPRO-05',
  dedupeKey: 'R-REPRO-05:a1:2026-03-02',
  kind: 'action' as const,
  dueDate: '2026-04-03',
  animalId: 'a1',
  titleKey: 'task.pregnancyCheck',
  params: { name: 'Sarıkız', day: 32 },
};
const task = { ...draft, id: 't1', status: 'open' as const };

describe('TaskDraft', () => {
  it('geçerli taslak', () => expect(TaskDraftSchema.safeParse(draft).success).toBe(true));
  it('ruleId biçimi', () => {
    expect(TaskDraftSchema.safeParse({ ...draft, ruleId: 'REPRO-5' }).success).toBe(false);
    expect(TaskDraftSchema.safeParse({ ...draft, ruleId: 'R-HEALTH-01' }).success).toBe(true);
  });
  it('pencere sonu vadeden önce olamaz; eşitlik sınır günü kabul', () => {
    expect(TaskDraftSchema.safeParse({ ...draft, windowEnd: '2026-04-02' }).success).toBe(false);
    expect(TaskDraftSchema.safeParse({ ...draft, windowEnd: '2026-04-03' }).success).toBe(true);
  });
  it('bilinmeyen alan reddedilir', () =>
    expect(TaskDraftSchema.safeParse({ ...draft, x: 1 }).success).toBe(false));
});

describe('Task', () => {
  it('açık görev', () => expect(TaskSchema.safeParse(task).success).toBe(true));
  it('ertelenen görev tarih ister', () => {
    expect(TaskSchema.safeParse({ ...task, status: 'snoozed' }).success).toBe(false);
    expect(
      TaskSchema.safeParse({ ...task, status: 'snoozed', snoozedUntil: '2026-04-04' }).success,
    ).toBe(true);
  });
  it('kapanan görev kapanış zamanı ister', () => {
    expect(TaskSchema.safeParse({ ...task, status: 'done' }).success).toBe(false);
    expect(
      TaskSchema.safeParse({
        ...task,
        status: 'dismissed',
        closedAt: '2026-04-03T08:00:00+03:00',
        closedReason: 'rule_resolved',
      }).success,
    ).toBe(true);
  });
  it('param değerleri yalnızca metin veya sayı', () =>
    expect(TaskSchema.safeParse({ ...task, params: { a: { b: 1 } } }).success).toBe(false));
});
