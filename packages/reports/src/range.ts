import {
  addDays,
  addMonths,
  formatISODate,
  isValidISODate,
  parseISODate,
  type ISODate,
} from '@suru/domain';

export interface DateRange {
  from: ISODate;
  to: ISODate;
}

/** Sözlü aralıklar ("son iki ay", "bu yıl") burada tarihe çevrilir; model tarih hesaplamaz. */
export const RANGE_KEYS = [
  'this_month',
  'next_month',
  'this_year',
  'next_year',
  'last_7_days',
  'last_30_days',
  'last_2_months',
  'last_3_months',
  'last_6_months',
  'last_12_months',
] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];

export const isRangeKey = (v: unknown): v is RangeKey =>
  (RANGE_KEYS as readonly unknown[]).includes(v);

const monthStart = (date: ISODate): ISODate => {
  const { year, month } = parseISODate(date);
  return formatISODate(year, month, 1);
};

export function rangeOf(key: RangeKey, today: ISODate): DateRange {
  const { year } = parseISODate(today);
  const last = (months: number) => ({ from: addDays(addMonths(today, -months), 1), to: today });
  const month = (start: ISODate) => ({ from: start, to: addDays(addMonths(start, 1), -1) });
  const whole = (y: number) => ({ from: formatISODate(y, 1, 1), to: formatISODate(y, 12, 31) });
  switch (key) {
    case 'this_month':
      return month(monthStart(today));
    case 'next_month':
      return month(addMonths(monthStart(today), 1));
    case 'this_year':
      return whole(year);
    case 'next_year':
      return whole(year + 1);
    case 'last_7_days':
      return { from: addDays(today, -6), to: today };
    case 'last_30_days':
      return { from: addDays(today, -29), to: today };
    case 'last_2_months':
      return last(2);
    case 'last_3_months':
      return last(3);
    case 'last_6_months':
      return last(6);
    case 'last_12_months':
      return last(12);
  }
}

/** Açık tarihler sözlü aralıktan önce gelir; geçersiz ya da ters olan yok sayılır. */
export function resolveRange(
  params: { range?: string | undefined; from?: string | undefined; to?: string | undefined },
  today: ISODate,
): DateRange | undefined {
  const { from, to, range } = params;
  if (from && isValidISODate(from)) {
    const end = to && isValidISODate(to) ? to : today;
    if (from <= end) return { from, to: end };
  }
  return isRangeKey(range) ? rangeOf(range, today) : undefined;
}
