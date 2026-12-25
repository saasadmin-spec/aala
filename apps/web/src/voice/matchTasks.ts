import { normalizeAlias } from '@suru/domain';

/**
 * "Pamuk'un kuruya ayırma işi yapıldı" → olası görevler. Ortak sözcük sayısı en yüksek olanlar;
 * seçim her zaman kullanıcınındır.
 */
export function matchTasks<T extends { label: string }>(ref: string, tasks: readonly T[]): T[] {
  const spoken = ref.split(/[\s'’]+/).map(normalizeAlias);
  const scored = tasks.map((task) => {
    const words = task.label
      .split(/[\s'’():]+/)
      .map(normalizeAlias)
      .filter((w) => w.length >= 3);
    // Türkçe ekler yüzünden ön ek karşılaştırılır ("kuruya" / "kuru").
    const hits = words.filter((w) =>
      spoken.some((s) => s.length >= 3 && (s.startsWith(w) || w.startsWith(s))),
    );
    return { task, score: hits.length };
  });
  const best = Math.max(0, ...scored.map((s) => s.score));
  return best === 0 ? [] : scored.filter((s) => s.score === best).map((s) => s.task);
}
