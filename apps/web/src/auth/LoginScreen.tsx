import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';
import { readPendingInvite } from '../team/link';
import { authStore, useAuth } from './index';

/** Giriş: Google veya e-posta bağlantısı. Bağlantıyla dönülünce giriş otomatik tamamlanır. */
export function LoginScreen() {
  const status = useAuth((s) => s.status);
  const busy = useAuth((s) => s.busy);
  const error = useAuth((s) => s.error);
  const sentTo = useAuth((s) => s.emailLinkSentTo);
  const actions = useAuth((s) => s);
  const [email, setEmail] = useState('');

  // E-posta bağlantısıyla gelindiyse girişi tamamla (adres bu cihazda saklıysa otomatik).
  useEffect(() => {
    void authStore.getState().completeEmailLink(window.location.href);
  }, []);

  // Davet bağlantısıyla gelen kullanıcı girişten sonra davet sayfasına döner.
  if (status === 'signedIn') return <Navigate to={readPendingInvite() ?? '/'} replace />;

  const needsEmailConfirm = error === 'auth.error.emailMismatch';
  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col justify-center gap-6 px-gutter">
      <header>
        <h1 className="t-display">{t('login.title')}</h1>
        <p className="t-body mt-2 text-steel-text">{t('login.subtitle')}</p>
      </header>
      <BigButton fullWidth disabled={busy} onClick={() => void actions.signInWithGoogle()}>
        {t('login.google')}
      </BigButton>
      <p className="t-meta text-center text-steel-text">{t('login.or')}</p>
      <div className="flex flex-col gap-3">
        <TextField
          label={t('login.email.label')}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        {needsEmailConfirm ? (
          <>
            <p className="t-body">{t('login.email.confirm')}</p>
            <BigButton
              variant="secondary"
              fullWidth
              disabled={busy || email.trim() === ''}
              onClick={() => void actions.completeEmailLink(window.location.href, email)}
            >
              {t('login.email.complete')}
            </BigButton>
          </>
        ) : (
          <BigButton
            variant="secondary"
            fullWidth
            disabled={busy || email.trim() === ''}
            onClick={() => void actions.sendEmailLink(email)}
          >
            {t('login.email.send')}
          </BigButton>
        )}
        {sentTo && <p className="t-body">{t('login.email.sent', { email: sentTo })}</p>}
        {error && !needsEmailConfirm && (
          <p role="alert" className="t-body font-bold">
            {t(error)}
          </p>
        )}
      </div>
    </div>
  );
}
