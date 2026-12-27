import { Link } from 'react-router-dom';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { ScreenHeader } from './ScreenHeader';

export const SCREENS: { to: string; key: TrKey }[] = [
  { to: '/hayvanlar', key: 'screens.animals' },
  { to: '/raporlar', key: 'screens.reports' },
  { to: '/ekipman', key: 'screens.equipment' },
  { to: '/kayit', key: 'today.record' },
  { to: '/hayvan-ekle', key: 'today.addAnimal' },
  { to: '/toplu-kurulum', key: 'photo.bulk.title' },
  { to: '/ayarlar', key: 'home.settings' },
];

/** "Tüm ekranlar": ana akışın yedeği. */
export function AllScreens() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('today.allScreens')} />
      <ul className="flex flex-col gap-3">
        {SCREENS.map((s) => (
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
