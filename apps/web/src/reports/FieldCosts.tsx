import { useEffect, useState } from 'react';
import { leaseShare, seasonCost, type Season, type SeasonCost } from '@suru/domain';
import { cropLabel } from '../crop/SeasonForm';
import {
  readFeedExpenses,
  readLeases,
  readParcels,
  readSeasonEvents,
  readSeasonExpenses,
  readSeasons,
} from '../data/crop';
import { money } from '../finance/money';
import { db } from '../firebase/client';
import { t } from '../i18n/t';

/** En yeni bu kadar sezon hesaplanır (okuma bütçesi). */
const SEASONS = 8;

interface Row {
  season: Season;
  parcel: string;
  cost: SeasonCost;
  /** Aynı yemin son satın alma kg fiyatı. */
  market?: number;
}

async function load(tenantId: string): Promise<Row[]> {
  const [parcels, seasons, leases] = await Promise.all([
    readParcels(db, tenantId),
    readSeasons(db, tenantId),
    readLeases(db, tenantId),
  ]);
  const newest = [...seasons].sort((a, b) => b.year - a.year).slice(0, SEASONS);
  return Promise.all(
    newest.map(async (season) => {
      const [events, expenses] = await Promise.all([
        readSeasonEvents(db, tenantId, season.id),
        readSeasonExpenses(db, tenantId, season.id),
      ]);
      const cost = seasonCost(
        season,
        events,
        expenses,
        leaseShare(season, leases, parcels, seasons),
      );
      const bought = cost.feedItemId
        ? (await readFeedExpenses(db, tenantId, cost.feedItemId))
            .filter((x) => x.feedKg && !x.voidedAt)
            .sort((a, b) => b.date.localeCompare(a.date))[0]
        : undefined;
      return {
        season,
        parcel: parcels.find((p) => p.id === season.parcelId)?.name ?? '',
        cost,
        ...(bought && { market: bought.amount / bought.feedKg! }),
      };
    }),
  );
}

export function FieldCosts({ tenantId }: { tenantId: string }) {
  const [rows, setRows] = useState<Row[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    load(tenantId).then(setRows, () => setFailed(true));
  }, [tenantId]);

  if (failed) return <p className="t-body">{t('param.error')}</p>;
  if (!rows) return <p className="t-body">{t('report.loading')}</p>;
  if (rows.length === 0) return <p className="t-body">{t('fieldcost.none')}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map(({ season, parcel, cost, market }) => (
        <li key={season.id} className="flex flex-col gap-1 rounded-row bg-surface p-4">
          <h2 className="t-title">
            {parcel} · {cropLabel(season.crop)} {season.year}
          </h2>
          <p className="t-body">
            {t('fieldcost.total', { total: money(cost.total), rent: money(cost.rent) })}
          </p>
          <p className="t-body">{t('fieldcost.perDecare', { value: money(cost.costPerDecare) })}</p>
          {cost.kgPerDecare !== undefined && (
            <p className="t-body">
              {t('fieldcost.yield', {
                kg: cost.harvestKg.toLocaleString('tr-TR'),
                perDecare: cost.kgPerDecare.toLocaleString('tr-TR'),
              })}
            </p>
          )}
          {cost.costPerKg !== undefined && (
            <p className="t-title">{t('fieldcost.perKg', { value: money(cost.costPerKg, 2) })}</p>
          )}
          {cost.costPerKg !== undefined && market !== undefined && (
            <p className="t-body">{t('fieldcost.market', { value: money(market, 2) })}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
