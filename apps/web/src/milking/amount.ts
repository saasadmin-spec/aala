import { t } from '../i18n/t';

const num = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });

export const litresText = (n: number) => t('milking.litres', { n: num(n) });
export const kgText = (n: number) => t('milking.kg', { n: num(n) });
export const totalText = num;

/** "14 kg → 13,2 L"; ölçersiz ya da eski kayıtta yalnızca litre. */
export const amountText = (m: { liters: number; kg?: number | undefined }) =>
  m.kg === undefined ? litresText(m.liters) : `${kgText(m.kg)} → ${litresText(m.liters)}`;
