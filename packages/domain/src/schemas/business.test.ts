import { describe, expect, it } from 'vitest';
import {
  EquipmentSchema,
  FeedItemSchema,
  LeaseSchema,
  ParcelSchema,
  SeasonSchema,
  TransactionSchema,
} from './business';

describe('Equipment', () => {
  const eq = {
    id: 'q1',
    type: 'milk_tank' as const,
    name: 'Süt tankı',
    aliases: ['tank'],
    active: true,
    maintenancePlans: [{ id: 'm1', title: 'Kondenser temizliği', intervalDays: 30 }],
  };
  it('geçerli ekipman', () => expect(EquipmentSchema.safeParse(eq).success).toBe(true));
  it('bakım planı gün veya saat aralığı ister', () =>
    expect(
      EquipmentSchema.safeParse({ ...eq, maintenancePlans: [{ id: 'm1', title: 'x' }] }).success,
    ).toBe(false));
  it('çalışma saati aralığı geçerli', () =>
    expect(
      EquipmentSchema.safeParse({
        ...eq,
        type: 'mixer_wagon',
        maintenancePlans: [{ id: 'm2', title: 'Yağlama', intervalHours: 250 }],
        hourMeter: { hours: 1250, asOf: '2026-10-01' },
      }).success,
    ).toBe(true));
});

describe('Transaction', () => {
  const tx = {
    id: 't1',
    date: '2026-10-10',
    direction: 'expense' as const,
    category: 'feed' as const,
    amount: 120000,
    currency: 'TRY' as const,
    source: 'photo' as const,
    createdBy: 'u1',
    createdAt: '2026-10-10T09:00:00+03:00',
  };
  it('geçerli gider', () => expect(TransactionSchema.safeParse(tx).success).toBe(true));
  it('tutar pozitif olmalı', () => {
    expect(TransactionSchema.safeParse({ ...tx, amount: 0 }).success).toBe(false);
    expect(TransactionSchema.safeParse({ ...tx, amount: -5 }).success).toBe(false);
  });
  it('KDV toplamı aşamaz', () => {
    expect(TransactionSchema.safeParse({ ...tx, vatAmount: 120001 }).success).toBe(false);
    expect(TransactionSchema.safeParse({ ...tx, vatAmount: 20000 }).success).toBe(true);
  });
  it('yalnızca TRY', () =>
    expect(TransactionSchema.safeParse({ ...tx, currency: 'USD' }).success).toBe(false));
});

describe('FeedItem', () => {
  it('KM yüzdesi 0–100', () => {
    const f = {
      id: 'f1',
      name: 'TMR',
      kind: 'tmr',
      origin: 'purchased',
    };
    expect(FeedItemSchema.safeParse(f).success).toBe(true);
    expect(FeedItemSchema.safeParse({ ...f, dryMatterPct: 101 }).success).toBe(false);
  });
});

describe('crop', () => {
  const parcel = {
    id: 'p1',
    name: 'Dere kenarı',
    aliases: ['Dere'],
    areaDecare: 25,
    ownership: 'owned',
    active: true,
  };
  it('parsel ve sınır poligonu', () => {
    expect(ParcelSchema.safeParse(parcel).success).toBe(true);
    const boundary = [
      { lat: 40, lng: 29 },
      { lat: 40, lng: 29.1 },
      { lat: 40.1, lng: 29.1 },
    ];
    expect(ParcelSchema.safeParse({ ...parcel, boundary }).success).toBe(true);
    expect(ParcelSchema.safeParse({ ...parcel, boundary: boundary.slice(0, 2) }).success).toBe(
      false,
    );
    expect(ParcelSchema.safeParse({ ...parcel, areaDecare: 0 }).success).toBe(false);
  });
  it('kira: bitiş başlangıçtan önce olamaz, en az bir parsel', () => {
    const lease = {
      id: 'l1',
      parcelIds: ['p1'],
      lessor: 'Hasan',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      amount: 50000,
      currency: 'TRY',
      unit: 'total',
      payments: [{ dueDate: '2026-06-01', amount: 25000 }],
    };
    expect(LeaseSchema.safeParse(lease).success).toBe(true);
    expect(LeaseSchema.safeParse({ ...lease, endDate: '2025-12-31' }).success).toBe(false);
    expect(LeaseSchema.safeParse({ ...lease, parcelIds: [] }).success).toBe(false);
  });
  it('sezon', () =>
    expect(
      SeasonSchema.safeParse({
        id: 's1',
        parcelId: 'p1',
        year: 2026,
        crop: 'silage_corn',
        areaDecare: 25,
        status: 'active',
      }).success,
    ).toBe(true));
});
