import { describe, expect, it } from 'vitest';
import type { Parcel, Season } from '../schemas/business';
import { matchParcel, openSeason, spokenToFieldInput } from './proposals';

const p = (id: string, name: string, aliases: string[] = []): Parcel => ({
  id,
  name,
  aliases,
  areaDecare: 10,
  ownership: 'owned',
  active: true,
});
const parcels = [p('a', 'Kuzey'), p('b', 'Dere kenarı', ['Dere']), p('c', 'Kuzey yol üstü')];

describe('matchParcel', () => {
  it('ad, takma ad, "tarla" eki ve büyük İ', () => {
    expect(matchParcel(parcels, 'Kuzey tarladaki')?.id).toBe('a');
    expect(matchParcel(parcels, 'dere kenarına')?.id).toBe('b');
    expect(matchParcel(parcels, 'DERE')?.id).toBe('b');
  });
  it('belirsiz ya da bilinmeyen: eşleşme yok', () => {
    expect(matchParcel(parcels, 'Mısır tarlası')).toBeUndefined();
    expect(matchParcel(parcels, '')).toBeUndefined();
    expect(matchParcel([p('x', 'Alt'), p('y', 'Alt')], 'alt')).toBeUndefined();
  });
});

describe('spokenToFieldInput ve openSeason', () => {
  it('gelecek tarih bugüne çekilir, sayılar Türkçe ondalıkla', () => {
    const input = spokenToFieldInput(
      { action: 'harvest', parcel: 'a', date: '2027-01-01', quantity: 2.5 },
      '2026-05-10',
    );
    expect(input).toMatchObject({ date: '2026-05-10', quantity: '2,5', unit: 'ton' });
  });
  it('kapalı sezon açık sayılmaz', () => {
    const s = (id: string, year: number, status: Season['status']): Season => ({
      id,
      parcelId: 'a',
      year,
      crop: 'wheat',
      areaDecare: 10,
      status,
    });
    expect(openSeason([s('1', 2026, 'closed'), s('2', 2025, 'active')], 'a')?.id).toBe('2');
  });
});
