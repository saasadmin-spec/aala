import { normalizeEarTag, type AliasIndex } from '../identity';

/** Modelin bir alanı ne kadar güvenle okuduğu. */
export type ReadConfidence = 'high' | 'low';

export type EarTagCheck =
  /** Bu küpe zaten kayıtlı: kart açılır, yeni hayvan oluşturulmaz. */
  | { kind: 'known'; earTag: string; animalId: string; lowConfidence: boolean }
  | { kind: 'new'; earTag: string; lowConfidence: boolean }
  /** TR + 12 hane değil: kullanıcı elle düzeltir. */
  | { kind: 'invalid'; raw: string };

/** Fotoğraftan okunan küpeyi deterministik olarak denetler (biçim ve kayıtlı mı). */
export function checkEarTag(raw: string, confidence: ReadConfidence, idx: AliasIndex): EarTagCheck {
  const earTag = normalizeEarTag(raw);
  if (earTag === null) return { kind: 'invalid', raw };
  const lowConfidence = confidence === 'low';
  const animalId = idx.byEarTag[earTag];
  return animalId === undefined
    ? { kind: 'new', earTag, lowConfidence }
    : { kind: 'known', earTag, animalId, lowConfidence };
}
