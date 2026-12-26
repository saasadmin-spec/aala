import { useState } from 'react';
import {
  planMilkSession,
  type EventOf,
  type ISODate,
  type MilkCow,
  type MilkingSlot,
  type SessionPlan,
  type Meter,
} from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';
import { amountText, totalText } from './amount';

interface Props {
  date: ISODate;
  milking: MilkingSlot;
  /** Bu oturumda söylenen değerler; ölçer varsa kg. */
  measurements: readonly { animalId: string; liters: number }[];
  meter?: Meter | undefined;
  existing: EventOf<'milk_session'> | undefined;
  cows: readonly MilkCow[];
  name: (animalId: string) => string;
  unresolved: number;
  onSave: (plan: SessionPlan, edited: boolean) => void;
  onBack: () => void;
}

export const parseLiters = (text: string): number | undefined => {
  const value = Number(text.trim().replace(',', '.'));
  return text.trim() && Number.isFinite(value) && value >= 0 ? value : undefined;
};

/** Tek onay listesi: litreler düzeltilebilir, boşaltılan satır kaydedilmez. */
export function MilkingReview(props: Props) {
  const { date, milking, existing, cows, name, meter } = props;
  const base = planMilkSession({
    date,
    milking,
    measurements: props.measurements,
    existing,
    cows,
    meter,
  });
  const [edits, setEdits] = useState<Record<string, string>>({});

  // Alanda okunan değer durur (ölçer varsa kg); eski litre kaydı dokunulmadıkça litredir.
  const reading = (r: { liters: number; kg?: number | undefined }) => r.kg ?? r.liters;
  const text = (r: { animalId: string; liters: number; kg?: number | undefined }) =>
    edits[r.animalId] ?? String(reading(r)).replace('.', ',');
  // Yalnızca söylenen ya da elle değiştirilen satırlar yeniden hesaplanır; gerisi olduğu gibi kalır.
  const values = base.rows.flatMap((r) => {
    if (r.carried && edits[r.animalId] === undefined) return [];
    const liters = parseLiters(text(r));
    return liters === undefined ? [] : [{ animalId: r.animalId, liters }];
  });
  // Boşaltılan satır önceki kayıttan da çıkarılır.
  const removed = base.rows
    .filter((r) => parseLiters(text(r)) === undefined)
    .map((r) => r.animalId);
  const final = planMilkSession({
    date,
    milking,
    measurements: values,
    existing,
    removed,
    cows,
    meter,
  });
  const count = base.rows.length - removed.length;
  const after = new Map(final.rows.map((r) => [r.animalId, r]));

  return (
    <div className="flex flex-col gap-3">
      <h2 className="t-title">{t('milking.review.title')}</h2>
      {existing && <p className="t-body">{t('milking.review.merge')}</p>}
      {props.unresolved > 0 && (
        <p role="alert" className="t-body text-alarm">
          {t('milking.review.unresolved', { n: props.unresolved })}
        </p>
      )}
      {base.rows.map((r) => (
        <div key={r.animalId} className="flex flex-col gap-1 rounded-row bg-surface p-3">
          <TextField
            id={`liters-${r.animalId}`}
            label={`${name(r.animalId)} (${
              meter && (r.kg !== undefined || edits[r.animalId] !== undefined) ? 'kg' : 'L'
            })`}
            inputMode="decimal"
            value={text(r)}
            onChange={(v) => setEdits((e) => ({ ...e, [r.animalId]: v }))}
          />
          {after.get(r.animalId)?.kg !== undefined && (
            <p className="t-body">{amountText(after.get(r.animalId)!)}</p>
          )}
          {r.carried && <p className="t-meta text-steel-text">{t('milking.review.carried')}</p>}
          {r.previous !== undefined && (
            <p className="t-meta text-steel-text">
              {t('milking.review.previous', { n: totalText(r.previous) })}
            </p>
          )}
          {r.warnings.map((w) => (
            <p key={w} className="t-meta text-alarm">
              {t(`milking.warning.${w}`)}
            </p>
          ))}
        </div>
      ))}
      {final.missing.length > 0 && (
        <p className="t-body">
          {t('milking.review.missing', { names: final.missing.map(name).join(', ') })}
        </p>
      )}
      <p className="t-title">
        {t('milking.review.total', { litres: totalText(final.totalLiters) })}
      </p>
      <BigButton
        fullWidth
        disabled={count === 0}
        onClick={() => props.onSave(final, Object.keys(edits).length > 0)}
      >
        {t('milking.review.save', { n: count })}
      </BigButton>
      <BigButton variant="text" onClick={props.onBack}>
        {t('milking.review.back')}
      </BigButton>
    </div>
  );
}
