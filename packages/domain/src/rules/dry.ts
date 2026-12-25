import { addDays } from '../date';
import { normalizeAlias } from '../identity';
import { draft } from './draft';
import type { TaskRule } from './types';

/** R-DRY-01..04: beklenen doğuma göre kuru dönem ve doğum hazırlığı. Gebelik yoksa görev yok. */
const dryPeriod: TaskRule = (ctx) => {
  const { animal, cycle: c, settings: s, state, today } = ctx;
  const group = animal.group && normalizeAlias(animal.group);
  const alreadyMoved = !!group && s.closeUpGroups.some((g) => normalizeAlias(g) === group);
  const expected = state.expectedCalvingDate;
  const service = c.lastService;
  if (!expected || !service) return [];
  const out = [];
  const params = { expectedCalvingDate: expected };

  // Düvelerde kuruya ayırma yoktur (R-HEIFER-03).
  if (c.lactations > 0 && !c.dry && today < expected) {
    const target = addDays(expected, -s.dryOffBeforeCalving);
    out.push(
      draft(ctx, 'R-DRY-01', service, {
        kind: 'action',
        dueDate: addDays(target, -s.dryOffWindowDays),
        windowEnd: addDays(target, s.dryOffWindowDays),
        titleKey: 'task.dry01',
        params,
      }),
    );
  }
  if (today < expected && !alreadyMoved)
    out.push(
      draft(ctx, 'R-DRY-02', service, {
        kind: 'action',
        dueDate: addDays(expected, -s.closeUpBeforeCalving),
        titleKey: 'task.dry02',
        params,
        protocolRef: 'transition',
      }),
    );
  if (today <= expected)
    for (const days of s.calvingPrepDays)
      out.push(
        draft(ctx, 'R-DRY-03', `${service}:${days}`, {
          kind: 'info',
          dueDate: addDays(expected, -days),
          windowEnd: expected,
          titleKey: 'task.dry03',
          params: { ...params, days },
        }),
      );
  const late = addDays(expected, s.calvingOverdueDays);
  if (today >= late)
    out.push(
      draft(ctx, 'R-DRY-04', service, {
        kind: 'warning',
        dueDate: late,
        titleKey: 'task.dry04',
        params,
      }),
    );
  return out;
};

export const dryRules: TaskRule[] = [dryPeriod];
