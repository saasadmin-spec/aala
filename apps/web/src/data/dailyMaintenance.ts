import {
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  writeBatch,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  animalFromDoc,
  planMaintenance,
  SummarySchema,
  TaskSchema,
  timestampIstanbul,
  todayIstanbul,
  type AnimalRecord,
  type Task,
  type WriteOp,
} from '@suru/domain';
import { countReads, countWrites } from '../firebase/readCounter';
import { applyOps } from './applyOps';
import { readDoc, readSettings } from './reads';

const PAGE = 100;
/** Tek batch sınırı 500; görev yazmaları için pay bırakılır. */
const BATCH_OPS = 400;
const CLEANUP_LIMIT = 50;

export interface MaintenanceDeps {
  db: Firestore;
  tenantId: string;
  /** Olay yazamayan rol (advisor) yalnızca önbelleği ısıtır. */
  canWrite: boolean;
  now?: () => Date;
  /** Parametre değişince: bugün bakım yapılmış olsa da görevleri yeniden hesapla. */
  force?: boolean;
}

/** Aktif hayvanların tümü. Sunucudan gelmediyse `complete: false` (eksik liste üzerinden yazılmaz). */
async function readHerd(db: Firestore, tenantId: string) {
  const records: AnimalRecord[] = [];
  let after: QueryDocumentSnapshot | undefined;
  for (;;) {
    const snap = await getDocs(
      query(
        collection(db, `tenants/${tenantId}/animals`),
        where('active', '==', true),
        orderBy(documentId()),
        ...(after ? [startAfter(after)] : []),
        limit(PAGE),
      ),
    );
    if (snap.metadata.fromCache) return { records, complete: false };
    countReads(Math.max(snap.size, 1), 'animals');
    records.push(...snap.docs.map((d) => animalFromDoc(d.data())));
    after = snap.docs.at(-1);
    if (snap.size < PAGE) return { records, complete: true };
  }
}

async function readOtherTasks(db: Firestore, tenantId: string): Promise<Task[]> {
  const snap = await getDocs(
    query(
      collection(db, `tenants/${tenantId}/tasks`),
      where('status', 'in', ['open', 'snoozed']),
      limit(PAGE),
    ),
  );
  countReads(Math.max(snap.size, 1), 'tasks');
  return snap.docs.flatMap((d) => {
    const parsed = TaskSchema.safeParse(d.data());
    return parsed.success && parsed.data.animalId === undefined ? [parsed.data] : [];
  });
}

/** Süresi dolan ses/foto girdilerini siler (90 gün; `expiresAt` yazan Faz 06'dır). */
async function cleanupRawInputs(db: Firestore, tenantId: string, nowStamp: string) {
  const snap = await getDocs(
    query(
      collection(db, `tenants/${tenantId}/rawInputs`),
      where('expiresAt', '<=', nowStamp),
      limit(CLEANUP_LIMIT),
    ),
  );
  if (!snap.metadata.fromCache) countReads(Math.max(snap.size, 1), 'rawInputs');
  if (snap.empty) return;
  const batch = writeBatch(db);
  for (const d of snap.docs) batch.delete(d.ref);
  countWrites(snap.size, 'rawInputs');
  await batch.commit();
}

/**
 * Günün ilk açılışında bir kez: hayvan önbelleğini ısıtır; o gün henüz yapılmadıysa zamana bağlı
 * görevleri üretir ve özeti uzlaştırır (K025). `false`: çevrimdışı, sonra tekrar denenmeli.
 */
export async function runDailyMaintenance({
  db,
  tenantId,
  canWrite,
  now = () => new Date(),
  force = false,
}: MaintenanceDeps): Promise<boolean> {
  const at = now();
  const today = todayIstanbul(at);
  const herd = await readHerd(db, tenantId);
  if (!herd.complete) return false;
  if (!canWrite) return true;

  const raw = await readDoc(db, `tenants/${tenantId}/summary/current`);
  const parsed = SummarySchema.safeParse(raw);
  const summary = parsed.success ? parsed.data : undefined;
  if (force || summary?.maintainedOn !== today) {
    const ops = planMaintenance({
      settings: await readSettings(db, tenantId),
      today,
      now: timestampIstanbul(at),
      animals: herd.records,
      summary,
      ...(!summary && { otherTasks: await readOtherTasks(db, tenantId) }),
    });
    // Özet en sonda: yarıda kalırsa `maintainedOn` yazılmaz ve bakım tekrarlanır.
    for (let i = 0; i < ops.length; i += BATCH_OPS) {
      const chunk: WriteOp[] = ops.slice(i, i + BATCH_OPS);
      await applyOps(db, tenantId, chunk);
    }
  }
  await cleanupRawInputs(db, tenantId, timestampIstanbul(at));
  return true;
}
