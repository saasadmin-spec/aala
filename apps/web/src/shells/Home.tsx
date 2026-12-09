import { Link } from 'react-router-dom';
import { t } from '../i18n/t';
import { useIsDesktop } from './useIsDesktop';

export function Home() {
  const isDesktop = useIsDesktop();
  return (
    <div className="flex flex-col items-start gap-4">
      <p>{t(isDesktop ? 'shell.desktop.placeholder' : 'shell.mobile.placeholder')}</p>
      <Link to="/ayarlar" className="t-title inline-flex min-h-touch items-center underline">
        {t('home.settings')}
      </Link>
    </div>
  );
}
