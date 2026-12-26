import { normalizeEarTag } from '@suru/domain';
import type { PhotoCall, PhotoToolName } from './tools';

const same = (key: string, got: unknown, want: string | number) => {
  if (key === 'earTag') return normalizeEarTag(String(got)) === normalizeEarTag(String(want));
  if (typeof want === 'number') return Number(got) === want;
  return (
    String(got ?? '')
      .trim()
      .toLocaleLowerCase('tr') === want.trim().toLocaleLowerCase('tr')
  );
};

/** Beklenen her alan ayrı sayılır; yanlış araçta hiçbir alan doğru değildir. */
export function scorePhoto(
  call: PhotoCall | undefined,
  tool: PhotoToolName,
  expected: Record<string, string | number>,
) {
  const hit = call?.tool === tool;
  const entries = Object.entries(expected);
  return {
    tool: hit,
    fields: entries.length,
    matched: hit ? entries.filter(([k, v]) => same(k, call.args[k], v)).length : 0,
  };
}
