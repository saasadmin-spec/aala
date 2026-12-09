import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import type { OnboardingStepId } from '@suru/domain';
import { authStore, useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { StepScreen } from '../components/StepScreen';
import { t } from '../i18n/t';
import { tLine } from '../i18n/line';
import { StepFields } from './fields';
import { needsIosInstallGuide } from './platform';
import { useOnboarding } from './index';

const HINTS: Partial<Record<OnboardingStepId, 'onb.welcome.hint' | 'onb.milking.hint'>> = {
  welcome: 'onb.welcome.hint',
  milking: 'onb.milking.hint',
};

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
    case 'activity':
    case 'production':
    case 'milking':
    case 'measurement':
    case 'herdSize':
    case 'parcels':
      return (
        <StepScreen
          {...common}
          title={t(`onb.${step}.title`)}
          {...(HINTS[step] && { hint: t(HINTS[step]) })}
        >
          <StepFields step={step} answers={a} ops={o} scrollToNew />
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
