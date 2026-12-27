import { Link } from 'react-router-dom';
import { canSeeReport, REPORTS } from '@suru/reports';
import { useAuth } from '../auth';
import { useModules } from '../data/useModules';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { ScreenHeader } from '../shells/ScreenHeader';
import { reportPath } from './reportLink';

/** Rapor listesi; masaüstünde sabit iki-üç sütun. */
export function ReportsScreen() {
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const modules = useModules();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('report.title')} />
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {REPORTS.filter(
          (r) => role && canSeeReport(role, r) && (!r.module || modules?.[r.module]),
        ).map((r) => (
          <li key={r.id}>
            <Link
              to={reportPath(r.id)}
              className="block h-full min-h-primary rounded-row bg-surface p-4"
            >
              <span className="t-title block">{t(`report.${r.id}` as TrKey)}</span>
              <span className="t-meta block text-steel-text">
                {t(`report.${r.id}.desc` as TrKey)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
