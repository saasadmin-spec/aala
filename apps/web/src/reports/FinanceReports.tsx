/** Finans raporları: hesap domain'de; burada yalnızca okuma ve gösterim. */
import { useState } from 'react';
import {
  addDays,
  expenseByCategory,
  financeRows,
  milkCost,
  monthKey,
  type ISODate,
  type SummaryView,
  type Transaction,
} from '@suru/domain';
import {
  monthsBetween,
  rangeOf,
  resolveRange,
  type DateRange,
  type ReportParams,
} from '@suru/reports';
import { BigButton } from '../components/BigButton';
import { readFeedItems } from '../data/feed';
import { readFinanceMonths } from '../data/finance';
import { readPrices } from '../data/prices';
import { categoryLabel, money, monthLabel, monthRange, shiftMonth } from '../finance/money';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { readTankDays } from './load';
import { ChartCard, Empty, Pending } from './parts';
import { useLoad } from './useLoad';

interface Props {
  tenantId: string;
  today: ISODate;
  params: ReportParams;
}

/** Tank kayıtları gün gün okunur; aralık altı ayla sınırlanır. */
const MAX_DAYS = 186;
const PRICE_LIMIT = 100;
const PERIODS = ['this_month', 'last_month', 'last_3_months'] as const;

function periodRange(period: (typeof PERIODS)[number], today: ISODate): DateRange {
  if (period === 'last_3_months') return rangeOf(period, today);
  const month = monthKey(today);
  return monthRange(period === 'this_month' ? month : shiftMonth(month, -1));
}

export function MilkCostReport({ tenantId, today, params, view }: Props & { view: SummaryView }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>();
  const asked = period ? periodRange(period, today) : resolveRange(params, today);
  const chosen = asked ?? periodRange('this_month', today);
  const to = chosen.to > today ? today : chosen.to;
  const earliest = addDays(to, 1 - MAX_DAYS);
  const from = chosen.from < earliest ? earliest : chosen.from;
  const months = monthsBetween({ from, to });
  const state = useLoad(async () => {
    const [feeds, prices, tank, stats] = await Promise.all([
      readFeedItems(db, tenantId),
      readPrices(db, tenantId, PRICE_LIMIT),
      readTankDays(db, tenantId, from, to),
      readFinanceMonths(db, tenantId, months),
    ]);
    return { feeds, prices, tank, stats };
  }, [tenantId, from, to]);
  const lactating = view.animals.filter((a) => a.stage === 'lactating_cow').length;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <BigButton
            key={p}
            variant="secondary"
            aria-pressed={p === (period ?? (asked ? undefined : 'this_month'))}
            className="aria-pressed:border-2 aria-pressed:border-ink"
            onClick={() => setPeriod(p)}
          >
            {t(`cost.period.${p}`)}
          </BigButton>
        ))}
      </div>
      <Pending state={state}>
        {({ feeds, prices, tank, stats }) => {
          const cost = milkCost({ from, to, tank, feeds, prices, lactating });
          const rows = financeRows(months, stats);
          const expense = rows.reduce((sum, r) => sum + r.expense, 0);
          const sold = months.reduce((sum, m) => sum + (stats[m]?.milkLiters ?? 0), 0);
          const invoices = months.reduce((sum, m) => sum + (stats[m]?.expense_feed ?? 0), 0);
          const hasRation = feeds.some((f) => f.rations.length > 0);
          const lines = [
            ['cost.feedPerLiter', cost.feedPerLiter, 2],
            ['cost.herdFeedPerLiter', cost.herdFeedPerLiter, 2],
            ['cost.feedPerCow', cost.feedPerCow, 0],
            ['cost.iofc', cost.iofc, 0],
            ['cost.totalPerLiter', sold > 0 && expense > 0 ? expense / sold : null, 2],
            ['cost.feedInvoices', invoices || null, 0],
          ] as const;
          const notes = [
            cost.days === 0 && t('cost.noTank'),
            !hasRation && t('cost.noRation'),
            cost.missingFeedPrices.length > 0 &&
              t('cost.missingFeed', { names: cost.missingFeedPrices.join(', ') }),
            cost.days > 0 && cost.missingMilkPrice && t('cost.missingMilk'),
          ].filter((n): n is string => !!n);
          return (
            <>
              {notes.map((note) => (
                <p key={note} className="t-body">
                  {note}
                </p>
              ))}
              <dl className="flex flex-col gap-2">
                {lines.map(([key, value, digits]) => (
                  <div key={key} className="rounded-row bg-surface p-4">
                    <dt className="t-meta text-steel-text">{t(key)}</dt>
                    <dd className="t-title">{value === null ? '–' : money(value, digits)}</dd>
                  </div>
                ))}
              </dl>
              <p className="t-meta text-steel-text">
                {t('cost.basis', {
                  days: cost.days,
                  liters: cost.liters.toLocaleString('tr-TR'),
                  n: lactating,
                })}
              </p>
            </>
          );
        }}
      </Pending>
    </>
  );
}

export function FinanceSummary({ tenantId, today, params }: Props) {
  const range = resolveRange(params, today) ?? rangeOf('last_12_months', today);
  const months = monthsBetween(range).filter((m) => m <= monthKey(today));
  const state = useLoad(() => readFinanceMonths(db, tenantId, months), [tenantId, months.join()]);
  return (
    <Pending state={state}>
      {(stats) => {
        const rows = financeRows(months, stats).filter((r) => r.income || r.expense);
        if (!rows.length) return <Empty />;
        const categories = expenseByCategory(months, stats);
        const total = categories.reduce((sum, c) => sum + c.amount, 0);
        return (
          <>
            <ChartCard
              title={t('finsum.months')}
              kind="bar"
              unit="TL"
              valueLabel={t('finance.total.net')}
              points={rows.map((r) => ({ label: monthLabel(r.month), value: Math.round(r.net) }))}
            />
            <ul className="flex flex-col gap-2">
              {[...rows].reverse().map((r) => (
                <li key={r.month} className="rounded-row bg-surface p-3">
                  <span className="t-title block">
                    {monthLabel(r.month)}: {money(r.net)}
                  </span>
                  <span className="t-meta block text-steel-text">
                    {t('finsum.row', { income: money(r.income), expense: money(r.expense) })}
                  </span>
                  <span className="t-meta block text-steel-text">
                    {t('finsum.cumulative', { value: money(r.cumulative) })}
                  </span>
                </li>
              ))}
            </ul>
            {categories.length > 0 && <h2 className="t-title">{t('finsum.categories')}</h2>}
            <ul className="flex flex-col gap-2">
              {categories.map((c) => (
                <li
                  key={c.category}
                  className="flex justify-between gap-3 rounded-row bg-surface p-3"
                >
                  <span className="t-body">
                    {categoryLabel(c.category as Transaction['category'])}
                  </span>
                  <span className="t-body">
                    {money(c.amount)} · %{Math.round((c.amount / total) * 100)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        );
      }}
    </Pending>
  );
}
