import { categoriesOf, type FeedItem, type TransactionFields } from '@suru/domain';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';
import { categoryLabel } from './money';

interface Props {
  fields: TransactionFields;
  onChange: (patch: Partial<TransactionFields>) => void;
  feeds: readonly FeedItem[];
}

/** Gelir/gider alanları; elle giriş ve fatura/ses önerisinin düzeltilmesi aynı formu kullanır. */
export function TransactionForm({ fields, onChange, feeds }: Props) {
  const milk = fields.direction === 'income' && fields.category === 'milk_sales';
  const feed = fields.direction === 'expense' && fields.category === 'feed';
  return (
    <>
      <SelectField
        id="tx-direction"
        label={t('finance.direction')}
        value={fields.direction}
        onChange={(v) => {
          const direction = v as TransactionFields['direction'];
          onChange({ direction, category: direction === 'income' ? 'milk_sales' : 'other' });
        }}
        options={(['expense', 'income'] as const).map((value) => ({
          value,
          label: t(`finance.direction.${value}`),
        }))}
      />
      <SelectField
        id="tx-category"
        label={t('finance.categoryLabel')}
        value={fields.category}
        onChange={(v) => onChange({ category: v as TransactionFields['category'] })}
        options={categoriesOf(fields.direction).map((value) => ({
          value,
          label: categoryLabel(value),
        }))}
      />
      <TextField
        id="tx-amount"
        label={t('finance.amount')}
        inputMode="decimal"
        value={fields.amount}
        onChange={(amount) => onChange({ amount })}
      />
      {milk && (
        <TextField
          id="tx-liters"
          label={t('finance.liters')}
          inputMode="decimal"
          value={fields.liters}
          onChange={(liters) => onChange({ liters })}
        />
      )}
      {feed && feeds.length > 0 && (
        <SelectField
          id="tx-feed"
          label={t('finance.feed')}
          value={fields.feedItemId}
          onChange={(feedItemId) => onChange({ feedItemId })}
          options={[
            { value: '', label: t('finance.feed.none') },
            ...feeds.map((f) => ({ value: f.id, label: f.name })),
          ]}
        />
      )}
      {feed && fields.feedItemId && (
        <TextField
          id="tx-kg"
          label={t('finance.feedKg')}
          inputMode="decimal"
          value={fields.feedKg}
          onChange={(feedKg) => onChange({ feedKg })}
        />
      )}
      <TextField
        id="tx-date"
        type="date"
        label={t('finance.date')}
        value={fields.date}
        onChange={(date) => onChange({ date })}
      />
      <TextField
        id="tx-party"
        label={t('finance.counterparty')}
        value={fields.counterparty}
        onChange={(counterparty) => onChange({ counterparty })}
      />
      <TextField
        id="tx-desc"
        label={t('finance.description')}
        value={fields.description}
        onChange={(description) => onChange({ description })}
      />
    </>
  );
}
