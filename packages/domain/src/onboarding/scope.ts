import type { OnboardingAnswers } from '../schemas/onboarding';

export interface OnboardingScope {
  livestock: boolean;
  crop: boolean;
  production: 'dairy' | 'beef' | 'both' | undefined;
  dairy: boolean;
  beef: boolean;
}

/**
 * Cevaplardan hangi alanların geçerli olduğunu türetir. Cevap yoksa güvenli varsayılan:
 * hayvancılık açık, tarım kapalı, süt yönü. `applyOnboarding` ve akış adımları aynı kuralı kullanır.
 */
export function deriveScope(a: OnboardingAnswers): OnboardingScope {
  const activity = a.activity ?? 'livestock';
  const livestock = activity !== 'crop';
  const crop = activity !== 'livestock';
  const production = livestock ? (a.production ?? 'dairy') : undefined;
  return {
    livestock,
    crop,
    production,
    dairy: production === 'dairy' || production === 'both',
    beef: production === 'beef' || production === 'both',
  };
}
