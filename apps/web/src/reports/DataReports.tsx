/** Kayıt okuyan raporlar: beklenen doğumlar, süt eğrisi ve eğilimi. */
import { Link } from 'react-router-dom';
import { animalMilkDays, peakMilk, type ISODate, type SummaryView } from '@suru/domain';
import {
  expectedCalvings,
  monthsBetween,
  rangeOf,
  resolveRange,
  type ReportParams,
} from '@suru/reports';
import { animalEvents } from '../data/queries';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { dateLabel, dateParts } from '../today/dates';
import { animalLabel } from '../today/taskText';
import { readActiveAnimals, readStats } from './load';
import { ChartCard, Empty, Pending, Row } from './parts';
import { reportPath } from './reportLink';
import { useLoad } from './useLoad';

interface Props {
  tenantId: string;
  today: ISODate;
  params: ReportParams;
}

export function UpcomingCalvings({ tenantId, today, params }: Props) {
  // Varsayılan: gelecek 12 ay (gecikenler için 30 gün geriden).
  const range = resolveRange(params, today) ?? {
    from: rangeOf('last_30_days', today).from,
    to: rangeOf('next_year', today).to,
  };
  const state = useLoad(() => readActiveAnimals(db, tenantId), [tenantId]);
  return (
    <Pending state={state}>
      {(animals) => {
        const list = expectedCalvings(animals, range);
        const confirmed = list.filter((c) => c.confirmed).length;
        return (
          <>
            <p className="t-meta text-steel-text">
              {t('report.calvings.range', {
                from: dateLabel(range.from, today),
                to: dateLabel(range.to, today),
              })}
            </p>
            <p className="t-title">
              {t('report.calvings.count', { confirmed, unconfirmed: list.length - confirmed })}
            </p>
            {list.length === 0 && <Empty />}
            <ul className="flex flex-col gap-2">
              {list.map((c) => (
                <Row
                  key={c.animalId}
                  to={`/hayvan/${c.animalId}`}
                  title={animalLabel(c)}
                  note={
                    c.confirmed
                      ? dateLabel(c.date, today)
                      : `${dateLabel(c.date, today)} · ${t('report.calvings.unconfirmed')}`
                  }
                />
              ))}
            </ul>
          </>
        );
      }}
    </Pending>
  );
}

const shortDay = (date: ISODate) => {
  const { day, month } = dateParts(date);
  return `${day} ${month}`;
};

export function MilkCurve({ tenantId, today, params, view }: Props & { view: SummaryView }) {
  const animal = view.animals.find((a) => a.id === params.animalId);
  if (!animal) {
    const cows = view.animals.filter((a) => a.stage === 'lactating_cow' || a.stage === 'dry_cow');
    return (
      <>
        <h2 className="t-title">{t('report.curve.pick')}</h2>
        <ul className="flex flex-col gap-2">
          {cows.map((a) => (
            <li key={a.id}>
              <Link
                to={reportPath('animal_milk_curve', { ...params, animalId: a.id })}
                className="t-body flex min-h-touch items-center rounded-row bg-surface p-3"
              >
                {animalLabel(a)}
              </Link>
            </li>
          ))}
        </ul>
      </>
    );
  }
  return (
    <Curve
      key={animal.id}
      tenantId={tenantId}
      today={today}
      params={params}
      id={animal.id}
      title={animalLabel(animal)}
    />
  );
}

function Curve({ tenantId, today, params, id, title }: Props & { id: string; title: string }) {
  const state = useLoad(async () => {
    const first = await animalEvents(db, tenantId, id, 50);
    const rest = first.next ? await animalEvents(db, tenantId, id, 50, first.next) : undefined;
    return { events: [...first.items, ...(rest?.items ?? [])], more: !!rest?.next };
  }, [tenantId, id]);
  const range = resolveRange(params, today);
  return (
    <Pending state={state}>
      {({ events, more }) => {
        const days = animalMilkDays(events, id, today).filter(
          (d) => !range || (d.date >= range.from && d.date <= range.to),
        );
        const peak = peakMilk(days);
        if (!peak) return <Empty />;
        return (
          <>
            <ChartCard
              title={title}
              kind="line"
              unit="L"
              points={days.map((d) => ({ label: shortDay(d.date), value: d.liters }))}
            />
            <p className="t-body">
              {t('report.curve.peak', {
                liters: peak.liters.toLocaleString('tr-TR'),
                date: dateLabel(peak.date, today),
              })}
            </p>
            {more && <p className="t-meta text-steel-text">{t('report.curve.more')}</p>}
          </>
        );
      }}
    </Pending>
  );
}

export function MilkTrend({ tenantId, today, params }: Props) {
  const range = resolveRange(params, today) ?? rangeOf('last_12_months', today);
  const months = monthsBetween(range);
  const state = useLoad(() => readStats(db, tenantId, months), [tenantId, months.join()]);
  const label = (month: string) => {
    const [year = '', m = ''] = month.split('-');
    return `${t(`month.${Number(m)}` as TrKey)} ${year.slice(2)}`;
  };
  return (
    <Pending state={state}>
      {(stats) => {
        const series = (key: 'herdMilkLiters' | 'milkLiters') =>
          stats.map((s) => ({
            label: label(s.month),
            value: s[key] === undefined ? null : Math.round(s[key] * 10) / 10,
          }));
        const charts = (
          [
            ['report.trend.tank', series('herdMilkLiters')],
            ['report.trend.measured', series('milkLiters')],
          ] as const
        ).filter(([, points]) => points.some((p) => p.value !== null));
        if (!charts.length) return <Empty />;
        return (
          <>
            {charts.map(([key, points]) => (
              <ChartCard key={key} title={t(key)} kind="bar" unit="L" points={points} />
            ))}
          </>
        );
      }}
    </Pending>
  );
}
