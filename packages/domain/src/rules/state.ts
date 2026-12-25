import { addDays, addMonths, diffDays, diffMonths, type ISODate } from '../date';
import { RECENT_EVENT_LIMIT, type AnimalIdentity, type RecentEvent } from '../schemas/animal';
import type { LifecycleStage, ReproStatus } from '../schemas/primitives';
import type { Settings } from '../schemas/settings';
import { sortTimeline } from './timeline';
import { RULES_VERSION, type Cycle, type DerivedState, type Warning } from './types';

/** Olayları durum makinesinden geçirir (R-REPRO durum geçişleri). */
function runCycle(
  animal: AnimalIdentity,
  events: readonly RecentEvent[],
  warnings: Warning[],
): Cycle {
  const c: Cycle = {
    lactations: animal.priorLactations ?? 0,
    services: 0,
    dry: animal.priorDry ?? false,
    weaned: false,
    colostrumGiven: false,
  };
  const newCycle = () => {
    c.services = 0;
    delete c.lastService;
    delete c.outcome;
    delete c.outcomeDate;
    delete c.lastHeat;
    delete c.abortion;
  };
  for (const e of events) {
    switch (e.type) {
      case 'calving':
        newCycle();
        c.lactations += 1;
        c.lastCalving = e.date;
        c.dry = false;
        break;
      case 'abortion':
        newCycle();
        c.abortion = e.date;
        break;
      case 'heat_observed':
        if (c.outcome === 'pregnant') {
          warnings.push({ code: 'heat_while_pregnant', animalId: animal.id, date: e.date });
        } else if (c.lastService !== undefined && e.date > c.lastService) {
          c.outcome = 'returned';
          c.outcomeDate = e.date;
        }
        c.lastHeat = e.date;
        delete c.abortion;
        break;
      case 'insemination':
      case 'natural_service':
        c.lastService = e.date;
        c.services += 1;
        c.outcome = 'pending';
        delete c.outcomeDate;
        delete c.abortion;
        break;
      case 'pregnancy_check':
        if (e.result === 'positive') {
          if (c.lastService === undefined)
            warnings.push({ code: 'pregnancy_without_service', animalId: animal.id, date: e.date });
          c.outcome = 'pregnant';
        } else if (e.result === 'negative') c.outcome = 'negative';
        else c.outcome = 'uncertain';
        c.outcomeDate = e.date;
        break;
      case 'dry_off':
        c.dry = true;
        break;
      case 'weaning':
        c.weaned = true;
        break;
      case 'colostrum_given':
        c.colostrumGiven = true;
        break;
      case 'weight':
        if (e.kg !== undefined) c.weightKg = e.kg;
        break;
      case 'treatment':
        break;
    }
  }
  return c;
}

/** Düvenin tohumlama değerlendirme yaşına geldiği gün; doğum tarihi yoksa undefined. */
export function heiferBreedingDate(animal: AnimalIdentity, s: Settings): ISODate | undefined {
  return animal.birthDate && addMonths(animal.birthDate, s.heiferBreedingAgeMonths);
}

function stageOf(a: AnimalIdentity, c: Cycle, s: Settings, today: ISODate): LifecycleStage {
  const months = a.birthDate ? diffMonths(today, a.birthDate) : undefined;
  const calf: LifecycleStage = c.weaned ? 'weaned_calf' : 'suckling_calf';
  if (a.sex === 'male')
    return months === undefined || months >= s.bullStageMonths ? 'young_bull' : calf;
  if (c.lactations > 0) return c.dry ? 'dry_cow' : 'lactating_cow';
  if (c.outcome === 'pregnant') return 'pregnant_heifer';
  if (months === undefined || months >= s.heiferStageMonths || c.lastService) return 'heifer';
  return calf;
}

function reproOf(a: AnimalIdentity, c: Cycle, s: Settings, today: ISODate): ReproStatus {
  if (a.sex === 'male') return 'not_applicable';
  if (c.outcome === 'pregnant') return 'pregnant';
  if (c.outcome === 'pending' || c.outcome === 'uncertain') return 'inseminated';
  // TODO(uzman): yavru atma sonrası üreme durumu.
  if (c.abortion || c.services >= s.repeatBreedingCount) return 'open_problem';
  if (c.lactations > 0) {
    return c.lastCalving && diffDays(today, c.lastCalving) < s.voluntaryWaitingDays
      ? 'voluntary_waiting'
      : 'eligible';
  }
  const from = heiferBreedingDate(a, s);
  const heavyEnough =
    c.weightKg === undefined || c.weightKg >= s.heiferBreedingWeightRatio * s.matureWeightKg;
  return from !== undefined && today >= from && heavyEnough ? 'eligible' : 'too_young';
}

export function deriveState(
  animal: AnimalIdentity,
  events: readonly RecentEvent[],
  settings: Settings,
  today: ISODate,
): { cycle: Cycle; state: DerivedState; events: RecentEvent[]; warnings: Warning[] } {
  const warnings: Warning[] = [];
  const all = sortTimeline(events);
  const past = all.filter((e) => e.date <= today);
  for (const e of all.filter((x) => x.date > today))
    warnings.push({ code: 'future_event', animalId: animal.id, date: e.date });
  if (!animal.birthDate) warnings.push({ code: 'missing_birth_date', animalId: animal.id });

  const cycle = runCycle(animal, past, warnings);
  const stage = stageOf(animal, cycle, settings, today);
  const repro = reproOf(animal, cycle, settings, today);
  const expected =
    cycle.outcome === 'pregnant' && cycle.lastService
      ? addDays(cycle.lastService, settings.gestationDays)
      : undefined;
  const closeUp =
    (stage === 'dry_cow' || stage === 'pregnant_heifer') && expected !== undefined
      ? diffDays(expected, today) <= settings.closeUpBeforeCalving
      : undefined;
  const latest = (key: 'milkWithdrawalUntil' | 'meatWithdrawalUntil') =>
    past
      .map((e) => e[key])
      .filter((d): d is string => d !== undefined)
      .sort()
      .at(-1);
  const milk = latest('milkWithdrawalUntil');
  const meat = latest('meatWithdrawalUntil');

  return {
    cycle,
    events: past,
    warnings,
    state: {
      stage,
      repro,
      ...(closeUp && { closeUp }),
      ...(cycle.lactations > 0 && { lactationNo: cycle.lactations }),
      ...(cycle.lastCalving && { lastCalvingDate: cycle.lastCalving }),
      ...(cycle.lastService && { lastInseminationDate: cycle.lastService }),
      ...(expected && { expectedCalvingDate: expected }),
      ...(milk && { milkWithdrawalUntil: milk }),
      ...(meat && { meatWithdrawalUntil: meat }),
      derivedAt: `rules-${RULES_VERSION}@${today}`,
      recent: past.slice(-RECENT_EVENT_LIMIT),
    },
  };
}
