import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { t } from '../i18n/t';
import { useIsDesktop } from './useIsDesktop';

export function Home() {
  const isDesktop = useIsDesktop();
  const signOut = useAuth((s) => s.signOut);
  return (
    <div className="flex flex-col items-start gap-4">
      <p>{t(isDesktop ? 'shell.desktop.placeholder' : 'shell.mobile.placeholder')}</p>
      <BigButton variant="secondary" onClick={() => void signOut()}>
        {t('auth.signOut')}
      </BigButton>
    </div>
  );
}
