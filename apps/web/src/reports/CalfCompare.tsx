import { useState } from 'react';
import { compareCalf, parseAmount, type CalfInputs } from '@suru/domain';
import { TextField } from '../components/TextField';
import { money } from '../finance/money';
import { t } from '../i18n/t';

const KEYS = [
  'sellNow',
  'days',
  'dailyFeedCost',
  'otherCost',
  'saleKg',
  'pricePerKg',
] as const satisfies readonly (keyof CalfInputs)[];

/** Girdiler yalnızca kullanıcıdan; hazır varsayım yoktur, hiçbir şey kaydedilmez. */
export function CalfCompare() {
  const [fields, setFields] = useState<Partial<Record<keyof CalfInputs, string>>>({});
  const read = (key: keyof CalfInputs) => {
    const text = fields[key]?.trim() ?? '';
    // Diğer gider boş ya da 0 olabilir.
    if (key === 'otherCost' && (text === '' || text === '0')) return 0;
    return parseAmount(text) ?? NaN;
  };
  const result = compareCalf(
    Object.fromEntries(KEYS.map((k) => [k, read(k)])) as unknown as CalfInputs,
  );
  return (
    <>
      {KEYS.map((key) => (
        <TextField
          key={key}
          id={`calf-${key}`}
          label={t(`calf.${key}`)}
          inputMode="decimal"
          value={fields[key] ?? ''}
          onChange={(value) => setFields((f) => ({ ...f, [key]: value }))}
        />
      ))}
      {result && (
        <section className="flex flex-col gap-1 rounded-row bg-surface p-4" aria-live="polite">
          <p className="t-title">
            {t(result.difference >= 0 ? 'calf.better.fatten' : 'calf.better.sell', {
              value: money(Math.abs(result.difference)),
            })}
          </p>
          <p className="t-body">
            {t('calf.fatteningCost', { value: money(result.fatteningCost) })}
          </p>
          <p className="t-body">{t('calf.saleRevenue', { value: money(result.saleRevenue) })}</p>
          <p className="t-body">
            {t('calf.breakEven', { value: money(result.breakEvenPricePerKg, 2) })}
          </p>
        </section>
      )}
      <p className="t-meta text-steel-text">{t('calf.caveat')}</p>
    </>
  );
}
