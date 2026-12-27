import { lazy, Suspense, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/t';
import type { ChartPoint } from './Chart';
import type { Loaded } from './useLoad';

const Chart = lazy(() => import('./Chart'));

export const Empty = () => <p className="t-body">{t('report.empty')}</p>;

export function Pending<T>({
  state,
  children,
}: {
  state: Loaded<T>;
  children: (data: T) => ReactNode;
}) {
  if (state.status === 'loading') return <p className="t-body">{t('report.loading')}</p>;
  if (state.status === 'error')
    return (
      <p role="alert" className="t-body text-alarm">
        {t('report.error')}
      </p>
    );
  return <>{children(state.data)}</>;
}

/** Hayvan satırı: karta götürür. */
export function Row({ to, title, note }: { to: string; title: string; note?: string }) {
  return (
    <li>
      <Link
        to={to}
        className="flex min-h-touch items-center justify-between gap-3 rounded-row bg-surface p-3"
      >
        <span className="t-body">{title}</span>
        {note && <span className="t-meta text-right text-steel-text">{note}</span>}
      </Link>
    </li>
  );
}

/** Grafik ve aynı verinin tablosu. */
export function ChartCard(props: {
  title?: string;
  kind: 'line' | 'bar';
  points: ChartPoint[];
  unit: string;
  /** Tablodaki değer sütununun adı; verilmezse litre. */
  valueLabel?: string;
}) {
  const { title, points, valueLabel = t('report.liters') } = props;
  return (
    <section className="flex flex-col gap-2 rounded-row bg-surface p-3">
      {title && <h2 className="t-body">{title}</h2>}
      <Suspense fallback={<p className="t-meta">{t('report.loading')}</p>}>
        <Chart {...props} />
      </Suspense>
      <details>
        <summary className="t-meta min-h-touch cursor-pointer underline">
          {t('report.table')}
        </summary>
        <table className="t-meta w-full">
          <thead>
            <tr>
              <th className="text-left">{t('report.date')}</th>
              <th className="text-right">{valueLabel}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.label}>
                <td>{p.label}</td>
                <td className="text-right">{p.value?.toLocaleString('tr-TR') ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
