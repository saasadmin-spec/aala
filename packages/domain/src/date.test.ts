import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  diffDays,
  diffMonths,
  fromEpochDay,
  isValidISODate,
  timestampIstanbul,
  monthKey,
  parseISODate,
  todayIstanbul,
  toEpochDay,
} from './date';

describe('toEpochDay / fromEpochDay', () => {
  it('epoch başlangıcı', () => {
    expect(toEpochDay('1970-01-01')).toBe(0);
    expect(fromEpochDay(0)).toBe('1970-01-01');
  });
  it('gidiş-dönüş tutarlı', () => {
    for (const d of ['1999-12-31', '2000-02-29', '2024-02-29', '2026-10-15', '1969-12-31']) {
      expect(fromEpochDay(toEpochDay(d))).toBe(d);
    }
  });
});

describe('addDays', () => {
  it('ay ve yıl sınırı', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });
  it('artık yıl', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2100-02-28', 1)).toBe('2100-03-01'); // 2100 artık yıl değil
  });
  it('gebelik süresi örneği: 280 gün', () => {
    expect(addDays('2026-01-01', 280)).toBe('2026-10-08');
  });
  it('0 gün aynı tarih', () => {
    expect(addDays('2026-05-05', 0)).toBe('2026-05-05');
  });
});

describe('diffDays', () => {
  it('pozitif, negatif, sıfır', () => {
    expect(diffDays('2026-03-01', '2026-02-01')).toBe(28);
    expect(diffDays('2026-02-01', '2026-03-01')).toBe(-28);
    expect(diffDays('2026-02-01', '2026-02-01')).toBe(0);
  });
  it('yıllar arası, artık yıl dahil', () => {
    expect(diffDays('2025-01-01', '2024-01-01')).toBe(366);
    expect(diffDays('2026-01-01', '2025-01-01')).toBe(365);
  });
});

describe('addMonths / diffMonths', () => {
  it('ayın sonuna sıkıştırır', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
  });
  it('yıl aşar ve geri gider', () => {
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonths('2026-02-15', -3)).toBe('2025-11-15');
  });
  it('tam ay farkı gün sınırına duyarlı', () => {
    expect(diffMonths('2026-04-14', '2026-03-15')).toBe(0);
    expect(diffMonths('2026-04-15', '2026-03-15')).toBe(1);
    expect(diffMonths('2026-03-15', '2025-01-15')).toBe(14);
    expect(diffMonths('2026-03-14', '2025-01-15')).toBe(13);
  });
});

describe('doğrulama', () => {
  it('geçerli ve geçersiz', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2026-13-01')).toBe(false);
    expect(isValidISODate('26-01-01')).toBe(false);
    expect(isValidISODate('2026-1-1')).toBe(false);
  });
  it('parse hata fırlatır', () => {
    expect(() => parseISODate('abc')).toThrow();
  });
});

describe('monthKey', () => {
  it('YYYY-MM', () => {
    expect(monthKey('2026-03-09')).toBe('2026-03');
  });
});

describe('todayIstanbul', () => {
  it("UTC 21:00 İstanbul'da ertesi gün 00:00", () => {
    expect(todayIstanbul(new Date('2026-10-14T21:00:00Z'))).toBe('2026-10-15');
    expect(todayIstanbul(new Date('2026-10-14T20:59:59Z'))).toBe('2026-10-14');
  });
  it('yıl sonu', () => {
    expect(todayIstanbul(new Date('2026-12-31T21:30:00Z'))).toBe('2027-01-01');
  });
});

describe('timestampIstanbul', () => {
  it('UTC anını +03:00 ofsetli yazar; gün sınırını geçer', () => {
    expect(timestampIstanbul(new Date('2026-12-09T05:00:00Z'))).toBe('2026-12-09T08:00:00+03:00');
    expect(timestampIstanbul(new Date('2026-12-09T21:30:15.900Z'))).toBe(
      '2026-12-10T00:30:15+03:00',
    );
  });
});
