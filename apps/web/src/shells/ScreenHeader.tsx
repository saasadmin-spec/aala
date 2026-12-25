import { Link } from 'react-router-dom';
import { t } from '../i18n/t';

export function ScreenHeader({ title }: { title: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Link to="/" className="t-meta inline-flex min-h-touch items-center underline">
        {t('nav.back')}
      </Link>
      <h1 className="t-display">{title}</h1>
    </div>
  );
}
