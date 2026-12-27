import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
  type Firestore,
} from 'firebase/firestore';
import {
  animalFromDoc,
  equipmentFromDoc,
  type EquipmentRecord,
  resolveSettings,
  TaskSchema,
  type AnimalRecord,
  type Meter,
  type DomainEvent,
  DomainEventSchema,
  type Settings,
  type Task,
} from '@suru/domain';
import { countReads } from '../firebase/readCounter';

/**
 * Tek doküman okuması. Çevrimdışıyken yerel önbellekten gelir; önbellekte yoksa `undefined`.
 */
export async function readDoc(
  db: Firestore,
  path: string,
): Promise<Record<string, unknown> | undefined> {
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.metadata.fromCache) countReads(1, path.split('/').at(-2));
    return snap.data();
  } catch (e) {
    if ((e as { code?: string }).code === 'unavailable') return undefined;
    throw e;
  }
}

export async function readAnimal(
  db: Firestore,
  tenantId: string,
  animalId: string,
): Promise<AnimalRecord | undefined> {
  const data = await readDoc(db, `tenants/${tenantId}/animals/${animalId}`);
  if (!data) return undefined;
  return animalFromDoc(data);
}

export async function readEquipment(
  db: Firestore,
  tenantId: string,
  equipmentId: string,
): Promise<EquipmentRecord | undefined> {
  const data = await readDoc(db, `tenants/${tenantId}/equipment/${equipmentId}`);
  return data ? equipmentFromDoc(data) : undefined;
}

export async function readEvent(
  db: Firestore,
  tenantId: string,
  eventId: string,
): Promise<DomainEvent | undefined> {
  const data = await readDoc(db, `tenants/${tenantId}/events/${eventId}`);
  return data ? (DomainEventSchema.parse(data) as DomainEvent) : undefined;
}

/** Bir günün olayları (en çok 50). Çevrimdışıyken yalnızca önbellektekiler. */
export async function readDayEvents(
  db: Firestore,
  tenantId: string,
  date: string,
): Promise<DomainEvent[]> {
  const snap = await getDocs(
    query(collection(db, `tenants/${tenantId}/events`), where('date', '==', date), limit(50)),
  );
  if (!snap.metadata.fromCache) countReads(Math.max(1, snap.size), 'events');
  return snap.docs.map((d) => DomainEventSchema.parse(d.data()) as DomainEvent);
}

export async function readTask(
  db: Firestore,
  tenantId: string,
  taskId: string,
): Promise<Task | undefined> {
  const data = await readDoc(db, `tenants/${tenantId}/tasks/${taskId}`);
  return data ? TaskSchema.parse(data) : undefined;
}

/** Ayarlar ve (mekanik ölçer seçiliyse) dönüşüm katsayıları; tek doküman okuması. */
export async function readTenantSettings(
  db: Firestore,
  tenantId: string,
): Promise<{ settings: Settings; meter: Meter | undefined }> {
  const data = await readDoc(db, `tenants/${tenantId}`);
  const settings = resolveSettings((data?.settings ?? {}) as Partial<Settings>);
  const profile = data?.profile as { milkMeasurement?: string } | undefined;
  const meter =
    profile?.milkMeasurement === 'mechanical_meter'
      ? { overReadPct: settings.meterOverReadPct, densityKgPerL: settings.milkDensityKgPerL }
      : undefined;
  return { settings, meter };
}

export const readSettings = async (db: Firestore, tenantId: string): Promise<Settings> =>
  (await readTenantSettings(db, tenantId)).settings;
