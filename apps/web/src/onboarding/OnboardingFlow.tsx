import { useCallback, useEffect, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import type { OnboardingAnswers, OnboardingStepId } from '@suru/domain';
import { authStore, useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { StepScreen } from '../components/StepScreen';
import { TextField } from '../components/TextField';
import { TimeField } from '../components/TimeField';
import { t } from '../i18n/t';
import { tLine } from '../i18n/line';
import { ChoiceGroup, type ChoiceOption } from './ChoiceGroup';
import { needsIosInstallGuide } from './platform';
import { useOnboarding } from './index';

const opts = <V extends string>(
  values: readonly V[],
  title: (v: V) => string,
  desc?: (v: V) => string,
): ChoiceOption<V>[] =>
  values.map((value) => ({
    value,
    title: title(value),
    ...(desc && { description: desc(value) }),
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
  ['monthly', 'twice_monthly', 'weekly'] as const satisfies readonly TestDay[],
  (v) => t(`onb.testDay.${v}`),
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
function ScrollIntoViewOnMount({ children }: { children: ReactNode }) {
  // Sabit ref: yalnızca ilk görünüşte çalışır, sonraki yeniden çizimlerde kullanıcıyı kaydırmaz.
  const ref = useCallback((el: HTMLDivElement | null) => {
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);
  return (
    <div ref={ref} className="flex flex-col gap-3">
      {children}
    </div>
  );
}

/** Onboarding akışı: her adım tek ekran (docs/10). Mikrofon düğmesi Faz 06'ya kadar gizli. */
export function OnboardingFlow() {
  const navigate = useNavigate();
  const status = useAuth((s) => s.status);
  const hasTenant = useAuth((s) => s.memberships.length > 0);
  const authError = useAuth((s) => s.error);
  const o = useOnboarding((s) => s);

  // Giriş akışından kalan hata bu ekranlarda görünmesin.
  useEffect(() => authStore.getState().clearError(), []);

  if (status === 'signedOut') return <Navigate to="/giris" replace />;
  // İşletmesi olan kullanıcı bu akışa yalnızca yeni oluşturduğu işletmenin özetini görmek için girer.
  // Gönderim sürerken üyelik claim'i özetten önce gelebilir: o durumda yönlendirme yapılmaz.
  if (hasTenant && o.tenantId === null && !o.submitting) return <Navigate to="/" replace />;

  const step: OnboardingStepId = o.step;
  const progress = o.progress();
  const common = {
    progress,
    canContinue: o.canContinue(),
    onContinue: () => void o.next(),
    onBack: step === 'welcome' || step === 'summary' ? undefined : o.back,
    ...(o.canSkip() && { onSkip: o.skip }),
  };
  const a = o.answers;

  switch (step) {
    case 'welcome':
      return (
        <StepScreen {...common} title={t('onb.welcome.title')} hint={t('onb.welcome.hint')}>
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
        </StepScreen>
      );
    case 'activity':
      return (
        <StepScreen {...common} title={t('onb.activity.title')}>
          <ChoiceGroup
            label={t('onb.activity.title')}
            options={ACTIVITY}
            value={a.activity}
            onChange={(v) => o.setAnswers({ activity: v })}
          />
        </StepScreen>
      );
    case 'production':
      return (
        <StepScreen {...common} title={t('onb.production.title')}>
          <ChoiceGroup
            label={t('onb.production.title')}
            options={PRODUCTION}
            value={a.production}
            onChange={(v) => o.setAnswers({ production: v })}
          />
        </StepScreen>
      );
    case 'milking':
      return (
        <StepScreen {...common} title={t('onb.milking.title')} hint={t('onb.milking.hint')}>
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
        </StepScreen>
      );
    case 'measurement':
      return (
        <StepScreen {...common} title={t('onb.measurement.title')}>
          <ChoiceGroup
            label={t('onb.measurement.title')}
            options={MEASUREMENT}
            value={a.milkMeasurement}
            onChange={o.chooseMeasurement}
          />
          {a.testDayFrequency && (
            <ScrollIntoViewOnMount>
              <h2 className="t-title mt-2">{t('onb.testDay.title')}</h2>
              <ChoiceGroup
                label={t('onb.testDay.title')}
                options={TEST_DAY}
                value={a.testDayFrequency}
                onChange={(v) => o.setAnswers({ testDayFrequency: v })}
              />
            </ScrollIntoViewOnMount>
          )}
        </StepScreen>
      );
    case 'herdSize':
      return (
        <StepScreen {...common} title={t('onb.herdSize.title')}>
          <ChoiceGroup
            label={t('onb.herdSize.title')}
            options={HERD}
            value={a.herdSizeBand}
            onChange={(v) => o.setAnswers({ herdSizeBand: v })}
          />
        </StepScreen>
      );
    case 'parcels':
      return (
        <StepScreen {...common} title={t('onb.parcels.title')}>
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
        </StepScreen>
      );
    case 'legal':
      return (
        <StepScreen
          {...common}
          title={t('onb.legal.title')}
          hint={t('onb.legal.hint')}
          continueLabel={t('onb.legal.submit')}
          busy={o.submitting}
          error={authError ? t(authError) : null}
        >
          <p className="t-body rounded-row bg-surface p-4">{t('onb.legal.text')}</p>
          <label className="flex min-h-touch items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-6 w-6 shrink-0 accent-[var(--ink)]"
              checked={o.kvkkAccepted}
              onChange={(e) => o.setKvkkAccepted(e.target.checked)}
            />
            <span className="t-body">{t('onb.legal.kvkk')}</span>
          </label>
          <label className="flex min-h-touch items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-6 w-6 shrink-0 accent-[var(--ink)]"
              checked={o.audioStorage}
              onChange={(e) => o.setAudioStorage(e.target.checked)}
            />
            <span className="t-body">
              {t('onb.legal.audio')}
              <span className="t-meta block text-steel-text">{t('onb.legal.audio.desc')}</span>
            </span>
          </label>
          <p className="t-meta text-steel-text">{t('onb.legal.notify')}</p>
          {needsIosInstallGuide() && <p className="t-meta text-steel-text">{t('onb.legal.ios')}</p>}
        </StepScreen>
      );
    case 'summary':
      return (
        <div className="mx-auto flex h-full w-full max-w-xl flex-col px-gutter">
          <main className="flex-1 overflow-y-auto pt-12">
            <h1 className="t-display">{t('onb.summary.title')}</h1>
            <p className="t-body mt-2 text-steel-text">{t('onb.summary.hint')}</p>
            <ul className="mt-6 flex flex-col gap-3">
              {o.summaryLines.map((line) => (
                <li key={line.key} className="t-body rounded-row bg-surface p-4">
                  {tLine(line)}
                </li>
              ))}
            </ul>
          </main>
          <footer className="pb-4 pt-2">
            <BigButton fullWidth onClick={() => navigate('/', { replace: true })}>
              {t('onb.summary.cta')}
            </BigButton>
          </footer>
        </div>
      );
  }
}
