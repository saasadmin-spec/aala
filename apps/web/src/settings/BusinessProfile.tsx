import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { can } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { t } from '../i18n/t';
import { tLine } from '../i18n/line';
import { StepFields } from '../onboarding/fields';
import { profileEditStore, useProfileEdit } from './index';

/** İşletme profili: onboarding cevaplarının tek sayfalık, bölümlere ayrılmış düzenlemesi. */
export function BusinessProfile() {
  const navigate = useNavigate();
  const tenantId = useAuth((s) => s.activeTenantId);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const p = useProfileEdit((s) => s);

  useEffect(() => {
    if (tenantId) void profileEditStore.getState().load(tenantId);
  }, [tenantId]);

  if (!role || !can(role, 'tenant.update')) return <Navigate to="/ayarlar" replace />;

  const back = () => navigate('/ayarlar');
  const frame = (children: React.ReactNode) => (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col px-gutter">
      <header className="pt-4">
        <BigButton variant="text" onClick={back} className="-ml-6">
          {t('settings.back')}
        </BigButton>
      </header>
      {children}
    </div>
  );

  if (p.phase === 'loading') {
    return frame(<p className="t-body mt-6 text-steel-text">{t('settings.profile.loading')}</p>);
  }
  if (p.phase === 'error' && !p.current) {
    return frame(
      <p role="alert" className="t-body mt-6 font-bold">
        {p.error ? t(p.error) : ''}
      </p>,
    );
  }
  if (p.phase === 'saved') {
    return frame(
      <>
        <main className="flex-1 pt-6">
          <h1 className="t-display">{t('settings.profile.saved')}</h1>
        </main>
        <footer className="pb-4 pt-2">
          <BigButton fullWidth onClick={back}>
            {t('settings.profile.done')}
          </BigButton>
        </footer>
      </>,
    );
  }
  if (p.phase === 'confirming') {
    return frame(
      <>
        <main className="flex-1 overflow-y-auto pt-6">
          <h1 className="t-display">{t('settings.profile.confirmTitle')}</h1>
          <ul className="mt-6 flex flex-col gap-3">
            {p.changes.map((line) => (
              <li key={line.key} className="t-body rounded-row bg-surface p-4">
                {tLine(line)}
              </li>
            ))}
          </ul>
        </main>
        <footer className="flex flex-col gap-1 pb-4 pt-2">
          <BigButton fullWidth onClick={() => void p.confirm()}>
            {t('settings.profile.confirm')}
          </BigButton>
          <BigButton variant="text" fullWidth onClick={p.cancelReview}>
            {t('settings.profile.cancel')}
          </BigButton>
        </footer>
      </>,
    );
  }

  const busy = p.phase === 'saving';
  return frame(
    <>
      <main className="-mx-2 flex-1 overflow-y-auto px-2 pb-4">
        <h1 className="t-display">{t('settings.profile')}</h1>
        {p.sections().map((step) => (
          <section key={step} className="mt-8 flex flex-col gap-3">
            <h2 className="t-title">{t(`onb.${step}.title`)}</h2>
            <StepFields step={step} answers={p.answers} ops={p} />
          </section>
        ))}
      </main>
      <footer className="flex flex-col gap-1 pb-4 pt-2">
        {p.error && (
          <p role="alert" className="t-body font-bold">
            {t(p.error)}
          </p>
        )}
        <BigButton fullWidth disabled={!p.canSave() || busy} onClick={() => void p.review()}>
          {t('settings.profile.save')}
        </BigButton>
      </footer>
    </>,
  );
}
