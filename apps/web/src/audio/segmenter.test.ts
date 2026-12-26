import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SEGMENTER as O,
  startSegmenter,
  stepSegmenter,
  type SegmentAction,
} from './segmenter';

const STEP = 50;

/** [süre ms, seviye] dilimlerini çalıştırır; parça bitişlerini zamanıyla döndürür. */
function run(parts: [number, number][]) {
  let state = startSegmenter(0);
  let now = 0;
  const actions: [number, SegmentAction][] = [];
  for (const [ms, level] of parts)
    for (let t = 0; t < ms; t += STEP) {
      now += STEP;
      const r = stepSegmenter(state, level, now, O);
      state = r.state;
      if (r.action !== 'none') actions.push([now, r.action]);
    }
  return { actions, state };
}
const kinds = (parts: [number, number][]) => run(parts).actions.map((a) => a[1]);

describe('sessizlikte bölme', () => {
  it('konuşma + sessizlik bir parça üretir', () => {
    expect(
      kinds([
        [1000, 0.05],
        [1500, 0.4],
        [1200, 0.05],
      ]),
    ).toEqual(['keep']);
  });

  it('iki ifade arasındaki sessizlik iki parça üretir; kısa duraklama bölmez', () => {
    expect(
      kinds([
        [500, 0.05],
        [800, 0.4],
        [1200, 0.05],
        [800, 0.4],
        [1200, 0.05],
      ]),
    ).toEqual(['keep', 'keep']);
    expect(
      kinds([
        [500, 0.05],
        [800, 0.4],
        [600, 0.05],
        [800, 0.4],
        [1200, 0.05],
      ]),
    ).toEqual(['keep']);
  });

  it('kısa takırtı atılır, uzun sessizlikte kayıt yenilenir', () => {
    expect(
      kinds([
        [500, 0.05],
        [150, 0.5],
        [1200, 0.05],
      ]),
    ).toEqual(['drop']);
    expect(kinds([[O.idleRestartMs, 0.05]])).toEqual(['drop']);
  });

  it('sürekli pompa sesi konuşma sayılmaz; üstündeki konuşma sayılır', () => {
    expect(kinds([[5000, 0.3]])).toEqual([]);
    expect(
      kinds([
        [3000, 0.3],
        [1000, 0.55],
        [1200, 0.3],
      ]),
    ).toEqual(['keep']);
  });

  it('sonradan açılan gürültüye uyum sağlar', () => {
    const { actions } = run([
      [2000, 0.05],
      [60_000, 0.3],
    ]);
    const last = actions.filter((a) => a[1] === 'keep').at(-1);
    expect(last?.[0] ?? 0).toBeLessThan(2000 + O.maxSegmentMs * 2);
  });

  it('bitmeyen konuşma üst sınırda kesilir', () => {
    let level = 0;
    const parts: [number, number][] = [[500, 0.05]];
    for (let i = 0; i < 60; i++) parts.push([300, (level = level ? 0 : 0.6) || 0.05]);
    expect(run(parts).actions[0]?.[1]).toBe('keep');
  });
});
