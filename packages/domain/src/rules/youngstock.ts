import { addDays, addMonths, diffDays } from '../date';
import { draft } from './draft';
import { heiferBreedingDate } from './state';
import type { TaskRule } from './types';

const isCalf = (stage: string) => stage === 'suckling_calf' || stage === 'weaned_calf';

/** R-CALF-01/02: yenidoğan bakımı, yasal bildirim ve sütten kesme değerlendirmesi. */
const calf: TaskRule = (ctx) => {
  const { animal, cycle: c, settings: s, state, today } = ctx;
  const birth = animal.birthDate;
  if (!birth || !isCalf(state.stage)) return [];
  const out = [];
  if (diffDays(today, birth) <= s.newbornCareDays) {
    if (!c.colostrumGiven)
      out.push(
        draft(ctx, 'R-CALF-01', `${birth}:colostrum`, {
          kind: 'action',
          dueDate: birth,
          titleKey: 'task.calf01.colostrum',
          params: { hours: s.colostrumHours },
        }),
      );
    out.push(
      draft(ctx, 'R-CALF-01', `${birth}:navel`, {
        kind: 'action',
        dueDate: birth,
        titleKey: 'task.calf01.navel',
      }),
    );
  }
  // TODO(uzman): yasal küpe/bildirim süresi; ayar girilmeden görev üretilmez.
  if (s.calfRegistrationDays !== undefined)
    out.push(
      draft(ctx, 'R-CALF-01', `${birth}:register`, {
        kind: 'action',
        dueDate: birth,
        windowEnd: addDays(birth, s.calfRegistrationDays),
        titleKey: 'task.calf01.register',
      }),
    );
  if (state.stage === 'suckling_calf')
    out.push(
      draft(ctx, 'R-CALF-02', birth, {
        kind: 'action',
        dueDate: addDays(birth, s.weaningAgeDays),
        titleKey: 'task.calf02',
      }),
    );
  return out;
};

/** R-HEIFER-02: tohumlama çağındaki boş düve için kızgınlık takibi. */
const heifer: TaskRule = (ctx) => {
  const { animal, cycle: c, settings: s, state } = ctx;
  if (state.stage !== 'heifer' || c.lastService || c.lastHeat || c.abortion) return [];
  const from = heiferBreedingDate(animal, s);
  const light =
    c.weightKg !== undefined && c.weightKg < s.heiferBreedingWeightRatio * s.matureWeightKg;
  if (!from || light) return [];
  return [
    draft(ctx, 'R-HEIFER-02', 'once', { kind: 'watch', dueDate: from, titleKey: 'task.heifer02' }),
  ];
};

/** R-BULL-01: erkek hayvan için besi/satış kararı. */
const bull: TaskRule = (ctx) => {
  const { animal, settings: s, state } = ctx;
  if (state.stage !== 'young_bull' || !animal.birthDate) return [];
  return [
    draft(ctx, 'R-BULL-01', 'once', {
      kind: 'info',
      dueDate: addMonths(animal.birthDate, s.bullStageMonths),
      titleKey: 'task.bull01',
    }),
  ];
};

export const youngstockRules: TaskRule[] = [calf, heifer, bull];
