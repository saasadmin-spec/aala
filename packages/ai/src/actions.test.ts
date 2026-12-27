import { describe, expect, it } from 'vitest';
import { applyCorrection, assignAnimal, toActions, type VoiceAction } from './actions';

const today = '2026-10-15';
const herd = [
  { id: 'a', tag: '0101', name: 'Sarıkız', aliases: ['Sarı'] },
  { id: 'b', tag: '0147', name: 'Benekli' },
  { id: 'c', tag: '0415', name: 'Fındık', aliases: ['Sarı'] },
];
const record = (...events: object[]) =>
  toActions(
    [{ tool: 'record_events', args: { transcript: 't', events } }],
    herd,
    today,
  )[0] as Extract<VoiceAction, { kind: 'record' }>;
const event = (type: string, animalRefs: string[], payload: object = {}) => ({
  type,
  animalRefs,
  date: today,
  payload,
});

describe('toActions', () => {
  it('ad, küpe ve fazla alanlar: yalnızca türün alanları kalır', () => {
    const r = record(event('heat_observed', ['Sarıkız', '147'], { kg: 5 }));
    expect(r.items[0]).toEqual({
      draft: {
        type: 'heat_observed',
        date: today,
        animalIds: ['a', 'b'],
        source: 'voice',
        payload: {},
      },
      unknown: [],
      invalid: [],
    });
  });
  it('belirsiz ve benzer ad kendiliğinden eşlenmez', () => {
    expect(record(event('dry_off', ['Sarı'])).items[0]!.unknown).toEqual([
      { ref: 'Sarı', candidates: ['a', 'c'] },
    ]);
    const near = record(event('dry_off', ['Benekl'])).items[0]!;
    expect(near.unknown).toEqual([{ ref: 'Benekl', candidates: ['b'] }]);
    expect(near.draft.animalIds).toBeUndefined();
    expect(near.invalid).toEqual([]);
  });
  it('seçilen hayvan taslağa ve sağım ölçümüne eklenir', () => {
    const item = record(
      event('milk_session', [], { measurements: [{ animalRef: 'Sarı', liters: 9 }] }),
    ).items[0]!;
    const done = assignAnimal(item, 'c');
    expect(done.unknown).toEqual([]);
    expect(done.invalid).toEqual([]);
    expect(done.draft).toMatchObject({
      animalIds: ['c'],
      payload: { measurements: [{ animalId: 'c', liters: 9 }] },
    });
  });
  it('sağım ölçümü, doğum buzağısı ve tedavi varsayılanı', () => {
    const milk = record(
      event('milk_session', [], {
        measurements: [
          { animalRef: 'Sarıkız', liters: 14 },
          { animalRef: '147', liters: 11.5 },
        ],
      }),
    ).items[0]!;
    expect(milk.draft.animalIds).toEqual(['a', 'b']);
    expect(milk.invalid).toEqual([]);
    const born = record(event('calving', ['Benekli'], { calves: [{ sex: 'female' }] })).items[0]!;
    expect(born.invalid).toEqual([]);
    expect(born.draft.payload).toMatchObject({ calves: [{ tempId: `tmp-b-${today}-0` }] });
    const sick = record(event('treatment', ['101'], { complaint: 'topallık' })).items[0]!;
    expect(sick.draft.payload).toEqual({ complaint: 'topallık', byVet: false });
  });
  it('eksik alan ve desteklenmeyen tür', () => {
    const r = record(event('weight', ['101']), event('feed_stock_count', [], { item: 'x' }));
    expect(r.items).toHaveLength(1);
    expect(r.items[0]!.invalid).toEqual(['payload.kg']);
    expect(r.unsupported).toEqual(['feed_stock_count']);
  });
  it('diğer araçlar ve bozuk çıktı', () => {
    const run = (tool: never, args: object) =>
      toActions([{ tool, args: { ...args } }], herd, today);
    expect(run('undo_last' as never, { transcript: 't' })).toEqual([
      { kind: 'undo', transcript: 't' },
    ]);
    expect(run('show_animal' as never, { transcript: 't', animalRef: '415' })[0]).toMatchObject({
      animalIds: ['c'],
    });
    expect(run('record_events' as never, { events: [] })).toEqual([{ kind: 'not_understood' }]);
    expect(toActions([], herd, today)).toEqual([{ kind: 'not_understood' }]);
  });
});

describe('applyCorrection', () => {
  const items = record(event('weight', ['Sarıkız'], { kg: 500 })).items;
  const fix = (field: string, newValue: string) =>
    applyCorrection(items, { field, newValue }, herd, today);
  it('hayvan, tarih ve sayı düzeltilir', () => {
    expect(fix('animal', 'Benekli')![0]!.draft.animalIds).toEqual(['b']);
    expect(fix('tarih', '2026-10-14')![0]!.draft.date).toBe('2026-10-14');
    expect(fix('kg', '520')![0]!.draft.payload).toEqual({ kg: 520 });
  });
  it('belirsiz ya da geçersiz düzeltme uygulanmaz', () => {
    expect(fix('animal', 'Sarı')).toBeNull();
    expect(fix('date', '2026-10-16')).toBeNull();
    expect(fix('kg', 'çok')).toBeNull();
    expect(fix('kg', '-1')).toBeNull();
    expect(fix('drug', 'x')).toBeNull();
  });
});
