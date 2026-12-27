import { useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import {
  can,
  emptyTransaction,
  harvestBlockedUntil,
  leaseShare,
  planFieldVoid,
  planLeasePayment,
  planLeaseSave,
  planSeasonClose,
  planSeasonSave,
  seasonCost,
  timestampIstanbul,
  todayIstanbul,
  toTransaction,
  type Parcel,
  type Role,
} from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { applyOps } from '../data/applyOps';
import { newCropId, readSeasonExpenses, saveParcel } from '../data/crop';
import { useModules } from '../data/useModules';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { dateLabel } from '../today/dates';
import { LeaseSection } from './LeaseSection';
import { ParcelForm } from './ParcelForm';
import { LazyMap } from './LazyMap';
import { saveFieldRecord } from './save';
import { SeasonCard } from './SeasonCard';
import { SeasonForm } from './SeasonForm';
import { useParcel } from './useParcel';

export function ParcelScreen() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const userId = useAuth((s) => s.user?.uid);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const modules = useModules();
  const { parcelId } = useParams();
  if (!tenantId || !userId || !role || !parcelId || modules?.crop === false)
    return <Navigate to="/" replace />;
  if (!modules) return null;
  return (
    <Detail key={parcelId} tenantId={tenantId} userId={userId} role={role} parcelId={parcelId} />
  );
}

interface DetailProps {
  tenantId: string;
  userId: string;
  role: Role;
  parcelId: string;
}

function Detail({ tenantId, userId, role, parcelId }: DetailProps) {
  const { data, failed, run } = useParcel(tenantId, parcelId, role);
  const fresh = (useLocation().state as { parcel?: Parcel } | null)?.parcel;
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState<string>();
  const today = todayIstanbul(new Date());
  const manage = can(role, 'parcel.write');
  const parcel = data?.parcels.find((p) => p.id === parcelId) ?? fresh;
  const now = () => timestampIstanbul(new Date());

  if (!data || !parcel)
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
        <ScreenHeader title={t('parcel.title')} />
        {(failed || data) && <p className="t-body">{t('parcel.missing')}</p>}
      </div>
    );

  const seasons = data.seasons
    .filter((s) => s.parcelId === parcel.id)
    .sort((a, b) => b.year - a.year || b.id.localeCompare(a.id));
  const blocked = harvestBlockedUntil(data.events, today);
  const tasksOf = (match: (key: string) => boolean) => data.tasks.filter((x) => match(x.dedupeKey));

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={parcel.name} />
      {failed && (
        <p role="alert" className="t-body text-alarm">
          {t('param.error')}
        </p>
      )}
      <p className="t-meta text-steel-text">
        {t('parcel.decare', { n: parcel.areaDecare.toLocaleString('tr-TR') })} ·{' '}
        {t(`parcel.ownership.${parcel.ownership}`)}
      </p>
      {blocked && (
        <p role="alert" className="t-title rounded-row bg-surface p-4 text-alarm">
          {t('field.blocked', { date: dateLabel(blocked, today) })}
        </p>
      )}
      {editing ? (
        <ParcelForm
          id={parcel.id}
          parcel={parcel}
          onCancel={() => setEditing(false)}
          onSave={(next) => {
            run(saveParcel(db, tenantId, data.parcels, next).server);
            setEditing(false);
          }}
        />
      ) : (
        <>
          {parcel.boundary && <LazyMap points={parcel.boundary} label={t('parcel.map')} />}
          {manage && (
            <BigButton variant="text" onClick={() => setEditing(true)}>
              {t('parcel.edit')}
            </BigButton>
          )}
        </>
      )}

      <section className="flex flex-col gap-3" aria-label={t('season.title')}>
        <h2 className="t-title">{t('season.title')}</h2>
        {seasons.map((season) => (
          <SeasonCard
            key={season.id}
            season={season}
            events={data.events}
            feeds={data.feeds}
            today={today}
            writable={can(role, 'event.write') && role !== 'vet'}
            manage={manage}
            money={can(role, 'finance.write')}
            onRecord={(input) =>
              run(
                saveFieldRecord(
                  db,
                  tenantId,
                  { parcel, season, tasks: data.tasks, userId, manage },
                  input,
                ),
              )
            }
            onVoid={(event) => {
              // Bağlı gider: aynı anda, aynı açıklamayla yazılan kayıt.
              const voided = { voidedBy: userId, voidedAt: now() };
              const expense = can(role, 'finance.write')
                ? readSeasonExpenses(db, tenantId, season.id).then((list) =>
                    list.find((x) => x.createdAt === event.createdAt && !x.voidedAt),
                  )
                : Promise.resolve(undefined);
              void expense.then((x) =>
                run(applyOps(db, tenantId, planFieldVoid(event, x, data.tasks, voided))),
              );
            }}
            onSave={(next) =>
              run(
                applyOps(
                  db,
                  tenantId,
                  planSeasonSave(next, parcel.name, data.tasks, today, now()).ops,
                ),
              )
            }
            onClose={() => {
              const expenses = can(role, 'finance.read')
                ? readSeasonExpenses(db, tenantId, season.id)
                : Promise.resolve([]);
              void expenses.then((list) => {
                const rent = leaseShare(season, data.leases, data.parcels, data.seasons);
                const cost = seasonCost(season, data.events, list, rent);
                const feed = data.feeds.find((f) => f.id === cost.feedItemId);
                const plan = planSeasonClose(season, cost, feed, {
                  priceId: newCropId(db, tenantId, 'prices'),
                  createdBy: userId,
                  createdAt: now(),
                });
                const tasks = planSeasonSave(plan.season, parcel.name, data.tasks, today, now());
                run(
                  applyOps(db, tenantId, [
                    ...tasks.ops,
                    ...plan.ops.filter((op) => op.path.startsWith('prices/')),
                  ]),
                );
              });
            }}
          />
        ))}
        {manage && !adding && (
          <BigButton
            variant="secondary"
            fullWidth
            onClick={() => setAdding(newCropId(db, tenantId, 'seasons'))}
          >
            {t('season.add')}
          </BigButton>
        )}
        {adding && (
          <SeasonForm
            id={adding}
            parcel={parcel}
            previous={data.seasons}
            today={today}
            onCancel={() => setAdding(undefined)}
            onSave={(season) => {
              run(
                applyOps(
                  db,
                  tenantId,
                  planSeasonSave(season, parcel.name, data.tasks, today, now()).ops,
                ),
              );
              setAdding(undefined);
            }}
          />
        )}
      </section>

      {can(role, 'finance.read') && (
        <LeaseSection
          parcel={parcel}
          leases={data.leases}
          today={today}
          writable={manage}
          newId={() => newCropId(db, tenantId, 'leases')}
          onSave={(lease) =>
            run(
              applyOps(
                db,
                tenantId,
                planLeaseSave(
                  lease,
                  parcel.name,
                  tasksOf((k) => k.startsWith(`R-LEASE-01:${lease.id}:`)),
                  now(),
                ).ops,
              ),
            )
          }
          onPay={(lease, index) => {
            const payment = toTransaction(
              {
                ...emptyTransaction(today),
                category: 'rent',
                amount: String(lease.payments[index]!.amount).replace('.', ','),
                counterparty: lease.lessor,
                description: parcel.name,
              },
              {
                id: newCropId(db, tenantId, 'transactions'),
                createdBy: userId,
                createdAt: now(),
                source: 'manual',
              },
            );
            if (!payment) return;
            const plan = planLeasePayment(
              lease,
              index,
              payment,
              parcel.name,
              tasksOf((k) => k.startsWith(`R-LEASE-01:${lease.id}:`)),
              now(),
            );
            run(applyOps(db, tenantId, plan.ops));
          }}
        />
      )}
    </div>
  );
}
