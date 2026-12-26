import { describe, expect, it } from 'vitest';
import {
  defaultSettings,
  deriveAnimal,
  milkingCowIds,
  planMilkSession,
  toRecentEvents,
} from '@suru/domain';
import { herdPilot } from './herd-pilot';

const cows = herdPilot.animals.map((a) => {
  const { state } = deriveAnimal(
    a,
    toRecentEvents(a.id, herdPilot.events),
    defaultSettings,
    herdPilot.today,
  );
  return { id: a.id, stage: state.stage, male: a.sex === 'male' };
});

describe('herd-pilot sağım oturumu', () => {
  it('8 sağmal inek; ölçülmeyen eksik listesinde kalır', () => {
    const milking = milkingCowIds(cows);
    expect(milking).toHaveLength(8);
    const plan = planMilkSession({
      date: herdPilot.today,
      milking: 'morning',
      measurements: milking.slice(0, 7).map((animalId) => ({ animalId, liters: 12 })),
      cows,
    });
    expect(plan.missing).toEqual(milking.slice(7));
    expect(plan.totalLiters).toBe(84);
  });
});
