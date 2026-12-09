import { t } from '../i18n/t';
import { useIsDesktop } from './useIsDesktop';

export function Home() {
  const isDesktop = useIsDesktop();
  return <p>{t(isDesktop ? 'shell.desktop.placeholder' : 'shell.mobile.placeholder')}</p>;
}
