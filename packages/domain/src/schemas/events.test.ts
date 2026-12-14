import { describe, expect, it } from 'vitest';
import { DomainEventSchema, EVENT_TYPES, PAYLOADS, type EventType } from './events';

const base = {
  id: 'e1',
  date: '2026-10-15',
  source: 'manual' as const,
  createdBy: 'u1',
  createdAt: '2026-10-15T08:00:00+03:00',
};
const ok = (e: unknown) => DomainEventSchema.safeParse(e);

/** Her tür için geçerli bir örnek (hedef alanlarıyla). */
const SAMPLES: Record<EventType, Record<string, unknown>> = {
  calving: {
    animalIds: ['a1'],
    payload: { calves: [{ sex: 'female', earTag: 'TR123456789012' }] },
  },
  heat_observed: { animalIds: ['a1'], payload: {} },
  insemination: { animalIds: ['a1'], payload: { bull: 'Boğa X', sexed: false } },
  natural_service: { animalIds: ['a1'], payload: { bull: 'Karabaş' } },
  pregnancy_check: { animalIds: ['a1'], payload: { result: 'positive', method: 'ultrasound' } },
  abortion: { animalIds: ['a1'], payload: {} },
  dry_off: { animalIds: ['a1', 'a2'], payload: {} },
  group_move: { animalIds: ['a1'], payload: { toGroup: 'Kuru padok' } },
  weaning: { animalIds: ['a1'], payload: {} },
  milk_session: { payload: { milking: 'morning', measurements: [{ animalId: 'a1', liters: 14 }] } },
  herd_milk_total: { payload: { liters: 210 } },
  treatment: {
    animalIds: ['a1'],
    payload: { complaint: 'mastitis', byVet: true, milkWithdrawalUntil: '2026-10-20' },
  },
  vaccination: { animalIds: ['a1'], payload: { vaccine: 'şap' } },
  hoof_trim: { animalIds: ['a1'], payload: {} },
  body_condition: { animalIds: ['a1'], payload: { score: 3.25 } },
  weight: { animalIds: ['a1'], payload: { kg: 612 } },
  colostrum_given: { animalIds: ['a1'], payload: { liters: 3 } },
  death: { animalIds: ['a1'], payload: {} },
  sale: { animalIds: ['a1'], payload: { buyer: 'Hasan' } },
  purchase: { payload: { seller: 'Mehmet' } },
  note: { payload: { text: 'Padok kapısı onarılacak' } },
  maintenance_done: { equipmentId: 'q1', payload: { description: 'yağ değişimi' } },
  breakdown: { equipmentId: 'q1', payload: { description: 'vakum düşüyor' } },
  hour_meter: { equipmentId: 'q1', payload: { hours: 1250 } },
  feed_purchase: { payload: { item: 'TMR', quantity: 12, unit: 'ton' } },
  feed_stock_count: { payload: { feedItemId: 'f1', quantity: 4, unit: 'ton' } },
  ration_change: { payload: { group: 'Sağmal', description: 'Silaj artırıldı' } },
  tillage: { parcelId: 'p1', payload: {} },
  sowing: { parcelId: 'p1', payload: { crop: 'arpa' } },
  fertilizing: { parcelId: 'p1', payload: { product: 'üre', quantity: 12, unit: 'bag' } },
  spraying: { parcelId: 'p1', payload: { product: 'herbisit', preHarvestIntervalDays: 14 } },
  irrigation: { parcelId: 'p1', payload: {} },
  mowing: { parcelId: 'p1', payload: { cutNo: 2 } },
  harvest: { parcelId: 'p1', payload: { product: 'yonca', quantity: 180, unit: 'bale' } },
  service_purchase: { payload: { service: 'mibzer kirası', transactionId: 't1' } },
};

const ALL = Object.values(EVENT_TYPES).flat() as EventType[];

describe('olay türleri kataloğu', () => {
  it('her tür için payload şeması ve örnek var', () => {
    for (const t of ALL) {
      expect(PAYLOADS[t], t).toBeDefined();
      expect(SAMPLES[t], t).toBeDefined();
    }
    expect(Object.keys(SAMPLES).sort()).toEqual([...ALL].sort());
  });
  it.each(ALL)('%s: geçerli örnek kabul edilir', (t) => {
    const r = ok({ ...base, type: t, ...SAMPLES[t] });
    expect(r.success, JSON.stringify(r.error?.issues)).toBe(true);
  });
});

describe('genel doğrulama', () => {
  const insem = { ...base, type: 'insemination', ...SAMPLES.insemination };
  it('bilinmeyen tür reddedilir', () =>
    expect(ok({ ...insem, type: 'magic' }).success).toBe(false));
  it('bilinmeyen alan reddedilir (AI çıktısı)', () =>
    expect(ok({ ...insem, extra: 1 }).success).toBe(false));
  it('payload içinde bilinmeyen alan reddedilir', () =>
    expect(ok({ ...insem, payload: { bull: 'x', dose: 5 } }).success).toBe(false));
  it('geçersiz takvim günü reddedilir', () =>
    expect(ok({ ...insem, date: '2026-02-30' }).success).toBe(false));
  it('saat biçimi', () => {
    expect(ok({ ...insem, time: '17:30' }).success).toBe(true);
    expect(ok({ ...insem, time: '25:00' }).success).toBe(false);
  });
  it('hayvan gerektiren olay hayvansız reddedilir', () =>
    expect(ok({ ...insem, animalIds: [] }).success).toBe(false));
  it('aynı hayvan tekrarlanamaz', () =>
    expect(ok({ ...insem, animalIds: ['a1', 'a1'] }).success).toBe(false));
  it('iptal: voidedAt varsa voidedBy gerekli', () => {
    expect(ok({ ...insem, voidedAt: '2026-10-16T08:00:00+03:00' }).success).toBe(false);
    expect(ok({ ...insem, voidedAt: '2026-10-16T08:00:00+03:00', voidedBy: 'u2' }).success).toBe(
      true,
    );
  });
  it('düzeltme olayı replacesEventId taşıyabilir', () =>
    expect(ok({ ...insem, replacesEventId: 'e0' }).success).toBe(true));
});

describe('calving', () => {
  const calving = { ...base, type: 'calving', animalIds: ['a1'] };
  it('tam olarak bir inek', () =>
    expect(ok({ ...calving, animalIds: ['a1', 'a2'], payload: { calves: [] } }).success).toBe(
      false,
    ));
  it('canlı buzağı küpe veya geçici kimlik ister', () => {
    expect(ok({ ...calving, payload: { calves: [{ sex: 'male' }] } }).success).toBe(false);
    expect(
      ok({ ...calving, payload: { calves: [{ sex: 'male', tempId: 'tmp-1' }] } }).success,
    ).toBe(true);
  });
  it('ölü doğumda kimlik gerekmez', () =>
    expect(
      ok({ ...calving, payload: { calves: [{ sex: 'female', stillborn: true }] } }).success,
    ).toBe(true));
  it('ikiz desteklenir', () =>
    expect(
      ok({
        ...calving,
        payload: {
          calves: [
            { sex: 'female', tempId: 't1' },
            { sex: 'male', tempId: 't2' },
          ],
        },
      }).success,
    ).toBe(true));
});

describe('milk_session', () => {
  const session = (measurements: unknown[]) => ({
    ...base,
    type: 'milk_session',
    payload: { measurements },
  });
  it('en az bir ölçüm', () => expect(ok(session([])).success).toBe(false));
  it('aynı hayvan iki kez ölçülemez', () =>
    expect(
      ok(
        session([
          { animalId: 'a1', liters: 10 },
          { animalId: 'a1', liters: 11 },
        ]),
      ).success,
    ).toBe(false));
  it('seans adlandırılmıştır; numara ve eski alan adı reddedilir', () => {
    const m = [{ animalId: 'a1', liters: 10 }];
    for (const milking of ['morning', 'noon', 'evening', 'day']) {
      expect(
        ok({ ...base, type: 'milk_session', payload: { milking, measurements: m } }).success,
      ).toBe(true);
    }
    for (const bad of [{ milking: 2 }, { milking: 'night' }, { session: 'morning' }]) {
      expect(
        ok({ ...base, type: 'milk_session', payload: { ...bad, measurements: m } }).success,
      ).toBe(false);
    }
  });
  it('herd_milk_total aynı seans değerlerini kullanır', () => {
    const t = (milking: unknown) => ({
      ...base,
      type: 'herd_milk_total',
      payload: { liters: 200, milking },
    });
    expect(ok(t('noon')).success).toBe(true);
    expect(ok(t('day')).success).toBe(true);
    expect(ok(t('2')).success).toBe(false);
  });
  it('negatif litre reddedilir', () =>
    expect(ok(session([{ animalId: 'a1', liters: -1 }])).success).toBe(false));
});

describe('treatment ve arınma', () => {
  const tr = (payload: Record<string, unknown>) => ({
    ...base,
    type: 'treatment',
    animalIds: ['a1'],
    payload: { complaint: 'topallık', byVet: true, ...payload },
  });
  it('süt ve et arınması ayrı alanlar', () =>
    expect(
      ok(tr({ milkWithdrawalUntil: '2026-10-20', meatWithdrawalUntil: '2026-11-15' })).success,
    ).toBe(true));
  it('bitiş tarihi olay tarihinden önce olamaz', () =>
    expect(ok(tr({ meatWithdrawalUntil: '2026-10-01' })).success).toBe(false));
  it('olay günü bitiş sınır günü kabul edilir', () =>
    expect(ok(tr({ milkWithdrawalUntil: '2026-10-15' })).success).toBe(true));
});

describe('hedef alanları', () => {
  it('ekipman olayı ekipmansız reddedilir', () =>
    expect(ok({ ...base, type: 'hour_meter', payload: { hours: 10 } }).success).toBe(false));
  it('tarla olayı parselsiz reddedilir', () =>
    expect(
      ok({ ...base, type: 'harvest', payload: { product: 'yonca', quantity: 1, unit: 'ton' } })
        .success,
    ).toBe(false));
  it("para tutarı payload'da tutulmaz (transaction kaydı)", () =>
    expect(
      ok({ ...base, type: 'service_purchase', payload: { service: 'x', cost: 2000 } }).success,
    ).toBe(false));
});
