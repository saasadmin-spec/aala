import type { EquipmentType } from '@suru/domain';

/** Sesle eşleştirme için istemcinin verdiği ekipman özeti. */
export interface KnownEquipment {
  id: string;
  name: string;
  type: EquipmentType;
  aliases: readonly string[];
  plans: readonly { id: string; title: string }[];
}

/** Kullanıcının türe göre söyleyebileceği adlar (ekipmanın adı değiştirilmiş olsa da). */
const TYPE_WORDS: Record<EquipmentType, readonly string[]> = {
  milking_unit: ['sağım ünitesi', 'sağım makinesi'],
  milk_tank: ['süt tankı', 'soğutma tankı'],
  mixer_wagon: ['yem karma makinesi', 'karma makinesi', 'mikser'],
  tractor: ['traktör'],
  generator: ['jeneratör'],
  other: [],
};

const fold = (text: string) => text.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();

/** Ek almış söyleyiş de eşleşsin diye içerme aranır ("karma makinesinin"). */
const mentions = (said: string, word: string) => word !== '' && fold(said).includes(fold(word));

/** Söze uyan ekipmanlar. Ad ve takma ad, tür sözcüklerinden önce gelir. */
export function matchEquipment(ref: string, list: readonly KnownEquipment[]): string[] {
  const by = (words: (e: KnownEquipment) => readonly string[]) =>
    list.filter((e) => words(e).some((w) => mentions(ref, w))).map((e) => e.id);
  const own = by((e) => [e.name, ...e.aliases]);
  return own.length > 0 ? own : by((e) => TYPE_WORDS[e.type]);
}

export const isRepair = (said: string): boolean => /onar|tamir/.test(fold(said));

/** Söylenen bakım adı tek bir plana uyuyorsa o plan. */
export function matchPlan(ref: string, equipment: KnownEquipment): string | undefined {
  const hits = equipment.plans.filter((p) => mentions(ref, p.title) || mentions(p.title, ref));
  return hits.length === 1 ? hits[0]!.id : undefined;
}
