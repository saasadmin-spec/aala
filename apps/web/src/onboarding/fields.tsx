import { useCallback, type ReactNode } from 'react';
import type { OnboardingAnswers, OnboardingStepId } from '@suru/domain';
import { TextField } from '../components/TextField';
import { TimeField } from '../components/TimeField';
import { t } from '../i18n/t';
import { ChoiceGroup, type ChoiceOption } from './ChoiceGroup';

const opts = <V extends string>(
  values: readonly V[],
  title: (v: V) => string,
  desc?: (v: V) => string | undefined,
): ChoiceOption<V>[] =>
  values.map((value) => ({
    value,
    title: title(value),
    ...(desc?.(value) !== undefined && { description: desc(value) as string }),
  }));

type Activity = NonNullable<OnboardingAnswers['activity']>;
type Production = NonNullable<OnboardingAnswers['production']>;
type Measurement = NonNullable<OnboardingAnswers['milkMeasurement']>;
type TestDay = NonNullable<OnboardingAnswers['testDayFrequency']>;
type Herd = NonNullable<OnboardingAnswers['herdSizeBand']>;
type ParcelCount = NonNullable<OnboardingAnswers['parcelCountBand']>;
type Tenure = NonNullable<OnboardingAnswers['landTenure']>;

const ACTIVITY = opts(
  ['livestock', 'crop', 'both'] as const satisfies readonly Activity[],
  (v) => t(`onb.activity.${v}`),
  (v) => t(`onb.activity.${v}.desc`),
);
const PRODUCTION = opts(
  ['dairy', 'beef', 'both'] as const satisfies readonly Production[],
  (v) => t(`onb.production.${v}`),
  (v) => t(`onb.production.${v}.desc`),
);
const MEASUREMENT = opts(
  [
    'none',
    'mechanical_meter',
    'electronic_meter',
    'tank_only',
  ] as const satisfies readonly Measurement[],
  (v) => t(`onb.measurement.${v}`),
  (v) => t(`onb.measurement.${v}.desc`),
);
const TEST_DAY = opts(
  ['every_milking', 'weekly', 'twice_monthly', 'monthly'] as const satisfies readonly TestDay[],
  (v) => t(`onb.testDay.${v}`),
  (v) => (v === 'every_milking' ? t('onb.testDay.every_milking.desc') : undefined),
);
const HERD = opts(['1-20', '21-50', '51-150', '150+'] as const satisfies readonly Herd[], (v) =>
  t(`onb.herdSize.${v}`),
);
const PARCEL_COUNT = opts(['1-5', '6-20', '20+'] as const satisfies readonly ParcelCount[], (v) =>
  t(`onb.parcels.count.${v}`),
);
const TENURE = opts(['owned', 'leased', 'both'] as const satisfies readonly Tenure[], (v) =>
  t(`onb.parcels.tenure.${v}`),
);

/** Altındaki içerik ilk göründüğünde ekrana kaydırır (alt soru fark edilsin). */
function ScrollIntoViewOnMount({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  // Sabit ref: yalnızca ilk görünüşte çalışır, sonraki yeniden çizimlerde kullanıcıyı kaydırmaz.
  const ref = useCallback((el: HTMLDivElement | null) => {
    if (enabled) el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  return (
    <div ref={ref} className="flex flex-col gap-3">
      {children}
    </div>
  );
}

/** Cevap değiştiren işlemler: onboarding store'u ve ayarlar store'u aynı arayüzü sağlar. */
export interface AnswerOps {
  setAnswers(patch: OnboardingAnswers): void;
  chooseMilkings(count: 2 | 3): void;
  chooseMeasurement(kind: NonNullable<OnboardingAnswers['milkMeasurement']>): void;
}

/** Cevap alanları içeren adımlar (yasal ve özet hariç) için ortak alan bileşeni. */
export function StepFields({
  step,
  answers: a,
  ops: o,
  scrollToNew = false,
}: {
  step: OnboardingStepId;
  answers: OnboardingAnswers;
  ops: AnswerOps;
  /** Sonradan açılan alt soruyu görünüme kaydırır (adım adım akışta; tek sayfalık ayarlarda kapalı). */
  scrollToNew?: boolean;
}) {
  switch (step) {
    case 'welcome':
      return (
        <>
          <TextField
            label={t('onb.welcome.farmName')}
            value={a.farmName ?? ''}
            autoComplete="organization"
            onChange={(v) => o.setAnswers({ farmName: v })}
          />
          <div className="flex gap-3">
            <TextField
              className="flex-1"
              label={t('onb.welcome.province')}
              value={a.province ?? ''}
              onChange={(v) => o.setAnswers({ province: v || undefined })}
            />
            <TextField
              className="flex-1"
              label={t('onb.welcome.district')}
              value={a.district ?? ''}
              onChange={(v) => o.setAnswers({ district: v || undefined })}
            />
          </div>
        </>
      );
    case 'activity':
      return (
        <ChoiceGroup
          label={t('onb.activity.title')}
          options={ACTIVITY}
          value={a.activity}
          onChange={(v) => o.setAnswers({ activity: v })}
        />
      );
    case 'production':
      return (
        <ChoiceGroup
          label={t('onb.production.title')}
          options={PRODUCTION}
          value={a.production}
          onChange={(v) => o.setAnswers({ production: v })}
        />
      );
    case 'milking':
      return (
        <>
          <ChoiceGroup
            label={t('onb.milking.title')}
            value={a.milkingsPerDay}
            options={[
              { value: 2, title: t('onb.milking.two') },
              { value: 3, title: t('onb.milking.three') },
            ]}
            onChange={(v) => o.chooseMilkings(v === 3 ? 3 : 2)}
          />
          {a.milkingTimes && (
            <div className="flex gap-3">
              {a.milkingTimes.map((time, i) => (
                <TimeField
                  key={i}
                  label={t('onb.milking.time', { n: i + 1 })}
                  value={time}
                  onChange={(v) =>
                    o.setAnswers({ milkingTimes: a.milkingTimes?.map((x, j) => (j === i ? v : x)) })
                  }
                />
              ))}
            </div>
          )}
        </>
      );
    case 'measurement':
      return (
        <>
          <ChoiceGroup
            label={t('onb.measurement.title')}
            options={MEASUREMENT}
            value={a.milkMeasurement}
            onChange={o.chooseMeasurement}
          />
          {a.testDayFrequency && (
            <ScrollIntoViewOnMount enabled={scrollToNew}>
              <h2 className="t-title mt-2">{t('onb.testDay.title')}</h2>
              <ChoiceGroup
                label={t('onb.testDay.title')}
                options={TEST_DAY}
                value={a.testDayFrequency}
                onChange={(v) => o.setAnswers({ testDayFrequency: v })}
              />
            </ScrollIntoViewOnMount>
          )}
        </>
      );
    case 'herdSize':
      return (
        <ChoiceGroup
          label={t('onb.herdSize.title')}
          options={HERD}
          value={a.herdSizeBand}
          onChange={(v) => o.setAnswers({ herdSizeBand: v })}
        />
      );
    case 'parcels':
      return (
        <>
          <ChoiceGroup
            label={t('onb.parcels.title')}
            options={PARCEL_COUNT}
            value={a.parcelCountBand}
            onChange={(v) => o.setAnswers({ parcelCountBand: v })}
          />
          <h2 className="t-title mt-2">{t('onb.parcels.tenure.title')}</h2>
          <ChoiceGroup
            label={t('onb.parcels.tenure.title')}
            options={TENURE}
            value={a.landTenure}
            onChange={(v) => o.setAnswers({ landTenure: v })}
          />
        </>
      );
    default:
      return null;
  }
}
