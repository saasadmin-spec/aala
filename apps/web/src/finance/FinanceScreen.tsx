import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  can,
  emptyTransaction,
  monthKey,
  timestampIstanbul,
  todayIstanbul,
  toTransaction,
  transactionsCsv,
  type FeedItem,
  type FinanceMonth,
  type Transaction,
} from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { readFeedItems } from '../data/feed';
import {
  addTransaction,
  newTransactionId,
  readFinanceMonths,
  readTransactions,
  voidTransaction,
  type TransactionPage,
} from '../data/finance';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { dateLabel } from '../today/dates';
import { downloadCsv } from './downloadCsv';
import { money, monthLabel, monthRange, shiftMonth } from './money';
import { detail, headline } from './summaryLine';
import { TransactionForm } from './TransactionForm';

const PAGE = 30;

/** Ayın gelir-gideri: toplamlar aylık özetten, liste sayfalı. Kayıt silinmez; iptal edilir. */
export function FinanceScreen() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const userId = useAuth((s) => s.user?.uid);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const today = todayIstanbul(new Date());
  const [month, setMonth] = useState(() => monthKey(today));
  const [totals, setTotals] = useState<FinanceMonth>();
  const [page, setPage] = useState<TransactionPage>();
  const [feeds, setFeeds] = useState<FeedItem[]>([]);
  const [fields, setFields] = useState(() => emptyTransaction(today));
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Transaction>();
  const [voiding, setVoiding] = useState<string>();
  const [failed, setFailed] = useState(false);
  const readable = !!role && can(role, 'finance.read');
  const fail = useCallback(() => setFailed(true), []);

  const reload = useCallback(() => {
    if (!tenantId || !readable) return;
    readFinanceMonths(db, tenantId, [month]).then((m) => setTotals(m[month] ?? {}), fail);
    readTransactions(db, tenantId, monthRange(month), PAGE).then(setPage, fail);
  }, [tenantId, readable, month, fail]);
  useEffect(reload, [reload]);
  useEffect(() => {
    if (tenantId && readable) readFeedItems(db, tenantId).then(setFeeds, fail);
  }, [tenantId, readable, fail]);

  if (!tenantId || !userId || !role || !readable) return <Navigate to="/" replace />;
  const writable = can(role, 'finance.write');
  const now = () => timestampIstanbul(new Date());
  const draft = toTransaction(fields, {
    id: 'taslak',
    createdBy: userId,
    createdAt: now(),
    source: 'manual',
  });

  const save = (tx: Transaction) => {
    const record = { ...tx, id: newTransactionId(db, tenantId), createdAt: now() };
    const { server } = addTransaction(
      db,
      tenantId,
      record,
      feeds.find((f) => f.id === tx.feedItemId),
    );
    server.catch(fail);
    setPending(undefined);
    setOpen(false);
    setFields(emptyTransaction(today));
    if (monthKey(tx.date) === month) reload();
    else setMonth(monthKey(tx.date));
  };

  const cancel = (tx: Transaction) => {
    if (voiding !== tx.id) return setVoiding(tx.id);
    voidTransaction(db, tenantId, tx, { voidedBy: userId, voidedAt: now() }).catch(fail);
    setVoiding(undefined);
    reload();
  };

  const more = async () => {
    if (!page?.next) return;
    const next = await readTransactions(db, tenantId, monthRange(month), PAGE, page.next);
    setPage({ list: [...page.list, ...next.list], ...(next.next && { next: next.next }) });
  };

  const download = async (months: number) => {
    const range = {
      from: monthRange(shiftMonth(month, 1 - months)).from,
      to: monthRange(month).to,
    };
    const all = await readTransactions(db, tenantId, range, 500);
    downloadCsv(`gelir-gider-${month}.csv`, transactionsCsv(all.list, csvLabels()));
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('finance.title')} />
      {failed && (
        <p role="alert" className="t-body text-alarm">
          {t('param.error')}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <BigButton
          variant="secondary"
          aria-label={t('finance.prev')}
          onClick={() => setMonth(shiftMonth(month, -1))}
        >
          ‹
        </BigButton>
        <h2 className="t-title">{monthLabel(month)}</h2>
        <BigButton
          variant="secondary"
          aria-label={t('finance.next')}
          disabled={month >= monthKey(today)}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          ›
        </BigButton>
      </div>
      {totals && (
        <dl className="flex flex-col gap-2 rounded-row bg-surface p-4">
          {(
            [
              ['income', totals.income ?? 0],
              ['expense', totals.expense ?? 0],
              ['net', (totals.income ?? 0) - (totals.expense ?? 0)],
            ] as const
          ).map(([key, value]) => (
            <div key={key} className="flex items-baseline justify-between gap-3">
              <dt className="t-body text-steel-text">{t(`finance.total.${key}`)}</dt>
              <dd className="t-title">{money(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      <nav className="flex flex-wrap gap-x-4">
        <Link to="/yem" className="t-body inline-flex min-h-touch items-center underline">
          {t('feed.title')}
        </Link>
        <Link to="/raporlar" className="t-body inline-flex min-h-touch items-center underline">
          {t('screens.reports')}
        </Link>
      </nav>

      {writable && !open && !pending && (
        <BigButton fullWidth onClick={() => setOpen(true)}>
          {t('finance.add')}
        </BigButton>
      )}
      {writable && open && !pending && (
        <section className="flex flex-col gap-3">
          <TransactionForm
            fields={fields}
            onChange={(patch) => setFields((f) => ({ ...f, ...patch }))}
            feeds={feeds}
          />
          <BigButton fullWidth disabled={!draft} onClick={() => setPending(draft)}>
            {t('finance.review')}
          </BigButton>
          <BigButton variant="text" onClick={() => setOpen(false)}>
            {t('settings.profile.cancel')}
          </BigButton>
        </section>
      )}
      {pending && (
        <section className="flex flex-col gap-3">
          <div className="rounded-row bg-surface p-4">
            <p className="t-title">{headline(pending)}</p>
            <p className="t-body">{detail(pending, feeds)}</p>
            <p className="t-meta text-steel-text">{dateLabel(pending.date, today)}</p>
          </div>
          <BigButton fullWidth onClick={() => save(pending)}>
            {t('sheet.confirm')}
          </BigButton>
          <BigButton variant="text" onClick={() => setPending(undefined)}>
            {t('finance.back')}
          </BigButton>
        </section>
      )}

      {page?.list.length === 0 && <p className="t-body">{t('finance.none')}</p>}
      <ul className="flex flex-col gap-2">
        {page?.list.map((tx) => (
          <li key={tx.id} className="flex flex-col gap-1 rounded-row bg-surface p-4">
            <span className={`t-title ${tx.voidedAt ? 'text-steel-text line-through' : ''}`}>
              {headline(tx)}
            </span>
            <span className="t-meta text-steel-text">
              {[dateLabel(tx.date, today), detail(tx, feeds), tx.voidedAt && t('price.voided')]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {writable && !tx.voidedAt && (
              <BigButton variant="text" onClick={() => cancel(tx)} className="-ml-6 self-start">
                {t(voiding === tx.id ? 'finance.void.confirm' : 'price.void')}
              </BigButton>
            )}
          </li>
        ))}
      </ul>
      {page?.next && (
        <BigButton variant="secondary" fullWidth onClick={() => void more().catch(fail)}>
          {t('finance.more')}
        </BigButton>
      )}
      <section className="flex flex-col gap-2">
        <h2 className="t-title">{t('finance.export')}</h2>
        {([1, 12] as const).map((months) => (
          <BigButton
            key={months}
            variant="secondary"
            fullWidth
            onClick={() => void download(months).catch(fail)}
          >
            {t(months === 1 ? 'finance.export.month' : 'finance.export.year')}
          </BigButton>
        ))}
      </section>
    </div>
  );
}

const csvLabels = () => ({
  headers: [
    t('finance.date'),
    t('finance.direction'),
    t('finance.categoryLabel'),
    t('finance.amount'),
    t('finance.liters'),
    t('finance.feedKg'),
    t('finance.counterparty'),
    t('finance.description'),
  ] as const,
  direction: (d: Transaction['direction']) => t(`finance.direction.${d}`),
  category: (c: Transaction['category']) => t(`finance.category.${c}`),
});
