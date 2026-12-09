import { Outlet } from 'react-router-dom';
import { t } from '../i18n/t';

export function DesktopShell() {
  return (
    <div className="flex h-full">
      <nav className="w-56 p-4">
        <h1>{t('app.name')}</h1>
        <ul>
          <li>{t('shell.desktop.nav.today')}</li>
        </ul>
      </nav>
      <main className="flex-1 p-8">
        <Outlet />
      </main>
    </div>
  );
}
