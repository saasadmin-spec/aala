/**
 * Firestore doküman boyutu tahmini (bayt). Kurallar (Firestore belgeleri): doküman adı + 32 bayt (+16 ad ek yükü);
 * alan adı: UTF-8 uzunluğu + 1; metin: UTF-8 uzunluğu + 1; sayı: 8; mantıksal/null: 1; harita: alanların toplamı; dizi: değerlerin toplamı.
 * Özet dokümanı 1 MiB sınırının altında ve hayvan başına ≤ 400 bayt tutulur (CLAUDE.md).
 */
const encoder = new TextEncoder();

function valueSize(value: unknown): number {
  if (value === null || value === undefined) return 1;
  switch (typeof value) {
    case 'string':
      return encoder.encode(value).length + 1;
    case 'number':
      return 8;
    case 'boolean':
      return 1;
    case 'object': {
      if (Array.isArray(value)) return value.reduce<number>((sum, v) => sum + valueSize(v), 0);
      let sum = 0;
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (v === undefined) continue;
        sum += encoder.encode(k).length + 1 + valueSize(v);
      }
      return sum;
    }
    default:
      throw new Error(`Desteklenmeyen değer türü: ${typeof value}`);
  }
}

/** `docPath`: ör. 'tenants/t1/summary/current' (yol bileşenleri boyuta girer). */
export function estimateDocSize(
  data: Record<string, unknown>,
  docPath = 'tenants/t/summary/current',
): number {
  const pathSize = docPath
    .split('/')
    .reduce((sum, part) => sum + encoder.encode(part).length + 1, 0);
  return pathSize + 16 + 32 + valueSize(data);
}

/** Bir değerin (örn. özetteki `animals` dizisi) tahmini boyutu. */
export function estimateValueSize(value: unknown): number {
  return valueSize(value);
}

export const FIRESTORE_DOC_LIMIT_BYTES = 1_048_576;
/** CLAUDE.md: hayvan başına hedef. */
export const SUMMARY_BYTES_PER_ANIMAL_TARGET = 400;
/** Faz 02 kabul ölçütü: 300 hayvanlık özet. */
export const SUMMARY_300_ANIMALS_LIMIT_BYTES = 150 * 1024;
