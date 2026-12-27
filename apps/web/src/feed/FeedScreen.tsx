import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  can,
  FEED_GROUPS,
  FEED_KINDS,
  parseAmount,
  rationOn,
  stockOn,
  timestampIstanbul,
  todayIstanbul,
  withRation,
  type FeedItem,
} from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { countStock, newFeedId, readFeedItems, saveFeedItem } from '../data/feed';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { FeedCard } from './FeedCard';

/** Yem kalemleri: stok ve grup bazında günlük tüketim. Fiyat burada görünmez. */
export function FeedScreen() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const userId = useAuth((s) => s.user?.uid);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const today = todayIstanbul(new Date());
  const [list, setList] = useState<FeedItem[]>();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<FeedItem['kind']>('tmr');
  const [origin, setOrigin] = useState<FeedItem['origin']>('purchased');
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);

  useEffect(() => {
    if (tenantId) readFeedItems(db, tenantId).then(setList, fail);
  }, [tenantId, fail]);

  if (!tenantId || !userId || !role) return <Navigate to="/" replace />;
  const writable = can(role, 'feed.write');
  const replace = (feed: FeedItem) =>
    setList((l) => [...(l ?? []).filter((f) => f.id !== feed.id), feed].sort(byName));
  const duplicate = list?.some(
    (f) => f.name.toLocaleLowerCase('tr') === name.trim().toLocaleLowerCase('tr'),
  );

  const save = (feed: FeedItem) => {
    saveFeedItem(db, tenantId, feed).catch(fail);
    replace(feed);
  };

  const add = () => {
    const id = newFeedId(db, tenantId);
    save({ id, name: name.trim(), kind, origin, active: true, rations: [], purchases: {} });
    setName('');
    setAdding(false);
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('feed.title')} />
      {failed && (
        <p role="alert" className="t-body text-alarm">
          {t('param.error')}
        </p>
      )}
      {list?.length === 0 && <p className="t-body">{t('feed.none')}</p>}
      <ul className="flex flex-col gap-3">
        {list?.map((feed) => (
          <li key={feed.id}>
            <FeedCard
              feed={feed}
              stock={stockOn(feed, today)}
              daily={rationOn(feed, today)?.dailyKg ?? {}}
              writable={writable}
              today={today}
              onRation={(from, values) => {
                const daily = Object.fromEntries(
                  FEED_GROUPS.flatMap((g) => {
                    const kg = parseAmount(values[g] ?? '');
                    return kg ? [[g, kg]] : [];
                  }),
                );
                save(withRation(feed, from, daily));
              }}
              onCount={(kg) => {
                const by = { createdBy: userId, createdAt: timestampIstanbul(new Date()) };
                const { feed: next, server } = countStock(
                  db,
                  tenantId,
                  feed,
                  { date: today, kg },
                  by,
                );
                server.catch(fail);
                replace(next);
              }}
            />
          </li>
        ))}
      </ul>
      {writable && list && !adding && (
        <BigButton variant="secondary" fullWidth onClick={() => setAdding(true)}>
          {t('feed.add')}
        </BigButton>
      )}
      {adding && (
        <section className="flex flex-col gap-3">
          <TextField id="feed-name" label={t('feed.name')} value={name} onChange={setName} />
          <SelectField
            id="feed-kind"
            label={t('feed.kind')}
            value={kind}
            onChange={(v) => setKind(v as FeedItem['kind'])}
            options={FEED_KINDS.map((value) => ({ value, label: t(`feed.kind.${value}`) }))}
          />
          <SelectField
            id="feed-origin"
            label={t('feed.origin')}
            value={origin}
            onChange={(v) => setOrigin(v as FeedItem['origin'])}
            options={(['purchased', 'own'] as const).map((value) => ({
              value,
              label: t(`feed.origin.${value}`),
            }))}
          />
          <BigButton fullWidth disabled={!name.trim() || duplicate} onClick={add}>
            {t('feed.save')}
          </BigButton>
          <BigButton variant="text" onClick={() => setAdding(false)}>
            {t('settings.profile.cancel')}
          </BigButton>
        </section>
      )}
    </div>
  );
}

const byName = (a: FeedItem, b: FeedItem) => a.name.localeCompare(b.name, 'tr');
