/** Rapor okumaları: tek seferlik, sınırlı sorgular; canlı dinleyici yok. */
import {
  collection,
  doc,
  documentId,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
  type Firestore,
  type QueryConstraint,
} from 'firebase/firestore';
import {
  addDays,
  animalFromDoc,
  DomainEventSchema,
  KPI_EVENT_HISTORY_DAYS,
  KPI_MILK_WINDOW_DAYS,
  timestampIstanbul,
  type Animal,
  type DomainEvent,
  type EventType,
  type ISODate,
  type Summary,
} from '@suru/domain';
import { countReads } from '../firebase/readCounter';

const ANIMAL_LIMIT = 300;
const EVENT_LIMIT = 500;

async function read(db: Firestore, path: string, ...constraints: QueryConstraint[]) {
  const snap = await getDocs(query(collection(db, path), ...constraints));
  const name = path.split('/').at(-1);
  if (!snap.metadata.fromCache) countReads(Math.max(1, snap.size), name);
  return snap;
}

export async function readActiveAnimals(db: Firestore, tenantId: string): Promise<Animal[]> {
  const snap = await read(
    db,
    `tenants/${tenantId}/animals`,
    where('active', '==', true),
    limit(ANIMAL_LIMIT),
  );
  return snap.docs.map((d) => animalFromDoc(d.data()).animal);
}

async function eventsSince(
  db: Firestore,
  tenantId: string,
  types: EventType[],
  since: ISODate,
): Promise<{ events: DomainEvent[]; fromCache: boolean }> {
  const snap = await read(
    db,
    `tenants/${tenantId}/events`,
    where('type', 'in', types),
    where('date', '>=', since),
    orderBy('date', 'desc'),
    limit(EVENT_LIMIT),
  );
  return {
    events: snap.docs.map((d) => DomainEventSchema.parse(d.data()) as DomainEvent),
    fromCache: snap.metadata.fromCache,
  };
}

/** KPI girdisi: üreme olayları iki yıl, süt olayları son 30 gün. */
export async function readKpiEvents(db: Firestore, tenantId: string, today: ISODate) {
  const [repro, milk] = await Promise.all([
    eventsSince(
      db,
      tenantId,
      ['calving', 'insemination', 'natural_service', 'pregnancy_check', 'abortion'],
      addDays(today, -KPI_EVENT_HISTORY_DAYS),
    ),
    eventsSince(
      db,
      tenantId,
      ['milk_session', 'herd_milk_total'],
      addDays(today, 1 - KPI_MILK_WINDOW_DAYS),
    ),
  ]);
  return {
    events: [...repro.events, ...milk.events],
    fromCache: repro.fromCache || milk.fromCache,
  };
}

export interface MonthStats {
  month: string;
  herdMilkLiters?: number;
  milkLiters?: number;
}

export async function readStats(
  db: Firestore,
  tenantId: string,
  months: readonly string[],
): Promise<MonthStats[]> {
  if (!months.length) return [];
  const snap = await read(
    db,
    `tenants/${tenantId}/stats`,
    where(documentId(), '>=', months[0]),
    where(documentId(), '<=', months.at(-1)),
    limit(24),
  );
  const found = new Map(snap.docs.map((d) => [d.id, d.data() as Omit<MonthStats, 'month'>]));
  return months.map((month) => ({ month, ...found.get(month) }));
}

/** Günün KPI'larını özete yazar; aynı gün başka cihaz yeniden okumaz. Sunucu beklenmez. */
export function saveKpi(db: Firestore, tenantId: string, kpi: NonNullable<Summary['kpi']>): void {
  updateDoc(doc(db, `tenants/${tenantId}/summary/current`), {
    kpi,
    version: increment(1),
    updatedAt: timestampIstanbul(new Date()),
  }).catch(() => {
    // Yazma yetkisi olmayan rol: değer yalnızca ekranda gösterilir.
  });
}

/** Dönemdeki tank kayıtları, gün → litre (iptaller dışarıda). */
export async function readTankDays(
  db: Firestore,
  tenantId: string,
  from: ISODate,
  to: ISODate,
): Promise<Record<string, number>> {
  const snap = await read(
    db,
    `tenants/${tenantId}/events`,
    where('type', '==', 'herd_milk_total'),
    where('date', '>=', from),
    where('date', '<=', to),
    orderBy('date', 'desc'),
    limit(EVENT_LIMIT),
  );
  const days: Record<string, number> = {};
  for (const d of snap.docs) {
    const event = DomainEventSchema.parse(d.data()) as DomainEvent;
    if (event.voidedAt || event.type !== 'herd_milk_total') continue;
    const { liters } = event.payload as { liters: number };
    days[event.date] = (days[event.date] ?? 0) + liters;
  }
  return days;
}
