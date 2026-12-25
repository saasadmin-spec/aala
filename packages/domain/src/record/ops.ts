/**
 * Firestore'dan bağımsız yazma planı. Yollar kiracı köküne görelidir (`events/{id}`);
 * alan yolu dizi parçalarıdır. Web ve functions bunu tek batch'e çevirir.
 */
export type FieldWrite =
  | { field: readonly string[]; value: unknown }
  | { field: readonly string[]; remove: true }
  | { field: readonly string[]; increment: number };

export type WriteOp =
  | { op: 'set'; path: string; data: Record<string, unknown> }
  /** Var olan dokümanın yalnızca verilen alanları. */
  | { op: 'update'; path: string; fields: FieldWrite[] }
  /** Doküman yoksa oluşturur (aylık sayaçlar). */
  | { op: 'merge'; path: string; fields: FieldWrite[] };

export const SUMMARY_PATH = 'summary/current';

/** Özet yazımı: sürüm sunucuda artar, böylece çevrimdışı yazmalar da kuraldan geçer (K025). */
export function summaryOp(fields: FieldWrite[], now: string): WriteOp {
  return {
    op: 'update',
    path: SUMMARY_PATH,
    fields: [{ field: ['version'], increment: 1 }, { field: ['updatedAt'], value: now }, ...fields],
  };
}
