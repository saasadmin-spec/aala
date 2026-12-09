/**
 * Geliştirme modunda Firestore okuma/yazma sayacı (CLAUDE.md: günlük hedef ≤400 okuma, ≤80 yazma).
 * Sayaç bellekte tutulur ve yalnızca dev modunda aktiftir; iş verisi saklamaz.
 */
type Listener = (counts: Counts) => void;
export interface Counts {
  reads: number;
  writes: number;
}

const counts: Counts = { reads: 0, writes: 0 };
const listeners = new Set<Listener>();
const enabled = import.meta.env.DEV;

function notify() {
  for (const l of listeners) l({ ...counts });
}

export function countReads(n: number, label = 'sorgu'): void {
  if (!enabled || n <= 0) return;
  counts.reads += n;
  console.debug(`[readCounter] +${n} okuma (${label}) toplam=${counts.reads}`);
  notify();
}

export function countWrites(n: number, label = 'yazma'): void {
  if (!enabled || n <= 0) return;
  counts.writes += n;
  console.debug(`[readCounter] +${n} yazma (${label}) toplam=${counts.writes}`);
  notify();
}

export function getCounts(): Counts {
  return { ...counts };
}

export function resetCounts(): void {
  counts.reads = 0;
  counts.writes = 0;
  notify();
}

export function subscribeCounts(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
