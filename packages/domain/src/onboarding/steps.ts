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
