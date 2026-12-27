import { Link } from 'react-router-dom';
import { can, type Action } from '@suru/domain';
import { useAuth } from '../auth';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { ScreenHeader } from './ScreenHeader';

export const SCREENS: { to: string; key: TrKey; needs?: Action }[] = [
  { to: '/hayvanlar', key: 'screens.animals' },
  { to: '/raporlar', key: 'screens.reports' },
  { to: '/ekipman', key: 'screens.equipment' },
  { to: '/finans', key: 'screens.finance', needs: 'finance.read' },
  { to: '/yem', key: 'screens.feed' },
  { to: '/kayit', key: 'today.record' },
  { to: '/hayvan-ekle', key: 'today.addAnimal' },
  { to: '/toplu-kurulum', key: 'photo.bulk.title' },
  { to: '/ayarlar', key: 'home.settings' },
];

/** Rolün açabileceği ekranlar. */
export function useScreens() {
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  return SCREENS.filter((s) => !s.needs || (role && can(role, s.needs)));
}

/** "Tüm ekranlar": ana akışın yedeği. */
export function AllScreens() {
  const screens = useScreens();
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('today.allScreens')} />
      <ul className="flex flex-col gap-3">
        {screens.map((s) => (
          <li key={s.to}>
            <Link
              to={s.to}
              className="t-title flex min-h-primary items-center rounded-row bg-surface p-4"
            >
              {t(s.key)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
