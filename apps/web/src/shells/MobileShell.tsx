import { Outlet } from 'react-router-dom';
import { t } from '../i18n/t';

export function MobileShell() {
  return (
    <div className="flex h-full flex-col p-4">
      <header>
        <h1>{t('app.name')}</h1>
        <p>{t('app.tagline')}</p>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
