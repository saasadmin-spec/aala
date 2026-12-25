import { addDays } from '../date';
import type { AnimalIdentity, RecentEvent } from '../schemas/animal';
import { defaultSettings, type Settings } from '../schemas/settings';
import { deriveAnimal } from './deriveAnimal';

/** Yalnızca testler için. Gün sayıları `T0`'a göredir. */
export const T0 = '2026-03-01';
export const day = (n: number): string => addDays(T0, n);

export const cow = (extra: Partial<AnimalIdentity> = {}): AnimalIdentity => ({
  id: 'a',
  earTag: 'TR340108000101',
  shortTag: '0101',
  aliases: [],
  sex: 'female',
  birthDate: '2020-01-01',
  active: true,
  ...extra,
});

export function ev(
  type: RecentEvent['type'],
  n: number,
  extra: Partial<RecentEvent> = {},
): RecentEvent {
  return { id: `${type}-${n}`, type, date: day(n), ...extra };
}

export function run(
  events: RecentEvent[],
  todayN: number,
  animal: AnimalIdentity = cow(),
  settings: Settings = defaultSettings,
) {
  const r = deriveAnimal(animal, events, settings, day(todayN));
  const find = (ruleId: string, suffix = '') =>
    r.tasks.find((t) => t.ruleId === ruleId && t.dedupeKey.endsWith(suffix));
  return { ...r, find, rules: r.tasks.map((t) => t.ruleId) };
}
