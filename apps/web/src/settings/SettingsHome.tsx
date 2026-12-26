import { Link } from 'react-router-dom';
import { can } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { DEV_TOOLS_ENABLED } from '../dev/devTools';
import { t } from '../i18n/t';

/** Ayarlar listesi. Satırlar rolüne göre görünür (docs/02 yetki tablosu). */
export function SettingsHome() {
  const signOut = useAuth((s) => s.signOut);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <Link to="/" className="t-title min-h-touch underline">
        {t('onboarding.back')}
      </Link>
      <h1 className="t-display">{t('settings.title')}</h1>
      <ul className="flex flex-col gap-3">
        {role && can(role, 'tenant.update') && (
          <li>
            <Link to="/ayarlar/isletme" className="block min-h-primary rounded-row bg-surface p-4">
              <span className="t-title block">{t('settings.profile')}</span>
              <span className="t-meta block text-steel-text">{t('settings.profile.desc')}</span>
            </Link>
          </li>
        )}
        {role && can(role, 'tenant.update') && (
          <li>
            <Link
              to="/ayarlar/parametreler"
              className="block min-h-primary rounded-row bg-surface p-4"
            >
              <span className="t-title block">{t('param.title')}</span>
              <span className="t-meta block text-steel-text">{t('param.desc')}</span>
            </Link>
          </li>
        )}
        {role && can(role, 'finance.read') && (
          <li>
            <Link to="/ayarlar/fiyatlar" className="block min-h-primary rounded-row bg-surface p-4">
              <span className="t-title block">{t('price.title')}</span>
              <span className="t-meta block text-steel-text">{t('price.desc')}</span>
            </Link>
          </li>
        )}
        {role !== 'advisor' && (
          <li>
            <Link
              to="/ayarlar/bildirimler"
              className="block min-h-primary rounded-row bg-surface p-4"
            >
              <span className="t-title block">{t('notify.screen.title')}</span>
              <span className="t-meta block text-steel-text">{t('notify.screen.desc')}</span>
            </Link>
          </li>
        )}
        {role && can(role, 'invites.manage') && (
          <li>
            <Link to="/ayarlar/ekip" className="block min-h-primary rounded-row bg-surface p-4">
              <span className="t-title block">{t('settings.team')}</span>
              <span className="t-meta block text-steel-text">{t('settings.team.desc')}</span>
            </Link>
          </li>
        )}
      </ul>
      {DEV_TOOLS_ENABLED && (
        <section className="flex flex-col gap-3">
          <h2 className="t-title text-steel-text">{t('devTools.title')}</h2>
          <Link to="/dev/sagim" className="block min-h-primary rounded-row bg-surface p-4">
            <span className="t-title block">{t('devTools.barn')}</span>
            <span className="t-meta block text-steel-text">{t('devTools.barn.desc')}</span>
          </Link>
          <Link to="/dev/mikrofon" className="block min-h-primary rounded-row bg-surface p-4">
            <span className="t-title block">{t('devTools.mic')}</span>
            <span className="t-meta block text-steel-text">{t('devTools.mic.desc')}</span>
          </Link>
        </section>
      )}
      <BigButton variant="secondary" onClick={() => void signOut()}>
        {t('auth.signOut')}
      </BigButton>
    </div>
  );
}
