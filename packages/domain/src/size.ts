/**
 * Firestore doküman boyutu tahmini (bayt). Kurallar (Firestore belgeleri): doküman adı + 32 bayt (+16 ad ek yükü);
 * alan adı: UTF-8 uzunluğu + 1; metin: UTF-8 uzunluğu + 1; sayı: 8; mantıksal/null: 1; harita: alanların toplamı; dizi: değerlerin toplamı.
 * Özet dokümanı 1 MiB sınırının altında ve hayvan başına ≤ 400 bayt tutulur (CLAUDE.md).
 */
/** UTF-8 bayt uzunluğu (ortam bağımsız; `TextEncoder`'a bağlı değil). */
function utf8Length(str: string): number {
  let bytes = 0;
  for (const ch of str) {
    const cp = ch.codePointAt(0) ?? 0;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return bytes;
}

function valueSize(value: unknown): number {
  if (value === null || value === undefined) return 1;
  switch (typeof value) {
    case 'string':
      return utf8Length(value) + 1;
    case 'number':
      return 8;
    case 'boolean':
      return 1;
    case 'object': {
      if (Array.isArray(value)) return value.reduce<number>((sum, v) => sum + valueSize(v), 0);
      let sum = 0;
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (v === undefined) continue;
        sum += utf8Length(k) + 1 + valueSize(v);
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
  const pathSize = docPath.split('/').reduce((sum, part) => sum + utf8Length(part) + 1, 0);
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
