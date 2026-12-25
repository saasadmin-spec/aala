import { describe, expect, it } from 'vitest';
import {
  estimateDocSize,
  estimateValueSize,
  FIRESTORE_DOC_LIMIT_BYTES,
  SUMMARY_300_ANIMALS_LIMIT_BYTES,
  SUMMARY_BYTES_PER_ANIMAL_TARGET,
} from './size';
import { buildSummary, isDueWithin, isInWithdrawal, isOverdue, viewSummary } from './summary';
import { SummarySchema, SUMMARY_OPEN_TASK_LIMIT } from './schemas/summary';
import type { Animal } from './schemas/animal';
import type { Task } from './schemas/task';
import { LIFECYCLE_STAGES } from './schemas/primitives';

const TODAY = '2026-10-15';
const NOW = '2026-10-15T08:00:00+03:00';

function animal(n: number, over: Partial<Animal> = {}): Animal {
  const tag = String(n).padStart(4, '0');
  return {
    id: `a${n}`,
    earTag: `TR3401080${tag.padStart(5, '0')}`,
    shortTag: tag,
    name: `Hayvan${n}`,
    aliases: [`Takma${n}`],
    sex: 'female',
    active: true,
    stage: 'lactating_cow',
    repro: 'inseminated',
    derivedAt: 'rules-1@2026-10-15',
    recent: [],
    ...over,
  };
}
function task(n: number, over: Partial<Task> = {}): Task {
  return {
    id: `t${n}`,
    ruleId: 'R-REPRO-05',
    dedupeKey: `R-REPRO-05:a${n}:c`,
    kind: 'action',
    dueDate: '2026-10-20',
    animalId: `a${n}`,
    titleKey: 'task.pregnancyCheck',
    params: { name: `Hayvan${n}`, day: 32 },
    status: 'open',
    ...over,
  };
}
const stored = (animals: Animal[], tasks: Task[] = []) =>
  buildSummary({ animals, tasks, version: 3, updatedAt: NOW });
const build = (animals: Animal[], tasks: Task[] = []) => viewSummary(stored(animals, tasks), TODAY);

describe('buildSummary', () => {
  it('şemadan geçer, sayaçlar aşamalara göre', () => {
    const s = build([
      animal(1),
      animal(2, { stage: 'dry_cow', closeUp: true, repro: 'pregnant' }),
      animal(3, { sex: 'male', stage: 'young_bull', repro: 'not_applicable' }),
    ]);
    const doc = stored([animal(1)], [task(1)]);
    expect(SummarySchema.safeParse(doc).success).toBe(true);
    expect(Object.keys(doc.animals)).toEqual(['a1']);
    expect(Object.keys(doc.tasks)).toEqual(['t1']);
    expect(s.counts.lactating_cow).toBe(1);
    expect(s.counts.dry_cow).toBe(1);
    expect(s.counts.young_bull).toBe(1);
    expect(Object.keys(s.counts).sort()).toEqual([...LIFECYCLE_STAGES].sort());
  });
  it('pasif hayvan listede, sayaçta ve takma ad dizininde yok', () => {
    const s = build([animal(1), animal(2, { active: false })]);
    expect(s.animals.map((a) => a.id)).toEqual(['a1']);
    expect(s.counts.lactating_cow).toBe(1);
    expect(s.aliasIndex['takma2']).toBeUndefined();
    expect(s.aliasIndex['takma1']).toBe('a1');
  });
  it('closeUp ve arınma işaretleri; arınma bitiş günü dahil', () => {
    const s = build([
      animal(1, { stage: 'dry_cow', closeUp: true }),
      animal(2, { milkWithdrawalUntil: TODAY }),
      animal(3, { meatWithdrawalUntil: '2026-10-14' }),
    ]);
    expect(s.animals[0]?.flags).toEqual(['closeUp']);
    expect(s.animals[1]?.flags).toEqual(['withdrawal']);
    expect(s.animals[2]?.flags).toEqual([]);
  });
  it('isInWithdrawal sınır günü', () => {
    expect(isInWithdrawal({ milkWithdrawalUntil: TODAY }, TODAY)).toBe(true);
    expect(isInWithdrawal({ milkWithdrawalUntil: '2026-10-14' }, TODAY)).toBe(false);
    expect(isInWithdrawal({}, TODAY)).toBe(false);
  });
  it('hayvanın en yakın açık görev tarihi `next`', () => {
    const s = build(
      [animal(1)],
      [task(1, { id: 'tA', dueDate: '2026-11-01' }), task(1, { id: 'tB', dueDate: '2026-10-20' })],
    );
    expect(s.animals[0]?.next).toBe('2026-10-20');
  });
  it('kapalı ve henüz ertelenmiş görevler özette görünmez; ertelemesi geçen görünür', () => {
    const s = build(
      [animal(1)],
      [
        task(1, { id: 'done', status: 'done', closedAt: NOW }),
        task(1, { id: 'snz', status: 'snoozed', snoozedUntil: '2026-10-16' }),
        task(1, { id: 'back', status: 'snoozed', snoozedUntil: TODAY }),
      ],
    );
    expect(s.openTasks.map((t) => t.id)).toEqual(['back']);
  });
  it('ekipman görevleri ayrı listede', () => {
    const s = build(
      [animal(1)],
      [
        task(1, {
          id: 'eq',
          animalId: undefined,
          equipmentId: 'q1',
          ruleId: 'R-EQ-01',
          titleKey: 'task.maintenance',
        }),
      ],
    );
    expect(s.openTasks).toEqual([]);
    expect(s.equipmentDue.map((t) => t.id)).toEqual(['eq']);
  });
  it('en yakın 50 görev vade sırasıyla', () => {
    const tasks = Array.from({ length: 60 }, (_, i) =>
      task(i, {
        id: `t${String(i).padStart(2, '0')}`,
        dueDate: `2026-11-${String(1 + (i % 28)).padStart(2, '0')}`,
      }),
    );
    const s = build([animal(1)], tasks);
    expect(s.openTasks).toHaveLength(SUMMARY_OPEN_TASK_LIMIT);
    const dates = s.openTasks.map((t) => t.dueDate);
    expect(dates).toEqual([...dates].sort());
  });
  it('çakışan takma ad dizinde yok', () => {
    const s = build([animal(1, { aliases: ['Sarı'] }), animal(2, { aliases: ['Sarı'] })]);
    expect(s.aliasIndex['sari']).toBeUndefined();
  });
  it('boş sürü geçerli özet', () => expect(SummarySchema.safeParse(stored([])).success).toBe(true));
});

describe('görev pencereleri', () => {
  it('gecikmiş ve yaklaşan', () => {
    expect(isOverdue({ dueDate: '2026-10-14' }, TODAY)).toBe(true);
    expect(isOverdue({ dueDate: TODAY }, TODAY)).toBe(false);
    expect(isDueWithin({ dueDate: '2026-10-22' }, TODAY, 7)).toBe(true);
    expect(isDueWithin({ dueDate: '2026-10-23' }, TODAY, 7)).toBe(false);
    expect(isDueWithin({ dueDate: '2026-10-14' }, TODAY, 7)).toBe(false);
  });
});

describe('boyut bütçesi', () => {
  const NAMES = [
    'Sarıkız',
    'Benekli',
    'Pamuk',
    'Karagöz',
    'Fındık',
    'Boncuk',
    'Çiçek',
    'Yıldız',
    'Şeker',
    'Güneş',
  ];
  /** Firestore otomatik kimlikleri 20 karakterdir. */
  const realId = (n: number) => `a${n}`.padEnd(20, '0');
  const herd = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      animal(i + 1, {
        id: realId(i + 1),
        name: `${NAMES[i % NAMES.length]}${i > 9 ? ` ${Math.floor(i / 10)}` : ''}`,
        aliases: [`Takma ${i}`, `Lakap ${i}`],
        flags: undefined,
      } as Partial<Animal>),
    );

  it('estimateDocSize bilinen değerlerle', () => {
    expect(estimateValueSize('abc')).toBe(4);
    expect(estimateValueSize(5)).toBe(8);
    expect(estimateValueSize(true)).toBe(1);
    expect(estimateValueSize({ ab: 'c' })).toBe(2 + 1 + 2);
    expect(estimateValueSize(['a', 'bb'])).toBe(2 + 3);
    expect(estimateValueSize('ş')).toBe(3); // 2 bayt + 1
    expect(estimateDocSize({})).toBeGreaterThan(48);
  });

  it('300 hayvanlık özet < 150 KB ve hayvan başına ≤ 400 bayt', () => {
    const tasks = Array.from({ length: 200 }, (_, i) =>
      task(i + 1, { dueDate: `2026-11-${String(1 + (i % 28)).padStart(2, '0')}` }),
    );
    const s = stored(herd(300), tasks);
    const total = estimateDocSize(s as unknown as Record<string, unknown>);
    const perAnimal = estimateValueSize(s.animals) / 300;
    console.log(`özet: toplam ${total} bayt, hayvan başına ${perAnimal.toFixed(0)}`);
    expect(total).toBeLessThan(SUMMARY_300_ANIMALS_LIMIT_BYTES);
    expect(perAnimal).toBeLessThanOrEqual(SUMMARY_BYTES_PER_ANIMAL_TARGET);
    expect(total).toBeLessThan(FIRESTORE_DOC_LIMIT_BYTES);
  });

  it('boyut hayvan sayısıyla doğrusal artar (600 hayvan hâlâ 1 MiB altında)', () => {
    const a = estimateDocSize(stored(herd(300)) as unknown as Record<string, unknown>);
    const b = estimateDocSize(stored(herd(600)) as unknown as Record<string, unknown>);
    expect(b).toBeLessThan(a * 2.1);
    expect(b).toBeLessThan(FIRESTORE_DOC_LIMIT_BYTES);
  });
});
