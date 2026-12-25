import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../schemas/settings';
import type { Task, TaskDraft } from '../schemas/task';
import { diffTasks } from './diffTasks';
import { ev, run } from './testkit';

const events = [
  ev('calving', 0),
  ev('insemination', 60),
  ev('pregnancy_check', 92, { result: 'positive' }),
];
const drafts = run(events, 93).tasks;
const persist = (list: TaskDraft[], extra: Partial<Task> = {}): Task[] =>
  list.map((d, i) => ({ ...d, id: `t${i}`, status: 'open', ...extra }));
const first = drafts[0] as TaskDraft;

describe('diffTasks', () => {
  it('ilk çalıştırmada hepsi oluşturulur; ikinci çalıştırmada hiçbir şey değişmez', () => {
    expect(diffTasks([], drafts).create).toEqual(drafts);
    const again = diffTasks(persist(drafts), drafts);
    expect(again).toMatchObject({ create: [], update: [], close: [] });
    expect(again.unchanged).toHaveLength(drafts.length);
  });
  it('koşulu ortadan kalkan görev kapanır (kuruya ayırma yapıldı)', () => {
    const after = run([...events, ev('dry_off', 280)], 281).tasks;
    const d = diffTasks(persist(drafts), after);
    expect(d.close.map((t) => t.ruleId)).toContain('R-DRY-01');
  });
  it('ayar değişince aynı görev güncellenir, yenisi oluşmaz', () => {
    const changed = run(events, 93, undefined, { ...defaultSettings, gestationDays: 285 }).tasks;
    const d = diffTasks(persist(drafts), changed);
    expect(d.create).toEqual([]);
    expect(d.close).toEqual([]);
    expect(d.update.length).toBeGreaterThan(0);
  });
  it('kullanıcının kapattığı görev geri gelmez; kuralın kapattığı geri gelir', () => {
    const done = persist([first], { status: 'done', closedReason: 'user' });
    expect(diffTasks(done, [first]).create).toEqual([]);
    const resolved = persist([first], { status: 'dismissed', closedReason: 'rule_resolved' });
    expect(diffTasks(resolved, [first]).create).toEqual([first]);
    expect(diffTasks([], [first], [first.dedupeKey]).create).toEqual([]);
  });
  it('ertelenen görev açık sayılır; yinelenen kayıt kapatılır', () => {
    const snoozed = persist([first], { status: 'snoozed', snoozedUntil: first.dueDate });
    expect(diffTasks(snoozed, [first]).unchanged).toHaveLength(1);
    const dup = [...persist([first]), ...persist([first], { id: 'x' })];
    expect(diffTasks(dup, [first, first]).close.map((t) => t.id)).toEqual(['x']);
  });
});
