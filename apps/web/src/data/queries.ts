import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type Firestore,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { DomainEventSchema, type DomainEvent, type EventType } from '@suru/domain';
import { countReads } from '../firebase/readCounter';

export const PAGE_LIMIT_MAX = 50;

export interface Page<T> {
  items: T[];
  /** Sonraki sayfa için; son sayfada yok. */
  next?: QueryDocumentSnapshot;
}

async function eventPage(
  db: Firestore,
  tenantId: string,
  filter: QueryConstraint,
  size: number,
  after?: QueryDocumentSnapshot,
): Promise<Page<DomainEvent>> {
  const n = Math.min(Math.max(size, 1), PAGE_LIMIT_MAX);
  const snap = await getDocs(
    query(
      collection(db, `tenants/${tenantId}/events`),
      filter,
      orderBy('date', 'desc'),
      ...(after ? [startAfter(after)] : []),
      limit(n),
    ),
  );
  // Boş sorgu da bir okuma sayılır.
  if (!snap.metadata.fromCache) countReads(Math.max(snap.size, 1), 'events');
  const last = snap.docs.at(-1);
  return {
    items: snap.docs.map((d) => DomainEventSchema.parse(d.data()) as DomainEvent),
    ...(snap.size === n && last && { next: last }),
  };
}

export const animalEvents = (
  db: Firestore,
  tenantId: string,
  animalId: string,
  size = 20,
  after?: QueryDocumentSnapshot,
) => eventPage(db, tenantId, where('animalIds', 'array-contains', animalId), size, after);

export const eventsByType = (
  db: Firestore,
  tenantId: string,
  type: EventType,
  size = 20,
  after?: QueryDocumentSnapshot,
) => eventPage(db, tenantId, where('type', '==', type), size, after);
