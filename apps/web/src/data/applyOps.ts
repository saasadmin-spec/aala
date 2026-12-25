import {
  deleteField,
  doc,
  FieldPath,
  increment,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { FieldWrite, WriteOp } from '@suru/domain';
import { countWrites } from '../firebase/readCounter';

const valueOf = (f: FieldWrite) =>
  'remove' in f ? deleteField() : 'increment' in f ? increment(f.increment) : f.value;

/**
 * Domain yazma planını tek batch'e çevirir (CLAUDE.md: bir kayıt = tek writeBatch).
 * Dönen promise sunucu onayında çözülür; çevrimdışıyken beklemede kalır, arayüz onu beklememeli.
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
  return batch.commit();
}
