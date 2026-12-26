import { useState } from 'react';
import {
  planMilkSession,
  type EventOf,
  type ISODate,
  type MilkCow,
  type MilkingSlot,
  type SessionPlan,
} from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';

interface Props {
  date: ISODate;
  milking: MilkingSlot;
  measurements: readonly { animalId: string; liters: number }[];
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
  const { date, milking, existing, cows, name } = props;
  const base = planMilkSession({ date, milking, measurements: props.measurements, existing, cows });
  const [edits, setEdits] = useState<Record<string, string>>({});

  const text = (id: string, liters: number) => edits[id] ?? String(liters).replace('.', ',');
  const values = base.rows.flatMap((r) => {
    const liters = parseLiters(text(r.animalId, r.liters));
    return liters === undefined ? [] : [{ animalId: r.animalId, liters }];
  });
  // Boşaltılan satır önceki kayıttan da çıkarılır.
  const removed = base.rows
    .filter((r) => parseLiters(text(r.animalId, r.liters)) === undefined)
    .map((r) => r.animalId);
  const final = planMilkSession({
    date,
    milking,
    measurements: values,
    existing,
    removed,
    cows,
  });
  const count = values.length;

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
            label={name(r.animalId)}
            inputMode="decimal"
            value={text(r.animalId, r.liters)}
            onChange={(v) => setEdits((e) => ({ ...e, [r.animalId]: v }))}
          />
          {r.carried && <p className="t-meta text-steel-text">{t('milking.review.carried')}</p>}
          {r.previous !== undefined && (
            <p className="t-meta text-steel-text">
              {t('milking.review.previous', { n: r.previous.toLocaleString('tr-TR') })}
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
        {t('milking.review.total', { litres: final.totalLiters.toLocaleString('tr-TR') })}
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
