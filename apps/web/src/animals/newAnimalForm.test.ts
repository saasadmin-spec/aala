import { describe, expect, it } from 'vitest';
import { emptyAnimal, toNewAnimal } from './newAnimalForm';

const today = '2026-10-15';
const full = {
  ...emptyAnimal,
  earTag: 'TR34 0108 000101',
  name: 'Sarıkız',
  birthDate: '2021-04-12',
  lastCalving: '2026-01-01',
  lastInsemination: '2026-04-01',
  pregnant: true,
  checkDate: '2026-05-05',
};

describe('toNewAnimal', () => {
  it('küpeyi düzeltir, geçmiş kayıtları sırayla üretir', () => {
    const r = toNewAnimal(full, today);
    if ('error' in r) throw new Error(r.error);
    expect(r.identity).toMatchObject({ earTag: 'TR340108000101', shortTag: '0101' });
    expect(r.history.map((h) => h.type)).toEqual(['calving', 'insemination', 'pregnancy_check']);
  });
  it('erkekte üreme kaydı üretilmez', () => {
    const r = toNewAnimal({ ...full, sex: 'male' }, today);
    expect(r).toMatchObject({ history: [] });
  });
  it('hatalar', () => {
    expect(toNewAnimal(emptyAnimal, today)).toEqual({ error: 'identity' });
    expect(toNewAnimal({ ...full, earTag: '5' }, today)).toEqual({ error: 'earTag' });
    expect(toNewAnimal({ ...full, birthDate: '2027-01-01' }, today)).toEqual({ error: 'future' });
    expect(toNewAnimal({ ...full, lastInsemination: '' }, today)).toEqual({ error: 'checkDate' });
  });
});
