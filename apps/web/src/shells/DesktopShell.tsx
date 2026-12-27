import { NavLink, Outlet } from 'react-router-dom';
import { t } from '../i18n/t';
import { TenantSwitcher } from '../tenants/TenantSwitcher';
import { useScreens } from './AllScreens';

/** Masaüstü: sol menü + içerik. */
export function DesktopShell() {
  const links = [{ to: '/', key: 'shell.desktop.nav.today' as const }, ...useScreens()];
  return (
    <div className="flex h-full">
      <nav
        aria-label={t('today.allScreens')}
        className="flex w-56 shrink-0 flex-col gap-3 overflow-y-auto border-r border-line p-4"
      >
        <p className="t-title">{t('app.name')}</p>
        <TenantSwitcher />
        <ul className="flex flex-col gap-1">
          {links.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end
                className={({ isActive }) =>
                  `t-body flex min-h-touch items-center rounded-row px-3 ${isActive ? 'bg-surface font-bold' : ''}`
                }
              >
                {t(l.key)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="min-w-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
