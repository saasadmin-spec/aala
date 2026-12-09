/**
 * Biyolojik tarih yardımcıları. Tarihler 'YYYY-MM-DD' string'idir (Europe/Istanbul).
 * Gün aritmetiği `Date` ile değil, takvim günü sayısı (epoch day) üzerinden yapılır.
 * Europe/Istanbul 2016'dan beri sabit UTC+3'tür (yaz saati yok).
 */
export type ISODate = string;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function parseISODate(date: ISODate): { year: number; month: number; day: number } {
  const m = ISO_RE.exec(date);
  if (!m) throw new Error(`Geçersiz tarih biçimi: ${date}`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new Error(`Geçersiz tarih: ${date}`);
  }
  return { year, month, day };
}

export function isValidISODate(date: string): boolean {
  try {
    parseISODate(date);
    return true;
  } catch {
    return false;
  }
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

export function formatISODate(year: number, month: number, day: number): ISODate {
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/** 1970-01-01'den beri gün sayısı (Howard Hinnant, days_from_civil). */
export function toEpochDay(date: ISODate): number {
  const { year, month, day } = parseISODate(date);
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function fromEpochDay(epochDay: number): ISODate {
  const z = epochDay + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return formatISODate(year, month, day);
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromEpochDay(toEpochDay(date) + days);
}

/** `to - from` gün farkı (to, from'dan sonraysa pozitif). */
export function diffDays(to: ISODate, from: ISODate): number {
  return toEpochDay(to) - toEpochDay(from);
}

/** Ay ekler; hedef ayda gün yoksa ayın son gününe sıkıştırır (31 Ocak + 1 ay = 28/29 Şubat). */
export function addMonths(date: ISODate, months: number): ISODate {
  const { year, month, day } = parseISODate(date);
  const total = year * 12 + (month - 1) + months;
  const y = Math.floor(total / 12);
  const m = total - y * 12 + 1;
  return formatISODate(y, m, Math.min(day, daysInMonth(y, m)));
}

/** `to - from` tam ay farkı (gün hesaba katılır: 15 Mart → 14 Nisan = 0 ay). */
export function diffMonths(to: ISODate, from: ISODate): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  let months = (b.year - a.year) * 12 + (b.month - a.month);
  if (months > 0 && b.day < a.day) months -= 1;
  else if (months < 0 && b.day > a.day) months += 1;
  return months;
}

/** 'YYYY-MM' ay anahtarı (`stats/{YYYY-MM}` için). */
export function monthKey(date: ISODate): string {
  const { year, month } = parseISODate(date);
  return `${pad(year, 4)}-${pad(month, 2)}`;
}

export function isBefore(a: ISODate, b: ISODate): boolean {
  return a < b;
}

/** Anlık zamandan ofsetli zaman damgası (`YYYY-MM-DDTHH:mm:ss+03:00`, Europe/Istanbul). `now` dışarıdan verilir. */
export function timestampIstanbul(now: Date): string {
  const shifted = new Date(now.getTime() + ISTANBUL_OFFSET_MS);
  return `${shifted.toISOString().slice(0, 19)}+03:00`;
}

/** Anlık zamandan Europe/Istanbul bugünü. `now` dışarıdan verilir (saf). */
export function todayIstanbul(now: Date): ISODate {
  return fromEpochDay(Math.floor((now.getTime() + ISTANBUL_OFFSET_MS) / 86_400_000));
}
