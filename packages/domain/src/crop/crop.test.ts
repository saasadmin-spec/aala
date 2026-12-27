import { describe, expect, it } from 'vitest';
import { emptyTransaction, toTransaction } from '../finance/transactions';
import type { Lease, Parcel, Season } from '../schemas/business';
import type { Task } from '../schemas/task';
import { planSeasonClose, seasonCost } from './cost';
import {
  emptyFieldInput,
  harvestBlockedUntil,
  harvestKg,
  planFieldRecord,
  planFieldVoid,
  toFieldEvent,
  type FieldInput,
} from './field';
import { leaseShare, leaseTaskDrafts, planLeasePayment } from './lease';
import { planParcelSave } from './parcels';
import { planSeasonSave, seasonTaskDrafts } from './season';
import { CROP_TEMPLATES } from './templates';

const TODAY = '2026-05-10';
const NOW = '2026-05-10T10:00:00+03:00';
const parcel: Parcel = {
  id: 'p1',
  name: 'Dere',
  aliases: [],
  areaDecare: 20,
  ownership: 'leased',
  active: true,
};
const season: Season = {
  id: 's1',
  parcelId: 'p1',
  year: 2026,
  crop: 'silage_corn',
  sowingDate: '2026-05-01',
  areaDecare: 20,
  status: 'active',
  plan: CROP_TEMPLATES.silage_corn.map(({ key, ...s }) => ({ ...s, title: key })),
};
const lease: Lease = {
  id: 'l1',
  parcelIds: ['p1', 'p2'],
  lessor: 'Uydurma',
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  amount: 30000,
  currency: 'TRY',
  unit: 'total',
  payments: [{ dueDate: '2026-11-01', amount: 30000 }],
};
const meta = (id: string) => ({
  eventId: id,
  parcelId: 'p1',
  season,
  source: 'manual' as const,
  createdBy: 'u1',
  createdAt: NOW,
});
const event = (input: Partial<FieldInput>, id = 'e1') =>
  toFieldEvent({ ...emptyFieldInput(TODAY), ...input }, meta(id))!;
const paths = (ops: { path: string }[]) => ops.map((o) => o.path);

describe('parsel kaydı', () => {
  it('doküman ve özet listesi; pasif parsel listede yok', () => {
    const passive = { ...parcel, id: 'p0', active: false };
    const { ops } = planParcelSave([passive], parcel, NOW);
    expect(paths(ops)).toEqual(['parcels/p1', 'summary/current']);
    expect(ops[1]).toMatchObject({
      fields: expect.arrayContaining([
        { field: ['parcels'], value: [{ id: 'p1', name: 'Dere', aliases: [] }] },
      ]),
    });
  });
});

describe('R-LEASE-01', () => {
  it('ödenmemiş taksit görev olur; tutar ve mal sahibi parametrede yok', () => {
    const [d] = leaseTaskDrafts(lease, 'Dere');
    expect(d).toMatchObject({ dueDate: '2026-11-01', params: { parcel: 'Dere' } });
    expect(Object.keys(d!.params)).toEqual(['parcel']);
  });
  it('ödeme gideri yazar, görevi kapatır', () => {
    const task: Task = { ...leaseTaskDrafts(lease, 'Dere')[0]!, id: 't1', status: 'open' };
    const tx = toTransaction(
      { ...emptyTransaction(TODAY), category: 'rent', amount: '30000' },
      { id: 'x1', createdBy: 'u1', createdAt: NOW, source: 'manual' },
    )!;
    const paid = planLeasePayment(lease, 0, tx, 'Dere', [task], NOW);
    expect(paid.lease.payments[0]!.paidTxId).toBe('x1');
    expect(paths(paid.ops)).toEqual(
      expect.arrayContaining(['transactions/x1', 'leases/l1', 'tasks/t1']),
    );
  });
  it('kira payı alan oranında; başka yılın taksiti sayılmaz', () => {
    const other = { ...parcel, id: 'p2', areaDecare: 10 };
    expect(leaseShare(season, [lease], [parcel, other], [season])).toBe(20000);
    expect(leaseShare({ ...season, year: 2027 }, [lease], [parcel, other], [season])).toBe(0);
  });
});

describe('R-CROP-01', () => {
  it('ekim tarihinden gün sayısıyla; ekim tarihi yoksa veya sezon kapalıysa görev yok', () => {
    expect(seasonTaskDrafts(season, 'Dere').at(-1)?.dueDate).toBe('2026-08-24');
    expect(seasonTaskDrafts({ ...season, sowingDate: undefined }, 'Dere')).toEqual([]);
    expect(seasonTaskDrafts({ ...season, status: 'closed' }, 'Dere')).toEqual([]);
  });
  it('14 günden eski adım açılmaz', () => {
    const { ops } = planSeasonSave({ ...season, sowingDate: '2026-04-01' }, 'Dere', [], TODAY, NOW);
    const due = ops.flatMap((o) =>
      o.op === 'set' && o.path.startsWith('tasks/') ? [o.data.dueDate] : [],
    );
    expect(due).not.toContain('2026-04-01');
    expect(due).toContain('2026-05-06');
  });
});

describe('tarla işi ve R-CROP-02', () => {
  it('eksik zorunlu alanda olay üretilmez', () => {
    for (const input of [
      { type: 'fertilizing' },
      { type: 'spraying', product: 'x', preHarvestDays: '1,5' },
      { type: 'harvest', product: 'silaj' },
    ] as Partial<FieldInput>[])
      expect(toFieldEvent({ ...emptyFieldInput(TODAY), ...input }, meta('e'))).toBeUndefined();
  });
  it('balya ağırlığı olmadan kg yok', () => {
    expect(harvestKg({ quantity: '180', unit: 'bale', baleKg: '' })).toBeUndefined();
    expect(harvestKg({ quantity: '180', unit: 'bale', baleKg: '25' })).toBe(4500);
    expect(harvestKg({ quantity: '2', unit: 'ton', baleKg: '' })).toBe(2000);
  });
  it('bekleme süresi: sınır günü serbest, iptal edilen sayılmaz', () => {
    const spray = event({ type: 'spraying', product: 'x', preHarvestDays: '7' });
    expect(harvestBlockedUntil([spray], '2026-05-16')).toBe('2026-05-17');
    expect(harvestBlockedUntil([spray], '2026-05-17')).toBeUndefined();
    expect(harvestBlockedUntil([{ ...spray, voidedAt: NOW }], TODAY)).toBeUndefined();
  });
  it('ilaçlama uyarı görevi açar, iptali kapatır', () => {
    const spray = event({ type: 'spraying', product: 'x', preHarvestDays: '7' });
    const ops = planFieldRecord({ event: spray, parcel, tasks: [] });
    const set = ops.find((o) => o.op === 'set' && o.path.startsWith('tasks/'));
    expect(set).toMatchObject({ data: { ruleId: 'R-CROP-02', dueDate: '2026-05-17' } });
    const task = (set as unknown as { data: Task }).data;
    const undo = planFieldVoid(spray, undefined, [task], { voidedBy: 'u1', voidedAt: NOW });
    expect(undo.find((o) => o.path === set!.path)).toMatchObject({ data: { status: 'dismissed' } });
  });
  it('aynı türdeki en eski plan görevi kapanır', () => {
    const tasks = seasonTaskDrafts(season, 'Dere').map((d, i): Task => ({
      ...d,
      id: `t${i}`,
      status: 'open',
    }));
    const ops = planFieldRecord({
      event: event({ type: 'irrigation' }),
      parcel,
      season,
      tasks,
    });
    expect(paths(ops)).toEqual(['events/e1', 'tasks/t1', 'summary/current']);
  });
  it('hasat yem stoğuna girer, sezon kapanınca kg maliyeti fiyat olur', () => {
    const harvest = event({
      type: 'harvest',
      product: 'silaj',
      quantity: '100',
      unit: 'ton',
      feedItemId: 'f1',
    });
    expect(paths(planFieldRecord({ event: harvest, parcel, season, tasks: [] }))).toContain(
      'feedItems/f1',
    );
    const tx = toTransaction(
      { ...emptyTransaction(TODAY), amount: '150000', seasonId: 's1' },
      { id: 'x1', createdBy: 'u1', createdAt: NOW, source: 'manual' },
    )!;
    const cost = seasonCost(season, [harvest], [tx, { ...tx, id: 'x2', voidedAt: NOW }], 20000);
    expect(cost).toMatchObject({ total: 170000, costPerKg: 1.7, kgPerDecare: 5000 });
    const by = { priceId: 'pr1', createdBy: 'u1', createdAt: NOW };
    const closed = planSeasonClose(season, cost, { id: 'f1', name: 'Silaj' }, by);
    expect(closed.price).toMatchObject({ unitPrice: 1.7, validFrom: TODAY });
    expect(planSeasonClose(season, cost, undefined, by).price).toBeUndefined();
  });
});
