import { describe, expect, it } from 'vitest';
import { buildAliasIndex } from '../identity';
import { context, event, fieldsOf, NOW, opAt } from '../record/testkit';
import { animalFromDoc } from '../schemas/animalDoc';
import { DomainEventSchema, eventPhotoPath } from '../schemas/events';
import { BULK_LIMIT, planBulkAnimals, toBulkAnimals, type BulkRow } from './bulkAnimals';
import { planPhotoDraft } from './draft';
import { checkEarTag } from './earTag';

const TAG = 'TR340000000001';
const clock = context([]);
const idx = buildAliasIndex([{ id: 'a1', earTag: TAG, aliases: [], active: true }]);
const row = (over: Partial<BulkRow> = {}): BulkRow => ({
  id: 'n1',
  earTag: 'TR340000000002',
  group: 'heifer',
  ...over,
});

describe('checkEarTag', () => {
  it('kayıtlı küpeyi hayvana bağlar, boşlukları temizler', () => {
    expect(checkEarTag('TR 34 0000000001', 'high', idx)).toEqual({
      kind: 'known',
      earTag: TAG,
      animalId: 'a1',
      lowConfidence: false,
    });
  });
  it('yeni küpede düşük güveni taşır', () => {
    expect(checkEarTag('340000000002', 'low', idx)).toMatchObject({
      kind: 'new',
      lowConfidence: true,
    });
  });
  it('eksik haneli küpe geçersiz', () => {
    expect(checkEarTag('TR34000', 'high', idx)).toEqual({ kind: 'invalid', raw: 'TR34000' });
  });
});

describe('toBulkAnimals', () => {
  const run = (rows: BulkRow[]) => toBulkAnimals(rows, idx.byEarTag, clock.today);

  it('grubu kimliğe çevirir; olay uydurmaz', () => {
    const r = run([row({ group: 'dry', name: ' Sarıkız ' })]);
    expect(r).toMatchObject({
      ok: true,
      animals: [{ name: 'Sarıkız', priorLactations: 1, priorDry: true, shortTag: '0002' }],
    });
  });
  it('kayıtlı ve listede yinelenen küpeyi reddeder', () => {
    const r = run([row({ earTag: TAG }), row({ id: 'n2' }), row({ id: 'n3' })]);
    expect(r).toEqual({
      ok: false,
      errors: [
        { id: 'n1', error: 'duplicate' },
        { id: 'n3', error: 'duplicate' },
      ],
    });
  });
  it('buzağıda doğum tarihi ister; bugün geçerli, gelecek geçersiz', () => {
    expect(run([row({ group: 'calf' })])).toMatchObject({ ok: false });
    expect(run([row({ group: 'calf', birthDate: clock.today })])).toMatchObject({ ok: true });
    expect(run([row({ group: 'calf', birthDate: '2099-01-01' })])).toMatchObject({ ok: false });
  });
  it('bozuk küpe satırını bildirir', () => {
    expect(run([row({ earTag: '12' })])).toEqual({
      ok: false,
      errors: [{ id: 'n1', error: 'earTag' }],
    });
  });
});

describe('planBulkAnimals', () => {
  const animals = () => {
    const r = toBulkAnimals(
      (['milking', 'dry', 'heifer', 'male'] as const).map((group, i) =>
        row({ id: `n${i}`, earTag: `TR34000000001${i}`, group }),
      ),
      {},
      clock.today,
    );
    if (!r.ok) throw new Error('beklenmedik');
    return r.animals;
  };

  it('her hayvanı seçilen aşamada yazar, özeti bir kez günceller', () => {
    const ops = planBulkAnimals(animals(), clock);
    expect(ops.filter((o) => o.path === 'summary/current')).toHaveLength(1);
    const stages = [0, 1, 2, 3].map((i) => {
      const op = opAt(ops, `animals/n${i}`);
      return op?.op === 'set' ? animalFromDoc(op.data).animal.stage : undefined;
    });
    expect(stages).toEqual(['lactating_cow', 'dry_cow', 'heifer', 'young_bull']);
    expect(Object.keys(fieldsOf(opAt(ops, 'summary/current')))).toContain('animals.n3');
    expect(ops.some((o) => o.path.startsWith('events/'))).toBe(false);
  });
  it('boş ve sınır üstü listeyi reddeder', () => {
    expect(() => planBulkAnimals([], clock)).toThrow();
    const many = Array.from({ length: BULK_LIMIT + 1 }, () => animals()[0]!);
    expect(() => planBulkAnimals(many, clock)).toThrow();
  });
});

describe('planPhotoDraft', () => {
  const meta = { id: 'd1', createdBy: 'u1', createdAt: NOW };
  it('fatura taslağını drafts altına yazar', () => {
    const op = planPhotoDraft({ kind: 'invoice', total: 1200, vat: 100, lines: [] }, meta);
    expect(op).toMatchObject({ path: 'drafts/d1', data: { kind: 'invoice', createdBy: 'u1' } });
  });
  it('geçersiz tutarı reddeder', () => {
    expect(() => planPhotoDraft({ kind: 'invoice', total: -1, lines: [] }, meta)).toThrow();
  });
});

describe('olay fotoğrafı yolu', () => {
  const base = event('e1', 'note', '2026-03-01', { text: 'x' });
  it('kendi yolunu kabul eder, başka yolu reddeder', () => {
    const ok = { ...base, photos: [eventPhotoPath('t1', 'e1')] };
    expect(DomainEventSchema.safeParse(ok).success).toBe(true);
    expect(DomainEventSchema.safeParse({ ...base, photos: ['http://x/y.jpg'] }).success).toBe(
      false,
    );
  });
});
