import { useState } from 'react';
import {
  FIELD_TYPES,
  harvestBlockedUntil,
  harvestKg,
  toFieldEvent,
  type DomainEvent,
  type FeedItem,
  type FieldInput,
  type FieldType,
  type Season,
} from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';
import { dateLabel } from '../today/dates';

const PRODUCT: Partial<Record<FieldType, 'product' | 'method' | 'service' | 'harvest'>> = {
  tillage: 'method',
  sowing: 'product',
  fertilizing: 'product',
  spraying: 'product',
  harvest: 'harvest',
  service_purchase: 'service',
};

interface Props {
  initial: FieldInput;
  season?: Season;
  events: readonly DomainEvent[];
  feeds: readonly FeedItem[];
  /** Tutar alanı yalnızca finans yetkisi olana gösterilir. */
  money: boolean;
  today: string;
  submitLabel: string;
  onSubmit: (input: FieldInput) => void;
  onCancel?: () => void;
}

export function FieldForm(props: Props) {
  const { season, events, feeds, money, today, onSubmit, onCancel } = props;
  const [input, setInput] = useState(props.initial);
  const set = (patch: Partial<FieldInput>) => setInput({ ...input, ...patch });
  const { type } = input;
  const product = PRODUCT[type];
  const blocked =
    type === 'harvest' || type === 'mowing' ? harvestBlockedUntil(events, input.date) : undefined;
  // Geçerlilik denetimi olay şemasıyla aynı; kimlikler yer tutucu.
  const valid = !!toFieldEvent(input, {
    eventId: 'x',
    parcelId: 'x',
    ...(season && { season }),
    source: 'manual',
    createdBy: 'x',
    createdAt: `${today}T00:00:00+03:00`,
  });
  const units =
    type === 'harvest' ? (['bale', 'ton', 'kg'] as const) : (['kg', 'bag', 'liter'] as const);

  return (
    <section className="flex flex-col gap-3">
      <SelectField
        id="field-type"
        label={t('field.type')}
        value={type}
        onChange={(v) => set({ type: v as FieldType, unit: v === 'harvest' ? 'ton' : 'kg' })}
        options={FIELD_TYPES.map((value) => ({ value, label: t(`field.type.${value}`) }))}
      />
      <TextField
        id="field-date"
        type="date"
        max={today}
        label={t('finance.date')}
        value={input.date}
        onChange={(date) => set({ date })}
      />
      {product && (
        <TextField
          id="field-product"
          label={t(`field.product.${product}`)}
          value={input.product}
          onChange={(v) => set({ product: v })}
        />
      )}
      {(type === 'fertilizing' || type === 'harvest') && (
        <>
          <TextField
            id="field-quantity"
            inputMode="decimal"
            label={t('field.quantity')}
            value={input.quantity}
            onChange={(quantity) => set({ quantity })}
          />
          <SelectField
            id="field-unit"
            label={t('field.unit')}
            value={input.unit}
            onChange={(v) => set({ unit: v as FieldInput['unit'] })}
            options={units.map((value) => ({ value, label: t(`field.unit.${value}`) }))}
          />
        </>
      )}
      {type === 'harvest' && input.unit === 'bale' && (
        <TextField
          id="field-bale"
          inputMode="decimal"
          label={t('field.baleKg')}
          value={input.baleKg}
          onChange={(baleKg) => set({ baleKg })}
        />
      )}
      {type === 'harvest' && feeds.length > 0 && (
        <>
          <SelectField
            id="field-feed"
            label={t('field.feed')}
            value={input.feedItemId}
            onChange={(feedItemId) => set({ feedItemId })}
            options={[
              { value: '', label: t('field.feed.none') },
              ...feeds.map((f) => ({ value: f.id, label: f.name })),
            ]}
          />
          {input.feedItemId && !harvestKg(input) && (
            <p className="t-meta text-steel-text">{t('field.feed.needsKg')}</p>
          )}
        </>
      )}
      {type === 'irrigation' && (
        <TextField
          id="field-hours"
          inputMode="decimal"
          label={t('field.hours')}
          value={input.quantity}
          onChange={(quantity) => set({ quantity })}
        />
      )}
      {type === 'spraying' && (
        <TextField
          id="field-phi"
          inputMode="numeric"
          label={t('field.phi')}
          value={input.preHarvestDays}
          onChange={(preHarvestDays) => set({ preHarvestDays })}
        />
      )}
      {money && (
        <TextField
          id="field-cost"
          inputMode="decimal"
          label={t('field.cost')}
          value={input.cost}
          onChange={(cost) => set({ cost })}
        />
      )}
      {blocked && (
        <p role="alert" className="t-body text-alarm">
          {t('field.blocked', { date: dateLabel(blocked, today) })}
        </p>
      )}
      <BigButton fullWidth disabled={!valid || input.date > today} onClick={() => onSubmit(input)}>
        {props.submitLabel}
      </BigButton>
      {onCancel && (
        <BigButton variant="text" onClick={onCancel}>
          {t('settings.profile.cancel')}
        </BigButton>
      )}
    </section>
  );
}
