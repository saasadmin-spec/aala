import { describe, expect, it } from 'vitest';
import { cow } from '../rules/testkit';
import { animalFromDoc, animalToDoc } from './animalDoc';
import type { Animal } from './animal';
import type { Task } from './task';

const animal: Animal = {
  ...cow(),
  stage: 'lactating_cow',
  repro: 'eligible',
  derivedAt: 'rules-1@2026-03-01',
  recent: [
    { id: 'e2', type: 'insemination', date: '2026-02-01' },
    { id: 'e1', type: 'calving', date: '2025-11-01' },
  ],
};
const task: Task = {
  id: 't1',
  ruleId: 'R-REPRO-05',
  dedupeKey: 'R-REPRO-05:a1:e2',
  kind: 'action',
  dueDate: '2026-03-05',
  animalId: animal.id,
  titleKey: 'task.repro05',
  params: {},
  status: 'open',
};

describe('animalDoc', () => {
  it('haritaya çevirip geri okur; zaman çizgisi tarih sırasında', () => {
    const doc = animalToDoc({ animal, tasks: [task], createdByEventId: 'e0' });
    expect(Object.keys(doc.recent).sort()).toEqual(['e1', 'e2']);
    const back = animalFromDoc(doc);
    expect(back.animal.recent.map((e) => e.id)).toEqual(['e1', 'e2']);
    expect(back.tasks).toEqual([task]);
    expect(back.createdByEventId).toBe('e0');
  });
  it('recent ve tasks alanı olmayan doküman boş kabul edilir', () => {
    const bare: Record<string, unknown> = animalToDoc({ animal, tasks: [] });
    delete bare.recent;
    delete bare.tasks;
    const back = animalFromDoc(bare);
    expect(back.animal.recent).toEqual([]);
    expect(back.tasks).toEqual([]);
  });
});
