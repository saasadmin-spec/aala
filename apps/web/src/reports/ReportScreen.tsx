import { useMemo } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { todayIstanbul, viewSummary } from '@suru/domain';
import { canSeeReport, isReportId, reportById, type ReportId } from '@suru/reports';
import { useAuth } from '../auth';
import { useSummaryState } from '../data/SummaryProvider';
import { useModules } from '../data/useModules';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { CalfCompare } from './CalfCompare';
import { MilkCurve, MilkTrend, UpcomingCalvings } from './DataReports';
import { FieldCosts } from './FieldCosts';
import { FinanceSummary, MilkCostReport } from './FinanceReports';
import { KpiReport } from './KpiReport';
import { paramsFromSearch } from './reportLink';
import { DryOffList, HeiferPipeline, HerdOverview, ReproCalendar } from './SummaryReports';

export function ReportScreen() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const tenantId = useAuth((s) => s.activeTenantId);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const state = useSummaryState();
  const modules = useModules();
  const today = todayIstanbul(new Date());
  const view = useMemo(
    () => (state.status === 'ready' ? viewSummary(state.summary, today) : undefined),
    [state, today],
  );
  if (!isReportId(id) || !tenantId || !role || !canSeeReport(role, reportById(id)))
    return <Navigate to="/raporlar" replace />;
  const needs = reportById(id).module;
  if (needs && modules && !modules[needs]) return <Navigate to="/raporlar" replace />;
  const params = paramsFromSearch(search);
  const common = { tenantId, today, params };
  const body = (report: ReportId) => {
    if (!view || state.status !== 'ready') return <p className="t-body">{t('report.loading')}</p>;
    switch (report) {
      case 'herd_overview':
        return <HerdOverview view={view} />;
      case 'repro_calendar':
        return <ReproCalendar view={view} today={today} />;
      case 'dry_off_list':
        return <DryOffList view={view} today={today} />;
      case 'heifer_pipeline':
        return <HeiferPipeline view={view} />;
      case 'upcoming_calvings':
        return <UpcomingCalvings {...common} />;
      case 'animal_milk_curve':
        return <MilkCurve {...common} view={view} />;
      case 'herd_milk_trend':
        return <MilkTrend {...common} />;
      case 'milk_cost':
        return <MilkCostReport {...common} view={view} />;
      case 'finance_summary':
        return <FinanceSummary {...common} />;
      case 'calf_compare':
        return <CalfCompare />;
      case 'field_costs':
        return <FieldCosts tenantId={tenantId} />;
      case 'kpi_milk':
      case 'kpi_repro':
        return (
          <KpiReport
            key={report}
            group={report === 'kpi_milk' ? 'milk' : 'repro'}
            tenantId={tenantId}
            role={role}
            today={today}
            view={view}
            cached={state.summary.kpi}
          />
        );
    }
  };
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <div className="flex flex-col gap-1">
        <Link to="/raporlar" className="t-meta inline-flex min-h-touch items-center underline">
          {t('report.title')}
        </Link>
        <h1 className="t-display">{t(`report.${id}` as TrKey)}</h1>
      </div>
      {body(id)}
    </div>
  );
}
