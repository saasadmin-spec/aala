import { Link, Outlet } from 'react-router-dom';
import { t } from '../i18n/t';
import { TenantSwitcher } from '../tenants/TenantSwitcher';

export function MobileShell() {
  return (
    <div className="flex h-full flex-col gap-2 p-4">
      <header className="flex shrink-0 flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h1 className="t-title">{t('app.name')}</h1>
          <Link to="/ekranlar" className="t-meta inline-flex min-h-touch items-center underline">
            {t('today.allScreens')}
          </Link>
        </div>
        <TenantSwitcher />
      </header>
      <main className="min-h-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
