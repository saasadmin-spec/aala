/**
 * Sürekli dinlemede sessizlikte bölme (Faz 08): saf durum makinesi. Gürültü tabanı ortama uyum
 * sağlar (sağım pompası gibi sürekli sesler eşiğin altında kalır); konuşma tabanın `margin` üstüdür.
 */
export interface SegmenterOptions {
  /** Konuşma sayılması için gürültü tabanının üstüne gereken fark (0–1). */
  margin: number;
  /** Bu kadar sessizlik ifadeyi bitirir. */
  silenceMs: number;
  /** Bundan kısa sesler (takırtı, çarpma) atılır. */
  minSpeechMs: number;
  /** Tek ifadenin üst sınırı. */
  maxSegmentMs: number;
  /** Konuşma yokken kayıt bu aralıkla yenilenir. */
  idleRestartMs: number;
}

export const DEFAULT_SEGMENTER: SegmenterOptions = {
  margin: 0.08,
  silenceMs: 900,
  minSpeechMs: 300,
  maxSegmentMs: 15_000,
  idleRestartMs: 8_000,
};

export interface SegmenterState {
  floor: number | null;
  startedAt: number;
  lastAt: number;
  /** Bu parçada konuşma sayılan toplam süre. */
  speechMs: number;
  lastSpeechAt: number | null;
}

/** `keep`: parça bitti, yorumlanacak. `drop`: sessizlik ya da kısa ses, at. */
export type SegmentAction = 'none' | 'keep' | 'drop';

export const startSegmenter = (now: number, floor: number | null = null): SegmenterState => ({
  floor,
  startedAt: now,
  lastAt: now,
  speechMs: 0,
  lastSpeechAt: null,
});

export const thresholdOf = (state: SegmenterState, options: SegmenterOptions): number =>
  (state.floor ?? 0) + options.margin;

/** Taban sessizliğe hızlı iner, yükselen ortam sesine yavaş uyar. */
function adaptFloor(floor: number | null, level: number, dt: number): number {
  if (floor === null) return level;
  const tau = level < floor ? 200 : 6_000;
  return floor + (level - floor) * Math.min(1, dt / tau);
}

export function stepSegmenter(
  state: SegmenterState,
  level: number,
  now: number,
  options: SegmenterOptions,
): { state: SegmenterState; action: SegmentAction } {
  const dt = Math.max(0, now - state.lastAt);
  const speaking = state.floor !== null && level > state.floor + options.margin;
  const next: SegmenterState = {
    ...state,
    floor: adaptFloor(state.floor, level, dt),
    lastAt: now,
    speechMs: state.speechMs + (speaking ? dt : 0),
    lastSpeechAt: speaking ? now : state.lastSpeechAt,
  };
  const age = now - next.startedAt;
  const finish = (action: SegmentAction) => ({
    state: startSegmenter(now, next.floor),
    action,
  });
  const spoken = () => (next.speechMs >= options.minSpeechMs ? 'keep' : 'drop');

  if (next.lastSpeechAt === null)
    return age >= options.idleRestartMs ? finish('drop') : { state: next, action: 'none' };
  if (now - next.lastSpeechAt >= options.silenceMs || age >= options.maxSegmentMs)
    return finish(spoken());
  return { state: next, action: 'none' };
}
