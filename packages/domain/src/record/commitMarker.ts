import type { WriteOp } from './ops';

/** Batch'in sunucuya yazıldığını kanıtlayan doküman (K028). */
export interface CommitMarker {
  path: string;
  /** Verilmezse dokümanın var olması yeter. */
  fields?: Record<string, unknown>;
}

const isEvent = (op: WriteOp) => op.path.startsWith('events/');

/**
 * Batch atomiktir: kanıt dokümanı sunucudaysa hepsi yazılmıştır. Yeni olayın kimliği rastgele
 * olduğundan varlığı yeter; yalnız iptal içeren batch'te iptal alanları bizimkiyle eşleşmelidir.
 * Olay içermeyen batch'in ikinci kopyasını kurallar reddetmez; kanıtı yoktur.
 */
export function commitMarker(ops: readonly WriteOp[]): CommitMarker | undefined {
  const created = ops.find((op) => op.op === 'set' && isEvent(op));
  if (created) return { path: created.path };
  for (const op of ops) {
    if (op.op !== 'update' || !isEvent(op)) continue;
    const fields = op.fields.flatMap((f) => ('value' in f ? [[f.field.join('.'), f.value]] : []));
    return { path: op.path, fields: Object.fromEntries(fields) };
  }
  return undefined;
}
