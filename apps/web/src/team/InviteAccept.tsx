import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { authStore, useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { t } from '../i18n/t';
import { invitePath, parseInviteParams, writePendingInvite } from './link';

/**
 * `/davet/:tenantId/:kod`: oturum yoksa girişe yönlendirir (dönüş yolu hatırlanır), oturum varsa
 * kullanıcı "Daveti kabul et" diyene kadar hiçbir şey yapılmaz (önizleme/yanlış dokunma güvenli).
 */
export function InviteAccept() {
  const params = useParams();
  const navigate = useNavigate();
  const status = useAuth((s) => s.status);
  const busy = useAuth((s) => s.busy);
  const error = useAuth((s) => s.error);
  const invite = parseInviteParams(params.tenantId, params.code);

  useEffect(() => authStore.getState().clearError(), []);
  useEffect(() => {
    if (!invite) return;
    // Girişe giden kullanıcı bu sayfaya döner; geldikten sonra kayıt silinir.
    writePendingInvite(status === 'signedIn' ? null : invitePath(invite.tenantId, invite.code));
  }, [status, invite?.tenantId, invite?.code]);

  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="t-title text-steel-text">{t('login.loading')}</p>
      </div>
    );
  }

  const accept = async () => {
    if (!invite) return;
    if (await authStore.getState().acceptInvite(invite.tenantId, invite.code)) {
      navigate('/', { replace: true });
    }
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col justify-center gap-6 px-gutter">
      <header>
        <h1 className="t-display">{t('invite.title')}</h1>
        <p className="t-body mt-2 text-steel-text">
          {!invite
            ? t('invite.error.invalid')
            : status === 'signedIn'
              ? t('invite.hint.signedIn')
              : t('invite.hint.signedOut')}
        </p>
      </header>
      {invite && status === 'signedIn' && (
        <BigButton fullWidth disabled={busy} onClick={() => void accept()}>
          {t('invite.accept')}
        </BigButton>
      )}
      {invite && status === 'signedOut' && (
        <BigButton fullWidth onClick={() => navigate('/giris')}>
          {t('invite.signIn')}
        </BigButton>
      )}
      {error && (
        <p role="alert" className="t-body font-bold">
          {t(error)}
        </p>
      )}
    </div>
  );
}
