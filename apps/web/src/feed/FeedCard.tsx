import { useState } from 'react';
import {
  FEED_GROUPS,
  parseAmount,
  type FeedGroup,
  type FeedItem,
  type ISODate,
  type Stock,
} from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';
import { dateLabel } from '../today/dates';

interface Props {
  feed: FeedItem;
  stock: Stock | undefined;
  daily: Partial<Record<FeedGroup, number>>;
  writable: boolean;
  today: ISODate;
  onRation: (from: ISODate, values: Partial<Record<FeedGroup, string>>) => void;
  onCount: (kg: number) => void;
}

const kg = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });

export function FeedCard({ feed, stock, daily, writable, today, onRation, onCount }: Props) {
  const [from, setFrom] = useState<string>(today);
  const [mode, setMode] = useState<'view' | 'ration' | 'count'>('view');
  const [values, setValues] = useState<Partial<Record<FeedGroup, string>>>({});
  const [counted, setCounted] = useState('');
  const used = FEED_GROUPS.filter((g) => daily[g]);
  // Sayımda 0 geçerlidir (yem bitti).
  const countKg = counted.trim() === '0' ? 0 : parseAmount(counted);

  const editRation = () => {
    setValues(Object.fromEntries(used.map((g) => [g, String(daily[g]).replace('.', ',')])));
    setFrom(today);
    setMode('ration');
  };
  const summary = (values: Partial<Record<FeedGroup, number>>) =>
    FEED_GROUPS.filter((g) => values[g])
      .map((g) => `${t(`feed.group.${g}`)} ${kg(values[g]!)} kg`)
      .join(' · ') || t('feed.ration.zero');

  return (
    <article className="flex flex-col gap-2 rounded-row bg-surface p-4">
      <h2 className="t-title">{feed.name}</h2>
      <p className="t-body">
        {stock
          ? [
              t('feed.stock', { kg: kg(stock.kg) }),
              stock.daysLeft !== undefined && t('feed.daysLeft', { n: stock.daysLeft }),
            ]
              .filter(Boolean)
              .join(' · ')
          : t('feed.stock.unknown')}
      </p>
      {feed.rations.length === 0 ? (
        <p className="t-meta text-steel-text">{t('feed.ration.none')}</p>
      ) : (
        <ul className="t-meta text-steel-text">
          {[...feed.rations].reverse().map((r) => (
            <li key={r.from}>
              {summary(r.dailyKg)} · {t('price.since', { date: dateLabel(r.from, today) })}
            </li>
          ))}
        </ul>
      )}
      {writable && mode === 'view' && (
        <div className="flex flex-wrap gap-2">
          <BigButton variant="secondary" onClick={editRation}>
            {t('feed.ration.edit')}
          </BigButton>
          <BigButton variant="secondary" onClick={() => setMode('count')}>
            {t('feed.count')}
          </BigButton>
        </div>
      )}
      {mode === 'ration' && (
        <div className="flex flex-col gap-3">
          <p className="t-meta text-steel-text">{t('feed.ration.hint')}</p>
          <TextField
            id={`${feed.id}-from`}
            type="date"
            max={today}
            label={t('feed.ration.from')}
            value={from}
            onChange={setFrom}
          />
          {FEED_GROUPS.map((g) => (
            <TextField
              key={g}
              id={`${feed.id}-${g}`}
              label={t('feed.ration.group', { group: t(`feed.group.${g}`) })}
              inputMode="decimal"
              value={values[g] ?? ''}
              onChange={(v) => setValues((old) => ({ ...old, [g]: v }))}
            />
          ))}
          <BigButton
            fullWidth
            disabled={!from || from > today}
            onClick={() => {
              onRation(from, values);
              setMode('view');
            }}
          >
            {t('feed.save')}
          </BigButton>
        </div>
      )}
      {mode === 'count' && (
        <div className="flex flex-col gap-3">
          <TextField
            id={`${feed.id}-count`}
            label={t('feed.count.kg')}
            inputMode="decimal"
            value={counted}
            onChange={setCounted}
          />
          <BigButton
            fullWidth
            disabled={countKg === undefined}
            onClick={() => {
              onCount(countKg!);
              setCounted('');
              setMode('view');
            }}
          >
            {t('feed.save')}
          </BigButton>
        </div>
      )}
      {mode !== 'view' && (
        <BigButton variant="text" onClick={() => setMode('view')}>
          {t('settings.profile.cancel')}
        </BigButton>
      )}
    </article>
  );
}
