import { describe, expect, it } from 'vitest';
import { DomainEventSchema, TASK_TITLE_KEYS, defaultSettings } from '@suru/domain';
import { completionCard } from './completionCard';

const task = (titleKey: string) => ({ titleKey, animalId: 'a1' });
const complete = (d: object) => ({
  ...d,
  id: 'e',
  createdBy: 'u',
  createdAt: '2026-10-15T08:00:00+03:00',
});

describe('completionCard', () => {
  it('her görev için önerilen (ve seçilen) kayıt olay şemasından geçer', () => {
    for (const key of TASK_TITLE_KEYS) {
      const card = completionCard(task(key), '2026-10-15', defaultSettings);
      if (!card) continue;
      const variants = card.choices
        ? card.choices.flatMap((c) => card.drafts.map(c.apply))
        : card.drafts;
      for (const d of variants)
        expect(DomainEventSchema.safeParse(complete(d)).success, `${key} ${d.type}`).toBe(true);
    }
  });
  it('kayıtsız görev ve hayvansız görev doğrudan kapanır', () => {
    expect(completionCard(task('task.repro09'), '2026-10-15', defaultSettings)).toBeUndefined();
    expect(
      completionCard({ titleKey: 'task.dry01' }, '2026-10-15', defaultSettings),
    ).toBeUndefined();
  });
});
