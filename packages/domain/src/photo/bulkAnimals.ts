import { normalizeEarTag } from '../identity';
import { createAnimal } from '../record/createAnimal';
import { summaryOp, type FieldWrite, type WriteOp } from '../record/ops';
import type { PlanClock } from '../record/replanAnimal';
import { AnimalIdentitySchema, type AnimalIdentity } from '../schemas/animal';

/** Küpeden okunamadığı için kullanıcının seçtiği grup. */
export const BULK_GROUPS = ['milking', 'dry', 'heifer', 'calf', 'male'] as const;
export type BulkGroup = (typeof BULK_GROUPS)[number];

/** Tek batch'e sığan üst sınır (hayvan başına birkaç yazma; Firestore sınırı 500). */
export const BULK_LIMIT = 100;

export interface BulkRow {
  id: string;
  earTag: string;
  name?: string;
  group: BulkGroup;
  /** Yalnızca buzağıda zorunlu: tarih olmadan buzağı düveden ayırt edilemez. */
  birthDate?: string;
}

export type BulkRowError = 'earTag' | 'duplicate' | 'birthDate';

export type BulkRowsResult =
  | { ok: true; animals: AnimalIdentity[] }
  | { ok: false; errors: { id: string; error: BulkRowError }[] };

/**
 * Toplu kurulum satırları → hayvan kimlikleri. `knownEarTags` kayıtlı küpelerdir.
 * Sağmal/kuru için doğum tarihi bilinmez: olay uydurulmaz, `priorLactations: 1` yazılır (en az bir).
 */
export function toBulkAnimals(
  rows: readonly BulkRow[],
  knownEarTags: Readonly<Record<string, string>>,
  today: string,
): BulkRowsResult {
  const errors: { id: string; error: BulkRowError }[] = [];
  const animals: AnimalIdentity[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const fail = (error: BulkRowError) => errors.push({ id: row.id, error });
    const earTag = normalizeEarTag(row.earTag);
    if (earTag === null) {
      fail('earTag');
      continue;
    }
    if (knownEarTags[earTag] !== undefined || seen.has(earTag)) {
      fail('duplicate');
      continue;
    }
    seen.add(earTag);
    if (
      (row.group === 'calf' && !row.birthDate) ||
      (row.birthDate !== undefined && row.birthDate > today)
    ) {
      fail('birthDate');
      continue;
    }
    const name = row.name?.trim();
    animals.push(
      AnimalIdentitySchema.parse({
        id: row.id,
        earTag,
        shortTag: earTag.slice(-4),
        ...(name && { name }),
        aliases: [],
        sex: row.group === 'male' ? 'male' : 'female',
        ...(row.birthDate && { birthDate: row.birthDate }),
        ...((row.group === 'milking' || row.group === 'dry') && { priorLactations: 1 }),
        ...(row.group === 'dry' && { priorDry: true }),
        active: true,
      }),
    );
  }
  return errors.length ? { ok: false, errors } : { ok: true, animals };
}

/** Tüm hayvanlar, görevleri ve özet tek batch'te; özet bir kez yazılır (saf). */
export function planBulkAnimals(animals: readonly AnimalIdentity[], clock: PlanClock): WriteOp[] {
  if (animals.length === 0 || animals.length > BULK_LIMIT)
    throw new Error(`Toplu ekleme 1–${BULK_LIMIT} hayvan olmalı`);
  const ops: WriteOp[] = [];
  const summary: FieldWrite[] = [];
  for (const animal of animals) {
    const created = createAnimal(animal, clock);
    ops.push(...created.ops);
    summary.push(...created.summary);
  }
  return [...ops, summaryOp(summary, clock.now)];
}
