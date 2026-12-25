import { describe, expect, it } from 'vitest';
import { defaultSettings, deriveAnimal, toRecentEvents } from '@suru/domain';
import { herdPilot } from './herd-pilot';

const results = herdPilot.animals.map((a) => ({
  animal: a,
  ...deriveAnimal(a, toRecentEvents(a.id, herdPilot.events), defaultSettings, herdPilot.today),
}));

describe('herd-pilot kural motoru (bugün 2026-10-15)', () => {
  it.each(results)('$animal.name: beklenen aşama ve üreme durumu', ({ animal, state }) => {
    expect({ stage: state.stage, repro: state.repro, closeUp: state.closeUp }).toEqual({
      closeUp: undefined,
      ...herdPilot.expected[animal.id],
    });
  });

  it('görev listesi anlık görüntüsü (her değişiklikte fark incelenir)', () => {
    const lines = results
      .flatMap((r) => r.tasks.map((t) => ({ name: r.animal.name ?? r.animal.id, ...t })))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.dedupeKey.localeCompare(b.dedupeKey))
      .map(
        (t) =>
          `${t.dueDate}${t.windowEnd ? `..${t.windowEnd}` : ''} | ${t.name} | ${t.ruleId} | ${t.titleKey}`,
      );
    expect(lines).toMatchSnapshot();
  });
});
