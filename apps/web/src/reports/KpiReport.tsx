/** KPI kartları. Değerler günde bir kez hesaplanıp `summary.kpi` içinde saklanır. */
import { useEffect, useState } from 'react';
import {
  can,
  isEnough,
  milkKpis,
  MILK_KPI_KEYS,
  reproKpis,
  REPRO_KPI_KEYS,
  type ISODate,
  type Kpi,
  type Role,
  type Summary,
  type SummaryView,
} from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { KpiValue } from '../components/KpiValue';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { dateLabel } from '../today/dates';
import { readActiveAnimals, readKpiEvents, saveKpi } from './load';

type Cached = NonNullable<Summary['kpi']>;

const UNITS: Record<string, TrKey> = {
  calvingInterval: 'kpi.unit.day',
  daysOpen: 'kpi.unit.day',
  firstServiceDays: 'kpi.unit.day',
  firstCalvingAge: 'kpi.unit.month',
  conceptionRate: 'kpi.unit.percent',
  abortionRate: 'kpi.unit.percent',
  lactatingRatio: 'kpi.unit.percent',
  daysInMilk: 'kpi.unit.day',
  litersPerCowDay: 'kpi.unit.liter',
  litersPerHerdCowDay: 'kpi.unit.liter',
};

/** docs/06 referans aralıkları; yalnızca bilgi olarak gösterilir. TODO(uzman): veteriner onayı. */
const REFERENCES: Record<string, string> = {
  calvingInterval: '380–400',
  daysOpen: '≤ 130',
  servicesPerConception: '≤ 2,5',
  conceptionRate: '%35–45',
  firstCalvingAge: '22–24',
  abortionRate: '< %5',
  lactatingRatio: '%83–87',
  daysInMilk: '150–180',
};

async function compute(tenantId: string, view: SummaryView, today: ISODate) {
  const [{ events, fromCache }, animals] = await Promise.all([
    readKpiEvents(db, tenantId, today),
    readActiveAnimals(db, tenantId),
  ]);
  const cows = view.animals.map((a) => ({
    stage: a.stage,
    lastCalvingDate: animals.find((x) => x.id === a.id)?.lastCalvingDate,
  }));
  const all: Record<string, Kpi> = {
    ...reproKpis(events, animals, today),
    ...milkKpis(events, cows, today),
  };
  const kpi: Cached = {
    asOf: today,
    values: Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.value])),
    n: Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.n])),
  };
  return { kpi, fromCache };
}

interface Props {
  group: 'milk' | 'repro';
  tenantId: string;
  role: Role;
  today: ISODate;
  view: SummaryView;
  cached: Summary['kpi'];
}

export function KpiReport({ group, tenantId, role, today, view, cached }: Props) {
  const [kpi, setKpi] = useState(cached?.asOf === today ? cached : undefined);
  const [run, setRun] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (kpi && run === 0) return;
    let live = true;
    setFailed(false);
    compute(tenantId, view, today).then(
      ({ kpi: next, fromCache }) => {
        if (!live) return;
        setKpi(next);
        // Yalnızca önbellekten hesaplanan eksik olabilir; saklanmaz.
        if (!fromCache && can(role, 'event.write')) saveKpi(db, tenantId, next);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
    // Özet her değiştiğinde yeniden okunmaz; yalnızca düğmeyle.
  }, [tenantId, today, run]);

  if (failed)
    return (
      <p role="alert" className="t-body text-alarm">
        {t('report.error')}
      </p>
    );
  if (!kpi) return <p className="t-body">{t('report.loading')}</p>;
  const keys = group === 'milk' ? MILK_KPI_KEYS : REPRO_KPI_KEYS;
  return (
    <>
      <p className="t-meta text-steel-text">
        {t('report.kpi.asOf', { date: dateLabel(kpi.asOf, today) })}
      </p>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {keys.map((key) => {
          const item = { value: kpi.values[key] ?? null, n: kpi.n[key] ?? 0 };
          const unit = UNITS[key];
          const reference = REFERENCES[key];
          return (
            <li key={key} className="rounded-row bg-surface p-3">
              <KpiValue
                label={t(`kpi.${key}` as TrKey)}
                value={item.value?.toLocaleString('tr-TR') ?? null}
                {...(unit && item.value !== null && { unit: t(unit) })}
                n={item.n}
                insufficient={!isEnough(item)}
              />
              {reference && (
                <span className="t-meta text-steel-text">
                  {t('report.kpi.reference', { value: reference })}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <BigButton variant="secondary" onClick={() => setRun((n) => n + 1)}>
        {t('report.kpi.refresh')}
      </BigButton>
    </>
  );
}
