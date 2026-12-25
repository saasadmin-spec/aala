import type { ISODate } from '@suru/domain';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';

/** Metin olarak ayrıştırılır; `Date` ile gün aritmetiği yapılmaz (CLAUDE.md). */
export function dateParts(date: ISODate): { day: number; month: string; year: string } {
  const [year = '', month = '', day = ''] = date.split('-');
  return { day: Number(day), month: t(`month.${Number(month)}` as TrKey), year };
}

export function dateLabel(date: ISODate, today: ISODate): string {
  if (date === today) return t('date.today');
  const { day, month, year } = dateParts(date);
  return year === today.slice(0, 4) ? `${day} ${month}` : `${day} ${month} ${year}`;
}
