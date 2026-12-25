/** Görev kimliği dedupeKey'den türetilir: aynı görev iki kez yazılırsa aynı doküman üzerine yazılır. */
export function taskIdFor(dedupeKey: string): string {
  return dedupeKey.replace(/[^A-Za-z0-9_-]/g, '_');
}
