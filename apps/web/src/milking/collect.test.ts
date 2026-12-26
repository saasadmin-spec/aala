import { describe, expect, it } from 'vitest';
import type { VoiceAction, VoiceItem } from '@suru/ai';
import { assignUnmatched, collect, dropEntry, EMPTY_COLLECTED } from './collect';
import { MILKING_NOTES } from '@suru/ai';

const record = (
  measurements: { animalId: string; liters: number }[],
  unknown: { ref: string; liters?: number }[] = [],
): VoiceAction => ({
  kind: 'record',
  transcript: 'x',
  unsupported: [],
  items: [
    {
      draft: { type: 'milk_session', date: '2026-10-15', payload: { measurements } },
      unknown,
      invalid: [],
    } as unknown as VoiceItem,
  ],
});

describe('sağım parçaları', () => {
  it('parçalar birikir; aynı ineğin son değeri geçerli', () => {
    let s = collect(EMPTY_COLLECTED, [record([{ animalId: 'a', liters: 14 }])]);
    s = collect(s, [
      record([
        { animalId: 'a', liters: 15 },
        { animalId: 'b', liters: 9 },
      ]),
    ]);
    expect(s.measurements).toEqual([
      { animalId: 'a', liters: 15 },
      { animalId: 'b', liters: 9 },
    ]);
    expect(s.ignored).toEqual([]);
  });

  it('bulunamayan ad listelenir, seçilince ölçüme dönüşür ya da silinir', () => {
    const s = collect(EMPTY_COLLECTED, [
      record(
        [],
        [
          { ref: 'Sarı', liters: 12 },
          { ref: 'Karaca', liters: 8 },
        ],
      ),
    ]);
    expect(s.unmatched.map((u) => u.ref)).toEqual(['Sarı', 'Karaca']);
    const assigned = assignUnmatched(s, s.unmatched[0]!.id, 'a');
    expect(assigned.measurements).toEqual([{ animalId: 'a', liters: 12 }]);
    expect(dropEntry(assigned, assigned.unmatched[0]!.id).unmatched).toEqual([]);
    expect(assignUnmatched(assigned, 999, 'a')).toBe(assigned);
  });

  it('süt ölçümü olmayan ifade ayrı listelenir', () => {
    const s = collect(EMPTY_COLLECTED, [
      { kind: 'clarify', transcript: 'hangisi', question: '?', options: [] },
      { kind: 'not_understood' },
    ]);
    expect(s.ignored.map((i) => i.text)).toEqual(['hangisi', '']);
    expect(s.measurements).toEqual([]);
  });
});

it('sağım notları sunucuya kesilmeden gider (not başına 300 karakter)', () => {
  expect(MILKING_NOTES.every((n) => n.length <= 300)).toBe(true);
});
