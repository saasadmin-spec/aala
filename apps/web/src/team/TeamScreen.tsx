import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { INVITE_ROLES, ROLES, can, type InviteRole, type Role } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { t } from '../i18n/t';
import { ChoiceGroup } from '../onboarding/ChoiceGroup';
import { formatDateTr } from './link';
import { teamStore, useTeam } from './index';

const roleName = (r: Role) => t(`role.${r}`);
const INVITE_OPTIONS = INVITE_ROLES.map((r) => ({
  value: r,
  title: roleName(r),
  description: t(`role.${r}.desc`),
}));

/** Ayarlar > Ekip (yalnızca owner): üyeler, davet oluşturma ve açık davetler. */
export function TeamScreen() {
  const navigate = useNavigate();
  const tenantId = useAuth((s) => s.activeTenantId);
  const uid = useAuth((s) => s.user?.uid);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const team = useTeam((s) => s);
  const [inviteRole, setInviteRole] = useState<InviteRole | undefined>();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (tenantId) void teamStore.getState().load(tenantId);
  }, [tenantId]);

  if (!role || !can(role, 'invites.manage')) return <Navigate to="/ayarlar" replace />;

  const frame = (children: React.ReactNode) => (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col px-gutter">
      <header className="pt-4">
        <BigButton variant="text" onClick={() => navigate('/ayarlar')} className="-ml-6">
          {t('settings.back')}
        </BigButton>
      </header>
      <main className="-mx-2 flex-1 overflow-y-auto px-2 pb-6">{children}</main>
    </div>
  );

  if (team.phase === 'loading') {
    return frame(<p className="t-body mt-6 text-steel-text">{t('team.loading')}</p>);
  }
  if (team.phase === 'error') {
    return frame(
      <p role="alert" className="t-body mt-6 font-bold">
        {team.error ? t(team.error) : ''}
      </p>,
    );
  }

  const invite = team.newInvite;
  const share = async () => {
    if (!invite) return;
    try {
      await navigator.share({
        text: t('team.invite.shareText', { role: roleName(invite.role) }),
        url: invite.link,
      });
    } catch {
      /* paylaşım iptal edildi */
    }
  };
  const copy = async () => {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.link);
      setCopied(true);
    } catch {
      /* alan seçilebilir; kullanıcı elle kopyalar */
    }
  };

  return frame(
    <>
      <h1 className="t-display">{t('settings.team')}</h1>

      <section className="mt-8 flex flex-col gap-3">
        <h2 className="t-title">{t('team.members')}</h2>
        <ul className="flex flex-col gap-3">
          {team.members.map((m) => {
            const self = m.uid === uid;
            const name = m.displayName ?? t('team.unnamed');
            return (
              <li key={m.uid} className="flex flex-col gap-2 rounded-row bg-surface p-4">
                <p className="t-body font-bold">
                  {name}
                  {self && <span className="t-meta ml-2 text-steel-text">({t('team.you')})</span>}
                </p>
                {self ? (
                  <p className="t-meta text-steel-text">{roleName(m.role)}</p>
                ) : confirming === m.uid ? (
                  <div className="flex flex-col gap-2">
                    <p className="t-body">{t('team.remove.confirm', { name })}</p>
                    <BigButton
                      disabled={team.busy}
                      onClick={() => {
                        setConfirming(null);
                        void team.removeMember(m.uid);
                      }}
                    >
                      {t('team.remove.yes')}
                    </BigButton>
                    <BigButton variant="text" onClick={() => setConfirming(null)}>
                      {t('team.remove.no')}
                    </BigButton>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <select
                      aria-label={t('team.roleOf', { name })}
                      className="t-body min-h-touch flex-1 rounded-button border border-line bg-surface px-3 font-[inherit]"
                      value={m.role}
                      disabled={team.busy}
                      onChange={(e) => void team.changeRole(m.uid, e.target.value as Role)}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {roleName(r)}
                        </option>
                      ))}
                    </select>
                    <BigButton variant="text" onClick={() => setConfirming(m.uid)}>
                      {t('team.remove')}
                    </BigButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <h2 className="t-title">{t('team.invite.title')}</h2>
        {invite ? (
          <div className="flex flex-col gap-3 rounded-row bg-surface p-4">
            <label className="t-meta text-steel-text" htmlFor="invite-link">
              {t('team.invite.link')} · {roleName(invite.role)}
            </label>
            <input
              id="invite-link"
              readOnly
              value={invite.link}
              onFocus={(e) => e.currentTarget.select()}
              className="t-body min-h-touch rounded-button border border-line bg-surface px-3"
            />
            <p className="t-meta text-steel-text">{t('team.invite.warn')}</p>
            {typeof navigator.share === 'function' && (
              <BigButton onClick={() => void share()}>{t('team.invite.share')}</BigButton>
            )}
            <BigButton variant="secondary" onClick={() => void copy()}>
              {copied ? t('team.invite.copied') : t('team.invite.copy')}
            </BigButton>
            <BigButton
              variant="text"
              onClick={() => {
                setCopied(false);
                team.dismissInvite();
              }}
            >
              {t('team.invite.done')}
            </BigButton>
          </div>
        ) : (
          <>
            <ChoiceGroup
              label={t('team.invite.role')}
              options={INVITE_OPTIONS}
              value={inviteRole}
              onChange={setInviteRole}
            />
            <BigButton
              fullWidth
              disabled={!inviteRole || team.busy}
              onClick={() => inviteRole && void team.createInvite(inviteRole)}
            >
              {t('team.invite.create')}
            </BigButton>
          </>
        )}
      </section>

      <section className="mt-8 flex flex-col gap-3">
        <h2 className="t-title">{t('team.invites.title')}</h2>
        {team.invites.length === 0 && (
          <p className="t-body text-steel-text">{t('team.invites.empty')}</p>
        )}
        <ul className="flex flex-col gap-3">
          {team.invites.map((i) => (
            <li key={i.id} className="flex items-center gap-3 rounded-row bg-surface p-4">
              <p className="t-body flex-1">
                {t('team.invites.item', {
                  role: roleName(i.role),
                  date: formatDateTr(i.expiresAt),
                })}
              </p>
              <BigButton
                variant="text"
                disabled={team.busy}
                onClick={() => void team.revokeInvite(i.id)}
              >
                {t('team.invites.revoke')}
              </BigButton>
            </li>
          ))}
        </ul>
      </section>

      {team.error && (
        <p role="alert" className="t-body mt-4 font-bold">
          {t(team.error)}
        </p>
      )}
    </>,
  );
}
