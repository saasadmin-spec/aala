import type { ISODate } from '../date';
import type { EventType } from '../schemas/events';
import type { CompactAnimal } from '../schemas/summary';

export type DraftIssue =
  'future_date' | 'male_female_only' | 'insemination_while_pregnant' | 'heat_while_pregnant';

export interface DraftCheck {
  /** Kayıt engellenir. */
  errors: DraftIssue[];
  /** Kullanıcıya sorulur, engellemez (docs/04). */
  warnings: DraftIssue[];
}

export const FEMALE_ONLY_EVENTS: ReadonlySet<EventType> = new Set([
  'calving',
  'heat_observed',
  'insemination',
  'natural_service',
  'pregnancy_check',
  'abortion',
  'dry_off',
  'colostrum_given',
]);

export function validateDraft(
  draft: { type: EventType; date: ISODate },
  animal: Pick<CompactAnimal, 'male' | 'repro' | 'stage'> | undefined,
  today: ISODate,
): DraftCheck {
  const errors: DraftIssue[] = [];
  const warnings: DraftIssue[] = [];
  if (draft.date > today) errors.push('future_date');
  if (!animal) return { errors, warnings };
  // Ağız sütü buzağıya verilir; erkek buzağıda da geçerlidir.
  if (animal.male && FEMALE_ONLY_EVENTS.has(draft.type) && draft.type !== 'colostrum_given')
    errors.push('male_female_only');
  if (animal.repro === 'pregnant') {
    if (draft.type === 'insemination' || draft.type === 'natural_service')
      warnings.push('insemination_while_pregnant');
    if (draft.type === 'heat_observed') warnings.push('heat_while_pregnant');
  }
  return { errors, warnings };
}
