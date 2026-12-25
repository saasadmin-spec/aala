import { describe, expect, it } from 'vitest';
import { correctedFields, planRawInput } from './rawInput';

const draft = { type: 'weight', date: '2026-10-15', animalIds: ['a'], payload: { kg: 500 } };

describe('rawInput', () => {
  it('değişen alanları bulur', () => {
    expect(correctedFields([draft], [draft])).toEqual([]);
    expect(correctedFields([draft], [{ ...draft, date: '2026-10-14', animalIds: ['b'] }])).toEqual([
      'animalIds',
      'date',
    ]);
    expect(correctedFields([draft], [])).toEqual(['rows']);
  });
  it('90 gün sonra dolacak tek yazma', () => {
    const op = planRawInput(
      'r1',
      { transcript: 't', toolCalls: [{ tool: 'undo_last', args: {} }] },
      { outcome: 'rejected' },
      { userId: 'u', today: '2026-10-15', now: '2026-10-15T09:00:00+03:00' },
    );
    expect(op).toMatchObject({
      path: 'rawInputs/r1',
      data: { outcome: 'rejected', expiresAt: '2027-01-13T09:00:00+03:00' },
    });
  });
});
