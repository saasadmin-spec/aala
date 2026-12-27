import { addDays, addMonths, type Transaction } from '@suru/domain';
import { t } from '../i18n/t';

export const money = (n: number, digits = 0) =>
  t('finance.money', {
    n: n.toLocaleString('tr-TR', { maximumFractionDigits: digits, minimumFractionDigits: digits }),
  });

export const monthRange = (month: string) => ({
  from: `${month}-01`,
  to: addDays(addMonths(`${month}-01`, 1), -1),
});

export const shiftMonth = (month: string, by: number) => addMonths(`${month}-01`, by).slice(0, 7);

export const monthLabel = (month: string) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleDateString('tr-TR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Istanbul',
  });

export const categoryLabel = (c: Transaction['category']) => t(`finance.category.${c}`);
