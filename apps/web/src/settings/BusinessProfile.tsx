import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { can } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { t } from '../i18n/t';
import { tLine } from '../i18n/line';
import { prepareLogo } from '../logo/resize';
import { StepFields } from '../onboarding/fields';
import { profileEditStore, useProfileEdit } from './index';

/** İşletme profili: onboarding cevaplarının tek sayfalık, bölümlere ayrılmış düzenlemesi. */
export function BusinessProfile() {
  const navigate = useNavigate();
  const tenantId = useAuth((s) => s.activeTenantId);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const p = useProfileEdit((s) => s);
  const [logoError, setLogoError] = useState(false);
  const preview = useMemo(
    () => (p.logo.kind === 'replace' ? URL.createObjectURL(p.logo.blob) : null),
    [p.logo],
  );
  useEffect(() => (preview ? () => URL.revokeObjectURL(preview) : undefined), [preview]);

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
        <section className="mt-6 flex flex-col gap-3">
          <h2 className="t-title">{t('settings.logo.title')}</h2>
          <div className="flex items-center gap-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-row border border-line bg-surface">
              {(preview ?? p.logoUrl) && p.answers.logoAssetPath ? (
                <img
                  src={preview ?? p.logoUrl ?? ''}
                  alt={t('settings.logo.alt')}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="t-display text-steel-text" aria-hidden="true">
                  {(p.answers.farmName ?? '').trim().charAt(0).toLocaleUpperCase('tr-TR') || '·'}
                </span>
              )}
            </div>
            <div className="flex flex-col items-start gap-1">
              <label className="t-title inline-flex min-h-touch cursor-pointer items-center justify-center rounded-button border border-steel bg-surface px-6 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2">
                {p.answers.logoAssetPath ? t('settings.logo.change') : t('settings.logo.pick')}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = ''; // aynı dosya yeniden seçilebilsin
                    if (!file) return;
                    setLogoError(false);
                    prepareLogo(file).then(p.setLogo, () => setLogoError(true));
                  }}
                />
              </label>
              {p.answers.logoAssetPath && (
                <BigButton variant="text" onClick={p.removeLogo} className="-ml-6">
                  {t('settings.logo.remove')}
                </BigButton>
              )}
            </div>
          </div>
          <p className="t-meta text-steel-text">{t('settings.logo.hint')}</p>
          {logoError && (
            <p role="alert" className="t-body font-bold">
              {t('settings.logo.error')}
            </p>
          )}
        </section>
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
        {(p.answers.farmName ?? '').trim() === '' && (
          <p className="t-meta text-steel-text">{t('settings.profile.nameRequired')}</p>
        )}
        <BigButton fullWidth disabled={!p.canSave() || busy} onClick={() => void p.review()}>
          {t('settings.profile.save')}
        </BigButton>
      </footer>
    </>,
  );
}
