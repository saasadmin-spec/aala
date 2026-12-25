import { describe, expect, it } from 'vitest';
import { addDays } from '../date';
import { cow, T0 } from '../rules/testkit';
import type { TaskView } from '../summary';
import { TASK_TITLE_KEYS } from '../rules/titleKeys';
import { completionFor } from './completion';
import { planNewAnimal } from './newAnimal';
import { planRecord } from './planRecord';
import { context, event, fieldsOf, opAt, record } from './testkit';
import { todayList } from './todayList';
import { validateDraft } from './validate';
import type { Task } from '../schemas/task';

const view = (id: string, offset: number, kind: TaskView['kind'] = 'action'): TaskView => ({
  id,
  ruleId: 'R-REPRO-04',
  kind,
  dueDate: addDays(T0, offset),
  titleKey: 'task.repro04',
  params: {},
});

describe('todayList', () => {
  it('gecikmiş, bugün, 7 gün; en fazla iki kızıl, uyarı önce', () => {
    const list = todayList(
      [
        view('a', -9),
        view('b', -5),
        view('w', -1, 'warning'),
        view('t', 0),
        view('u', 7),
        view('x', 8),
      ],
      T0,
    );
    expect(list.overdue.map((t) => t.id)).toEqual(['a', 'b', 'w']);
    expect(list.today.map((t) => t.id)).toEqual(['t']);
    expect(list.upcoming.map((t) => t.id)).toEqual(['u']);
    expect(list.urgentIds).toEqual(['w', 'a']);
  });
});

describe('completionFor', () => {
  it('eşlemesi olmayan görev yalnızca kapanır; eşlemeler bilinen başlıklara', () => {
    expect(completionFor('task.repro09')).toEqual({ kind: 'close' });
    expect(completionFor('setup.feed.title')).toEqual({ kind: 'close' });
    expect(completionFor('task.dry01')).toEqual({ kind: 'record', type: 'dry_off' });
    const mapped = TASK_TITLE_KEYS.filter((k) => completionFor(k).kind !== 'close');
    expect(mapped).toHaveLength(12);
  });
});

describe('validateDraft', () => {
  const cowView = { repro: 'pregnant' as const, stage: 'dry_cow' as const };
  it('gelecek tarih ve erkeğe dişi kaydı engellenir', () => {
    expect(validateDraft({ type: 'note', date: addDays(T0, 1) }, undefined, T0).errors).toEqual([
      'future_date',
    ]);
    const bull = {
      male: true as const,
      repro: 'not_applicable' as const,
      stage: 'young_bull' as const,
    };
    expect(validateDraft({ type: 'insemination', date: T0 }, bull, T0).errors).toEqual([
      'male_female_only',
    ]);
    expect(validateDraft({ type: 'colostrum_given', date: T0 }, bull, T0).errors).toEqual([]);
  });
  it('gebeye tohumlama ve kızgınlık yalnızca uyarır', () => {
    expect(validateDraft({ type: 'insemination', date: T0 }, cowView, T0)).toEqual({
      errors: [],
      warnings: ['insemination_while_pregnant'],
    });
    expect(validateDraft({ type: 'heat_observed', date: T0 }, cowView, T0).warnings).toEqual([
      'heat_while_pregnant',
    ]);
  });
});

describe('görev tamamlama', () => {
  const id = cow().id;
  const open = (over: Partial<Task>): Task => ({
    id: 't1',
    ruleId: 'R-REPRO-04',
    dedupeKey: `R-REPRO-04:${id}:x`,
    kind: 'watch',
    dueDate: T0,
    animalId: id,
    titleKey: 'task.repro04',
    params: {},
    status: 'open',
    ...over,
  });
  it('kayıtla aynı planda done olur; koşul kalktıysa rule_resolved (iptalde geri gelir)', () => {
    const before = record([{ id: 'c1', type: 'calving', date: addDays(T0, -30) }]);
    before.tasks = [open({})];
    const plan = planRecord(context([before]), [event('h1', 'heat_observed', T0)], [], ['t1']);
    expect(opAt(plan.ops, 'tasks/t1')).toMatchObject({
      data: { status: 'done', closedReason: 'rule_resolved', closedBy: 'u1' },
    });
    expect(fieldsOf(opAt(plan.ops, `animals/${id}`))['tasks.t1']).toMatchObject({ remove: true });
    expect(fieldsOf(opAt(plan.ops, 'summary/current'))['tasks.t1']).toMatchObject({ remove: true });
  });
});

describe('planNewAnimal', () => {
  it('geçmiş kayıtlarla hayvan, görev, özet ve olaylar tek planda', () => {
    const identity = cow();
    const history = [
      event('h1', 'calving', addDays(T0, -200), { calves: [] }),
      event('h2', 'insemination', addDays(T0, -35)),
    ];
    const ops = planNewAnimal(identity, history, context([]));
    expect(ops.map((o) => o.path.split('/')[0])).toEqual(
      expect.arrayContaining(['events', 'animals', 'tasks', 'stats', 'summary']),
    );
    expect(opAt(ops, `animals/${identity.id}`)).toMatchObject({
      data: { stage: 'lactating_cow', repro: 'inseminated' },
    });
  });
});
