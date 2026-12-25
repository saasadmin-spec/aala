import type { ISODate } from '../date';
import type { AnimalIdentity, RecentEvent } from '../schemas/animal';
import type { Settings } from '../schemas/settings';
import type { TaskDraft } from '../schemas/task';
import { dryRules } from './dry';
import { reproRules } from './repro';
import { deriveState } from './state';
import type { DerivedState, RuleContext, TaskRule, Warning } from './types';
import { youngstockRules } from './youngstock';

const RULES: readonly TaskRule[] = [...reproRules, ...dryRules, ...youngstockRules];

export interface DeriveResult {
  state: DerivedState;
  tasks: TaskDraft[];
  warnings: Warning[];
}

/**
 * Hayvanın türetilmiş durumu ve görevleri (docs/05). Saf: aynı girdi → aynı çıktı.
 * `events` bu hayvanın kompakt zaman çizgisidir (`toRecentEvents` ya da hayvandaki `recent`; K007).
 */
export function deriveAnimal(
  animal: AnimalIdentity,
  events: readonly RecentEvent[],
  settings: Settings,
  today: ISODate,
): DeriveResult {
  const derived = deriveState(animal, events, settings, today);
  if (!animal.active) return { state: derived.state, tasks: [], warnings: derived.warnings };
  const ctx: RuleContext = {
    animal,
    cycle: derived.cycle,
    state: derived.state,
    events: derived.events,
    settings,
    today,
  };
  const tasks = RULES.flatMap((rule) => rule(ctx)).sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.dedupeKey.localeCompare(b.dedupeKey),
  );
  return { state: derived.state, tasks, warnings: derived.warnings };
}
