import { useEffect, useMemo } from 'react';
import { authStore, useAuth } from '../auth';
import { t } from '../i18n/t';
import { tenantNamesStore, useTenantNames } from './index';

/** Birden fazla işletmesi olan kullanıcı (veteriner, danışman, çok işletmeli sahip) için; tek işletmede görünmez. */
export function TenantSwitcher() {
  const memberships = useAuth((s) => s.memberships);
  const active = useAuth((s) => s.activeTenantId);
  const names = useTenantNames((s) => s.names);
  const key = useMemo(() => memberships.map((m) => m.tenantId).join(','), [memberships]);

  useEffect(() => {
    // Tek işletmede değiştirici görünmez; ad okumaya da gerek yok.
    if (key.includes(',')) void tenantNamesStore.getState().load(key.split(','));
  }, [key]);

  if (memberships.length < 2) return null;
  return (
    <select
      aria-label={t('switcher.label')}
      className="t-body min-h-touch w-full rounded-button border border-line bg-surface px-3 font-[inherit]"
      value={active ?? ''}
      onChange={(e) => authStore.getState().switchTenant(e.target.value)}
    >
      {memberships.map((m) => (
        <option key={m.tenantId} value={m.tenantId}>
          {names[m.tenantId] ?? t('switcher.unnamed')} · {t(`role.${m.role}`)}
        </option>
      ))}
    </select>
  );
}
