import { DEFAULT_MILKING_TIMES, type OnboardingAnswers } from '@suru/domain';

/** `undefined` değer alanı siler. Onboarding ve ayarlar ekranı aynı cevap kurallarını kullanır. */
export function patchAnswers(
  answers: OnboardingAnswers,
  patch: OnboardingAnswers,
): OnboardingAnswers {
  const out: OnboardingAnswers = { ...answers };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete out[k as keyof OnboardingAnswers];
    else (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/** Günlük sağım sayısı seçilince saatler varsayılanla doldurulur (kullanıcı değiştirir). */
export function withMilkings(answers: OnboardingAnswers, count: 2 | 3): OnboardingAnswers {
  const keep = answers.milkingTimes?.length === count ? answers.milkingTimes : undefined;
  return {
    ...answers,
    milkingsPerDay: count,
    milkingTimes: keep ?? [...DEFAULT_MILKING_TIMES[count]],
  };
}

/** Ölçer seçilince test günü sıklığı varsayılanla (ayda 2) doldurulur; ölçer yoksa silinir. */
export function withMeasurement(
  answers: OnboardingAnswers,
  kind: NonNullable<OnboardingAnswers['milkMeasurement']>,
): OnboardingAnswers {
  const meter = kind === 'mechanical_meter' || kind === 'electronic_meter';
  const next: OnboardingAnswers = { ...answers, milkMeasurement: kind };
  if (meter) next.testDayFrequency = answers.testDayFrequency ?? 'twice_monthly';
  else delete next.testDayFrequency;
  return next;
}
