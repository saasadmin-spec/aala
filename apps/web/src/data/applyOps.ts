import {
  deleteField,
  doc,
  FieldPath,
  getDocFromServer,
  increment,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { commitMarker, type FieldWrite, type WriteOp } from '@suru/domain';
import { countReads, countWrites } from '../firebase/readCounter';
import { confirmApplied } from './confirmApplied';

const valueOf = (f: FieldWrite) =>
  'remove' in f ? deleteField() : 'increment' in f ? increment(f.increment) : f.value;

/**
 * Domain yazma planını tek batch'e çevirir (CLAUDE.md: bir kayıt = tek writeBatch).
 * Dönen promise sunucu onayında çözülür; çevrimdışıyken beklemede kalır, arayüz onu beklememeli.
 * Onay kaybolursa SDK batch'i yineler ve kurallar kopyayı reddeder; bu yüzden ret, sunucuda
 * doğrulanmadan hata sayılmaz (K028).
 */
export function applyOps(db: Firestore, tenantId: string, ops: readonly WriteOp[]): Promise<void> {
  const batch = writeBatch(db);
  for (const op of ops) {
    const ref = doc(db, `tenants/${tenantId}/${op.path}`);
    if (op.op === 'set') {
      batch.set(ref, op.data);
    } else if (op.op === 'merge') {
      batch.set(ref, Object.fromEntries(op.fields.map((f) => [f.field.join('.'), valueOf(f)])), {
        merge: true,
      });
    } else {
      const [first, ...rest] = op.fields;
      if (!first) continue;
      batch.update(
        ref,
        new FieldPath(...first.field),
        valueOf(first),
        ...rest.flatMap((f) => [new FieldPath(...f.field), valueOf(f)]),
      );
    }
  }
  countWrites(ops.length, ops.map((o) => o.path.split('/')[0]).join(','));
  return batch.commit().catch(async (error: unknown) => {
    const marker = commitMarker(ops);
    const denied = (error as { code?: string }).code === 'permission-denied';
    if (!denied || !marker) throw error;
    const applied = await confirmApplied(marker, async (path) => {
      const snap = await getDocFromServer(doc(db, `tenants/${tenantId}/${path}`));
      countReads(1, 'events');
      return snap.data();
    });
    if (!applied) throw error;
  });
}
