import { describe, expect, it } from 'vitest';
import { emptyRecord, FORM_EVENT_TYPES, toDraft } from './formDraft';

const base = {
  ...emptyRecord('2026-10-15'),
  animalId: 'a1',
  complaint: 'topallık',
  kg: '540,5',
  text: 'not',
  group: 'Sağmal',
};

describe('toDraft', () => {
  it('her form türü geçerli taslak üretir', () => {
    for (const type of FORM_EVENT_TYPES)
      expect(toDraft({ ...base, type }), type).toHaveProperty('draft');
  });
  it('eksik ve hatalı alanlar', () => {
    expect(toDraft({ ...base, animalId: '' })).toEqual({ error: 'animal' });
    expect(toDraft({ ...base, type: 'note', text: ' ' })).toEqual({ error: 'required' });
    expect(toDraft({ ...base, type: 'weight', kg: 'abc' })).toEqual({ error: 'required' });
    expect(toDraft({ ...base, type: 'calving', calfTag: '12' })).toEqual({ error: 'earTag' });
    expect(toDraft({ ...base, type: 'treatment', milkUntil: '2026-10-01' })).toEqual({
      error: 'withdrawal',
    });
  });
});
