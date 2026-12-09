import { Outlet } from 'react-router-dom';
import { t } from '../i18n/t';
import { TenantSwitcher } from '../tenants/TenantSwitcher';

export function MobileShell() {
  return (
    <div className="flex h-full flex-col p-4">
      <header className="flex flex-col gap-2">
        <h1>{t('app.name')}</h1>
        <p>{t('app.tagline')}</p>
        <TenantSwitcher />
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
