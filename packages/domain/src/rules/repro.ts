import { addDays } from '../date';
import { draft } from './draft';
import type { TaskRule } from './types';

/** R-REPRO-01..03: doğum sonrası takip, kızgınlık beklentisi ve gecikme uyarısı. */
const afterCalving: TaskRule = (ctx) => {
  const { cycle: c, settings: s, today } = ctx;
  if (!c.lastCalving) return [];
  const calving = c.lastCalving;
  const out = [];
  const freshEnd = addDays(calving, s.freshCowCheckDays);
  if (today <= freshEnd)
    out.push(
      draft(ctx, 'R-REPRO-01', calving, {
        kind: 'watch',
        dueDate: calving,
        windowEnd: freshEnd,
        titleKey: 'task.repro01',
        protocolRef: 'fresh-cow',
      }),
    );
  if (c.lastHeat || c.lastService || c.abortion) return out;
  const alert = addDays(calving, s.noHeatAlertDays);
  if (today >= alert)
    out.push(
      draft(ctx, 'R-REPRO-03', calving, {
        kind: 'warning',
        dueDate: alert,
        titleKey: 'task.repro03',
        params: { days: s.noHeatAlertDays },
      }),
    );
  else {
    const due = addDays(calving, s.voluntaryWaitingDays);
    const end = addDays(alert, -1);
    out.push(
      draft(ctx, 'R-REPRO-02', calving, {
        kind: 'watch',
        dueDate: due,
        windowEnd: end > due ? end : due,
        titleKey: 'task.repro02',
      }),
    );
  }
  return out;
};

/** R-REPRO-04: tohumlanmayan kızgınlıktan sonra bir sonraki beklenen kızgınlık. */
const nextHeat: TaskRule = (ctx) => {
  const { cycle: c, settings: s, today } = ctx;
  if (!c.lastHeat || c.outcome === 'pregnant') return [];
  if (c.lastService && c.lastHeat <= c.lastService) return [];
  const expected = addDays(c.lastHeat, s.estrusCycleDays);
  const end = addDays(expected, s.heatWindowDays);
  if (today > end) return [];
  return [
    draft(ctx, 'R-REPRO-04', c.lastHeat, {
      kind: 'watch',
      dueDate: addDays(expected, -s.heatWindowDays),
      windowEnd: end,
      titleKey: 'task.repro04',
    }),
  ];
};

/** R-REPRO-05 (tohumlama sonrası) ve R-REPRO-07 (negatif muayene). */
const afterService: TaskRule = (ctx) => {
  const { cycle: c, settings: s, today } = ctx;
  const service = c.lastService;
  if (!service) return [];
  if (c.outcome === 'pending') {
    const [from, to] = s.returnHeatWindow;
    const out = [
      draft(ctx, 'R-REPRO-05', `${service}:check`, {
        kind: 'action',
        dueDate: addDays(service, s.pregnancyCheckDays),
        titleKey: 'task.repro05.check',
      }),
    ];
    if (today <= addDays(service, to))
      out.push(
        draft(ctx, 'R-REPRO-05', `${service}:heat`, {
          kind: 'watch',
          dueDate: addDays(service, from),
          windowEnd: addDays(service, to),
          titleKey: 'task.repro05.heat',
        }),
      );
    return out;
  }
  if (c.outcome === 'uncertain' && c.outcomeDate)
    return [
      draft(ctx, 'R-REPRO-05', `${service}:recheck:${c.outcomeDate}`, {
        kind: 'action',
        dueDate: addDays(c.outcomeDate, s.pregnancyRecheckDays),
        titleKey: 'task.repro05.recheck',
      }),
    ];
  if (c.outcome === 'negative' && c.outcomeDate) {
    if (c.lastHeat && c.lastHeat > c.outcomeDate) return [];
    const end = addDays(c.outcomeDate, s.estrusCycleDays + s.heatWindowDays);
    if (today > end) return [];
    return [
      draft(ctx, 'R-REPRO-07', c.outcomeDate, {
        kind: 'watch',
        dueDate: c.outcomeDate,
        windowEnd: end,
        titleKey: 'task.repro07',
      }),
    ];
  }
  return [];
};

/** R-REPRO-08 (yavru atma) ve R-REPRO-09 (tekrarlayan tohumlama). Yalnızca veterinere yönlendirir. */
const problems: TaskRule = (ctx) => {
  const { cycle: c, settings: s } = ctx;
  const out = [];
  if (c.abortion) {
    out.push(
      draft(ctx, 'R-REPRO-08', `${c.abortion}:vet`, {
        kind: 'warning',
        dueDate: c.abortion,
        titleKey: 'task.repro08.vet',
      }),
      draft(ctx, 'R-REPRO-08', `${c.abortion}:lactation`, {
        kind: 'action',
        dueDate: c.abortion,
        titleKey: 'task.repro08.lactation',
      }),
    );
  }
  if (c.lastService && c.services >= s.repeatBreedingCount && c.outcome !== 'pregnant')
    out.push(
      draft(ctx, 'R-REPRO-09', c.lastCalving ?? 'nulliparous', {
        kind: 'warning',
        dueDate: c.lastService,
        titleKey: 'task.repro09',
        params: { count: c.services },
      }),
    );
  return out;
};

export const reproRules: TaskRule[] = [afterCalving, nextHeat, afterService, problems];
