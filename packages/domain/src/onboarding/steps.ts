import type { OnboardingAnswers } from '../schemas/onboarding';
import { deriveScope } from './scope';

/** `docs/10` ilk açılış akışı. `summary` gönderimden sonra gösterilir, ilerleme sayacına girmez. */
export const ONBOARDING_STEPS = [
  'welcome',
  'activity',
  'production',
  'milking',
  'measurement',
  'herdSize',
  'parcels',
  'legal',
  'summary',
] as const;
export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

/** Cevaplara göre sorulacak adımlar (sıra sabit; koşullu adımlar yoksa atlanır). */
export function getOnboardingSteps(answers: OnboardingAnswers): OnboardingStepId[] {
  const { livestock, crop, dairy } = deriveScope(answers);
  return ONBOARDING_STEPS.filter((step) => {
    switch (step) {
      case 'production':
      case 'herdSize':
        return livestock;
      case 'milking':
      case 'measurement':
        return dairy;
      case 'parcels':
        return crop;
      default:
        return true;
    }
  });
}

/** Cevap gerektiren adımlar ("3/6" sayacı): özet hariç. */
export function countedSteps(answers: OnboardingAnswers): OnboardingStepId[] {
  return getOnboardingSteps(answers).filter((s) => s !== 'summary');
}

export interface StepProgress {
  /** 1 tabanlı sıra; özet ekranında `total`. */
  current: number;
  total: number;
}

export function stepProgress(answers: OnboardingAnswers, step: OnboardingStepId): StepProgress {
  const steps = countedSteps(answers);
  const i = steps.indexOf(step);
  return { current: i === -1 ? steps.length : i + 1, total: steps.length };
}

/** Bir sonraki/önceki adım; cevaplar değişince koşullu adımlar da değişeceği için her seferinde yeniden hesaplanır. */
export function nextStep(
  answers: OnboardingAnswers,
  from: OnboardingStepId,
): OnboardingStepId | undefined {
  const steps = getOnboardingSteps(answers);
  const i = steps.indexOf(from);
  if (i !== -1) return steps[i + 1];
  // `from` artık geçerli değilse (cevap değişti) sıradaki geçerli adım
  const order = ONBOARDING_STEPS.indexOf(from);
  return steps.find((s) => ONBOARDING_STEPS.indexOf(s) > order);
}

export function previousStep(
  answers: OnboardingAnswers,
  from: OnboardingStepId,
): OnboardingStepId | undefined {
  const steps = getOnboardingSteps(answers);
  const order = ONBOARDING_STEPS.indexOf(from);
  return [...steps].reverse().find((s) => ONBOARDING_STEPS.indexOf(s) < order);
}

/** Bir adımın sahibi olduğu cevap alanları. Atlanınca bu alanlar temizlenir (kurulum kartına dönüşür). */
export const STEP_ANSWER_KEYS: Record<OnboardingStepId, readonly (keyof OnboardingAnswers)[]> = {
  welcome: ['farmName', 'province', 'district'],
  activity: ['activity'],
  production: ['production'],
  milking: ['milkingsPerDay', 'milkingTimes'],
  measurement: ['milkMeasurement', 'testDayFrequency'],
  herdSize: ['herdSizeBand'],
  parcels: ['parcelCountBand', 'landTenure'],
  legal: [],
  summary: [],
};

/** "Devam" düğmesinin aktif olma koşulu (yasal adım rıza kutusuna bağlıdır, store'da denetlenir). */
export function isStepComplete(step: OnboardingStepId, a: OnboardingAnswers): boolean {
  switch (step) {
    case 'welcome':
      return (a.farmName ?? '').trim().length > 0;
    case 'activity':
      return a.activity !== undefined;
    case 'production':
      return a.production !== undefined;
    case 'milking':
      return a.milkingsPerDay !== undefined && a.milkingTimes?.length === a.milkingsPerDay;
    case 'measurement':
      return a.milkMeasurement !== undefined;
    case 'herdSize':
      return a.herdSizeBand !== undefined;
    case 'parcels':
      return a.parcelCountBand !== undefined && a.landTenure !== undefined;
    default:
      return true;
  }
}

export function clearStepAnswers(a: OnboardingAnswers, step: OnboardingStepId): OnboardingAnswers {
  const out: OnboardingAnswers = { ...a };
  for (const k of STEP_ANSWER_KEYS[step]) delete out[k];
  return out;
}

/** Atlanabilir adımlar: yasal onay ve özet atlanamaz. */
export function isSkippable(step: OnboardingStepId): boolean {
  return step !== 'legal' && step !== 'summary';
}
