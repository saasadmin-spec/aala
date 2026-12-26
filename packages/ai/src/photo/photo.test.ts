import { describe, expect, it } from 'vitest';
import { withDate } from '../actions';
import { PhotoRequestSchema } from '../api';
import { toPhotoAction } from './actions';
import { scorePhoto } from './score';
import { PHOTO_KINDS, PHOTO_TOOLS, photoDeclarations, type PhotoCall } from './tools';

const animals = [{ id: 'a1', tag: '0001', name: 'Sarıkız' }];
const act = (tool: PhotoCall['tool'], args: Record<string, unknown>) =>
  toPhotoAction([{ tool, args }], animals);

describe('fotoğraf araçları', () => {
  it('her tür için bildirim var; sağlık aracında alan yok', () => {
    const declared = photoDeclarations();
    const names = declared.map((d) => d.name);
    for (const kind of PHOTO_KINDS) expect(names).toContain(PHOTO_TOOLS[kind]);
    const health = declared.find((d) => d.name === 'health_photo')!.parameters;
    expect((health as { properties?: object }).properties ?? {}).toEqual({});
  });
  it('sağlık çıktısına sızan yorum atılır', () => {
    expect(act('health_photo', { diagnosis: 'mastitis' })).toEqual({ kind: 'health' });
  });
});

describe('toPhotoAction', () => {
  it('küpe ve söylenen ad', () => {
    expect(
      act('read_ear_tag', { earTag: 'TR 34 1', confidence: 'low', spokenName: ' Pamuk ' }),
    ).toEqual({ kind: 'ear_tag', earTag: 'TR 34 1', confidence: 'low', name: 'Pamuk' });
  });
  it('faturada geçersiz tarih ve toplamı aşan KDV atılıp işaretlenir', () => {
    const r = act('read_invoice', {
      supplier: '',
      date: '12.03',
      total: 100,
      vat: 500,
      lines: [{ name: 'Yem', quantity: 0, amount: 100 }],
    });
    expect(r).toEqual({
      kind: 'draft',
      draft: { kind: 'invoice', total: 100, lines: [{ name: 'Yem', amount: 100 }] },
      lowConfidence: ['date', 'vat'],
    });
  });
  it('boş plaka okunamadı sayılır', () => {
    expect(act('read_equipment_plate', { brand: '' })).toEqual({ kind: 'unreadable' });
  });
  it('defter: tarihsiz satır geçersiz kalır, desteklenmeyen tür sayılır', () => {
    const event = (type: string, date?: string) => ({
      event: { type, animalRefs: ['Sarıkız'], payload: {}, ...(date && { date }) },
      confidence: 'high',
    });
    const r = act('read_notebook', {
      rows: [event('heat_observed', '2026-03-01'), event('insemination'), event('breakdown')],
    });
    if (r.kind !== 'notebook') throw new Error(r.kind);
    expect(r.unsupported).toEqual(['breakdown']);
    expect(withDate(r.rows[1]!, '2026-03-02').invalid).toEqual([]);
    expect(r.rows[0]).toMatchObject({ invalid: [], draft: { source: 'photo' } });
    expect(r.rows[1]!.invalid).toContain('date');
  });
  it('araç yoksa ya da argüman bozuksa okunamadı', () => {
    expect(toPhotoAction([], animals)).toEqual({ kind: 'unreadable' });
    expect(act('read_ear_tag', {})).toEqual({ kind: 'unreadable' });
  });
});

describe('PhotoRequestSchema', () => {
  const base = {
    tenantId: 't1',
    recordedOn: '2026-03-01',
    image: { mimeType: 'image/jpeg', dataBase64: 'AA' },
    animals: [],
  };
  it('görsel türünü ve fazladan alanı denetler', () => {
    expect(PhotoRequestSchema.safeParse(base).success).toBe(true);
    expect(PhotoRequestSchema.safeParse({ ...base, extra: 1 }).success).toBe(false);
    expect(
      PhotoRequestSchema.safeParse({ ...base, image: { mimeType: 'image/png', dataBase64: 'A' } })
        .success,
    ).toBe(false);
  });
});

describe('scorePhoto', () => {
  const call: PhotoCall = { tool: 'read_ear_tag', args: { earTag: 'TR 340000000001' } };
  it('küpeyi biçimden bağımsız karşılaştırır; yanlış araç sıfır alan', () => {
    const expected = { earTag: 'TR340000000001' };
    expect(scorePhoto(call, 'read_ear_tag', expected)).toMatchObject({ tool: true, matched: 1 });
    expect(scorePhoto(call, 'read_invoice', expected)).toMatchObject({ tool: false, matched: 0 });
    expect(scorePhoto(undefined, 'read_ear_tag', expected).matched).toBe(0);
  });
});
