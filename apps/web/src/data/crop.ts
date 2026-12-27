import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  where,
  type Firestore,
  type Query,
} from 'firebase/firestore';
import {
  DomainEventSchema,
  LeaseSchema,
  ParcelSchema,
  planParcelSave,
  SeasonSchema,
  TaskSchema,
  timestampIstanbul,
  TransactionSchema,
  type DomainEvent,
  type Lease,
  type Parcel,
  type Season,
  type Task,
  type Transaction,
} from '@suru/domain';
import { countReads } from '../firebase/readCounter';
import { applyOps } from './applyOps';

/** Bir aile işletmesindeki parsel sayısı bunun çok altındadır. */
const PAGE = 50;
const parcels = (db: Firestore, tenantId: string) => collection(db, `tenants/${tenantId}/parcels`);

export async function readParcels(db: Firestore, tenantId: string): Promise<Parcel[]> {
  const snap = await getDocs(query(parcels(db, tenantId), limit(PAGE)));
  if (!snap.metadata.fromCache) countReads(Math.max(1, snap.size), 'parcels');
  return snap.docs
    .flatMap((d) => {
      const parsed = ParcelSchema.safeParse(d.data());
      return parsed.success ? [parsed.data] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}

export const newParcelId = (db: Firestore, tenantId: string) => doc(parcels(db, tenantId)).id;

export function saveParcel(
  db: Firestore,
  tenantId: string,
  others: readonly Parcel[],
  input: Parcel,
) {
  const { parcel, ops } = planParcelSave(others, input, timestampIstanbul(new Date()));
  return { parcel, server: applyOps(db, tenantId, ops) };
}

const tenant = (db: Firestore, tenantId: string, name: string) =>
  collection(db, `tenants/${tenantId}/${name}`);

async function list<T>(
  q: Query,
  name: string,
  schema: { safeParse: (data: unknown) => { success: boolean; data?: T } },
): Promise<T[]> {
  const snap = await getDocs(q);
  if (!snap.metadata.fromCache) countReads(Math.max(1, snap.size), name);
  return snap.docs.flatMap((d) => {
    const parsed = schema.safeParse(d.data());
    return parsed.success ? [parsed.data!] : [];
  });
}

export const newCropId = (db: Firestore, tenantId: string, name: string) =>
  doc(tenant(db, tenantId, name)).id;

export const readSeasons = (db: Firestore, tenantId: string, parcelId?: string) =>
  list<Season>(
    query(
      tenant(db, tenantId, 'seasons'),
      ...(parcelId ? [where('parcelId', '==', parcelId)] : []),
      limit(PAGE),
    ),
    'seasons',
    SeasonSchema,
  );

/** Yalnızca finans yetkisi olan çağırır (kurallar da öyle). */
export const readLeases = (db: Firestore, tenantId: string) =>
  list<Lease>(query(tenant(db, tenantId, 'leases'), limit(PAGE)), 'leases', LeaseSchema);

export const readParcelTasks = (db: Firestore, tenantId: string, parcelId: string) =>
  list<Task>(
    query(tenant(db, tenantId, 'tasks'), where('parcelId', '==', parcelId), limit(200)),
    'tasks',
    TaskSchema,
  );

/** Parselin tarla işleri, yeniden eskiye; iptal edilenler hariç. */
export async function readParcelEvents(db: Firestore, tenantId: string, parcelId: string) {
  const events = await list<DomainEvent>(
    query(tenant(db, tenantId, 'events'), where('parcelId', '==', parcelId), limit(200)),
    'events',
    DomainEventSchema,
  );
  return events.filter((e) => !e.voidedAt).sort((a, b) => b.date.localeCompare(a.date));
}

export const readSeasonExpenses = (db: Firestore, tenantId: string, seasonId: string) =>
  list<Transaction>(
    query(tenant(db, tenantId, 'transactions'), where('seasonId', '==', seasonId), limit(100)),
    'transactions',
    TransactionSchema,
  );

export const readSeasonEvents = (db: Firestore, tenantId: string, seasonId: string) =>
  list<DomainEvent>(
    query(tenant(db, tenantId, 'events'), where('seasonId', '==', seasonId), limit(100)),
    'events',
    DomainEventSchema,
  );

export const readFeedExpenses = (db: Firestore, tenantId: string, feedItemId: string) =>
  list<Transaction>(
    query(tenant(db, tenantId, 'transactions'), where('feedItemId', '==', feedItemId), limit(50)),
    'transactions',
    TransactionSchema,
  );
