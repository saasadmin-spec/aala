import { Navigate, Outlet } from 'react-router-dom';
import { SummaryProvider } from '../data/SummaryProvider';
import { usePushRefresh } from '../data/usePushRefresh';
import { useDailyMaintenance } from '../data/useDailyMaintenance';
import { t } from '../i18n/t';
import { useAuth } from './index';

/** Oturum ve işletme durumuna göre yönlendirir: oturum yok → /giris, işletme yok → /kurulum. */
export function AuthGate() {
  const status = useAuth((s) => s.status);
  const hasTenant = useAuth((s) => s.memberships.length > 0);
  const tenantId = useAuth((s) => s.activeTenantId);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  useDailyMaintenance(tenantId, role);
  usePushRefresh();
  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="t-title text-steel-text">{t('login.loading')}</p>
      </div>
    );
  }
  if (status === 'signedOut') return <Navigate to="/giris" replace />;
  if (!hasTenant) return <Navigate to="/kurulum" replace />;
  return (
    <SummaryProvider tenantId={tenantId ?? undefined}>
      <Outlet />
    </SummaryProvider>
  );
}
