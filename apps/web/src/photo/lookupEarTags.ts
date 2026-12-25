/**
 * Özet yalnızca son 4 haneyi tutar: eşleşen hayvanlar okunur, tam küpe onlarla karşılaştırılır.
 * Eşleşme yoksa okuma yapılmaz.
 */
export function lookupEarTags(
  tags: readonly string[],
  animals: ReadonlyMap<string, { id: string; tag?: string | undefined }>,
  earTags: (animalIds: string[]) => Promise<Record<string, string>>,
): Promise<Record<string, string>> {
  const shortTags = new Set(tags.map((tag) => tag.replace(/\D/g, '').slice(-4)));
  const ids = [...animals.values()].filter((a) => a.tag && shortTags.has(a.tag)).map((a) => a.id);
  return ids.length ? earTags(ids) : Promise.resolve({});
}
