/**
 * Hayvan kimliği yardımcıları: takma ad normalizasyonu, takma ad dizini, küpe ve kısa küpe.
 * Saf fonksiyonlardır; ses akışının (Faz 06) `animalRefs → animalId` eşlemesi buradaki kurallara dayanır.
 * Türkçe ek soyma burada yoktur; model adları eksiz verir (prompt kuralı 3).
 */
import { EarTagSchema } from './schemas/primitives';

/** Türkçe küçük harf (İ → i, I → ı), sonra Unicode'a bağlı ek çevirmeden önce. */
function turkishLower(input: string): string {
  return input.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
}

/**
 * Takma ad anahtarı: Türkçe küçük harf, aksan/Türkçe harf katlama (ğ→g, ş→s, ç→c, ö→o, ü→u, ı→i),
 * boşluk ve noktalama temizliği. "SARIKIZ", "sarıkız" ve "Sarı kız" aynı anahtara iner.
 * Boş anahtar (yalnızca noktalama) '' döner.
 */
export function normalizeAlias(input: string): string {
  return turkishLower(input)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]/g, '');
}

/** Küpenin son 4 hanesi (günlük kullanılan kısa numara). */
export function deriveShortTag(earTag: string): string {
  return earTag.slice(-4);
}

/**
 * Kullanıcı girdisini TÜRKVET küpesine çevirir: 'TR' + 12 hane. Boşluk, tire ve nokta temizlenir;
 * 'TR' yoksa ve tam 12 hane varsa eklenir. Geçersizse null.
 */
export function normalizeEarTag(input: string): string | null {
  const cleaned = input.replace(/[\s.\-_]/g, '').toUpperCase();
  const candidate = /^\d{12}$/.test(cleaned) ? `TR${cleaned}` : cleaned;
  return EarTagSchema.safeParse(candidate).success ? candidate : null;
}

export interface AliasSource {
  id: string;
  name?: string | undefined;
  aliases: readonly string[];
  earTag?: string | undefined;
  active: boolean;
}

export interface AliasIndex {
  /** Anahtar → hayvan kimliği; yalnızca çakışmasız anahtarlar (summary.aliasIndex). */
  index: Record<string, string>;
  /** Birden fazla hayvana giden anahtarlar → hayvan kimlikleri (ses akışı `clarify` için). */
  collisions: Record<string, string[]>;
  /** Kısa küpe (4 hane) → hayvan kimlikleri; birden fazlaysa belirsiz. */
  byShortTag: Record<string, string[]>;
  /** Tam küpe → hayvan kimliği. */
  byEarTag: Record<string, string>;
}

/** Pasif (satılan/ölen) hayvanlar dizine girmez. Aynı hayvanın tekrarlayan takma adı çakışma sayılmaz. */
export function buildAliasIndex(animals: readonly AliasSource[]): AliasIndex {
  const owners = new Map<string, Set<string>>();
  const byShortTag: Record<string, string[]> = {};
  const byEarTag: Record<string, string> = {};

  for (const animal of animals) {
    if (!animal.active) continue;
    for (const label of [animal.name, ...animal.aliases]) {
      if (label === undefined) continue;
      const key = normalizeAlias(label);
      if (key === '') continue;
      const set = owners.get(key) ?? new Set<string>();
      set.add(animal.id);
      owners.set(key, set);
    }
    if (animal.earTag === undefined) continue;
    (byShortTag[deriveShortTag(animal.earTag)] ??= []).push(animal.id);
    byEarTag[animal.earTag] = animal.id;
  }

  const index: Record<string, string> = {};
  const collisions: Record<string, string[]> = {};
  for (const [key, ids] of owners) {
    const list = [...ids];
    if (list.length === 1 && list[0] !== undefined) index[key] = list[0];
    else collisions[key] = list.sort();
  }
  return { index, collisions, byShortTag, byEarTag };
}

export type AnimalRefResolution =
  | { kind: 'match'; animalId: string }
  | { kind: 'ambiguous'; animalIds: string[] }
  | { kind: 'none' };

/**
 * Serbest metin referansı ("Sarıkız", "312", "TR…") deterministik olarak hayvana eşler.
 * Yalnızca rakamlardan oluşan referans küpe olarak aranır (en çok 4 hane = kısa küpe, soldan sıfırla tamamlanır;
 * 12 hane = tam küpe); diğerleri takma ad anahtarıdır. Model asla `animalId` uydurmaz; eşleşme yoksa `none`.
 */
export function resolveAnimalRef(ref: string, idx: AliasIndex): AnimalRefResolution {
  const trimmed = ref.trim();
  if (/^\d+$/.test(trimmed)) {
    if (trimmed.length <= 4) {
      const ids = idx.byShortTag[trimmed.padStart(4, '0')] ?? [];
      return fromIds(ids);
    }
    const tag = normalizeEarTag(trimmed);
    const id = tag === null ? undefined : idx.byEarTag[tag];
    return id === undefined ? { kind: 'none' } : { kind: 'match', animalId: id };
  }
  const tag = normalizeEarTag(trimmed);
  if (tag !== null) {
    const id = idx.byEarTag[tag];
    return id === undefined ? { kind: 'none' } : { kind: 'match', animalId: id };
  }
  const key = normalizeAlias(trimmed);
  if (key === '') return { kind: 'none' };
  const collision = idx.collisions[key];
  if (collision) return { kind: 'ambiguous', animalIds: collision };
  const id = idx.index[key];
  return id === undefined ? { kind: 'none' } : { kind: 'match', animalId: id };
}

function fromIds(ids: readonly string[]): AnimalRefResolution {
  if (ids.length === 0) return { kind: 'none' };
  if (ids.length === 1 && ids[0] !== undefined) return { kind: 'match', animalId: ids[0] };
  return { kind: 'ambiguous', animalIds: [...ids].sort() };
}

/** İki anahtar arasında en çok bir harf ekleme, silme ya da değiştirme var mı? */
function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const rest = (s: string, skip: number) => s.slice(i + skip);
  if (a.length === b.length) return rest(a, 1) === rest(b, 1);
  return a.length > b.length ? rest(a, 1) === rest(b, 0) : rest(a, 0) === rest(b, 1);
}

/** Kısa adlarda tek harflik fark başka bir ad olabilir; benzer arama bu uzunluktan itibaren. */
const MIN_FUZZY_KEY = 4;

/**
 * Tam eşleşme yoksa benzer adlı hayvanlar. Yalnızca öneridir: kullanıcıya sorulur, kendiliğinden
 * eşlenmez (yanlış hayvana kayıt, kayıt yapamamaktan kötüdür).
 */
export function suggestAnimals(ref: string, idx: AliasIndex): string[] {
  const key = normalizeAlias(ref);
  if (key.length < MIN_FUZZY_KEY || /^\d+$/.test(key)) return [];
  const ids = new Set<string>();
  for (const [k, id] of Object.entries(idx.index)) if (withinOneEdit(key, k)) ids.add(id);
  for (const [k, list] of Object.entries(idx.collisions))
    if (withinOneEdit(key, k)) for (const id of list) ids.add(id);
  return [...ids].sort();
}
