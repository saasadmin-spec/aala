import { t } from '../i18n/t';
import { TodayScreen } from '../today/TodayScreen';

/** Masaüstü ana sayfası: bugünün işleri + analiz alanı (Faz 10). */
export function DesktopHome() {
  return (
    <div className="flex h-full gap-6 p-6">
      <div className="flex min-h-0 w-full max-w-xl flex-col">
        <TodayScreen />
      </div>
      <section className="flex flex-1 items-center justify-center rounded-row border border-dashed border-line p-6">
        <p className="t-body text-steel-text">{t('shell.desktop.placeholder')}</p>
      </section>
    </div>
  );
}
