import { useState } from 'react';
import { SEASON_STEP_TYPES, type Season } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';

type Step = NonNullable<Season['plan']>[number];
type Row = Omit<Step, 'day'> & { day: string };

interface Props {
  season: Season;
  onSave: (season: Season) => void;
  onCancel: () => void;
}

/** Sezonun işlem takvimi ve ekim tarihi: her satır değiştirilir, eklenir, silinir. */
export function PlanEditor({ season, onSave, onCancel }: Props) {
  const [sowingDate, setSowingDate] = useState(season.sowingDate ?? '');
  const [rows, setRows] = useState<Row[]>(
    (season.plan ?? []).map((s) => ({ ...s, day: String(s.day) })),
  );
  const set = (id: string, patch: Partial<Row>) =>
    setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const valid = rows.every(
    (r) => r.title.trim() && /^\d{1,3}$/.test(r.day) && Number(r.day) <= 730,
  );

  return (
    <section className="flex flex-col gap-3">
      <p className="t-meta text-steel-text">{t('season.template.note')}</p>
      <TextField
        id="plan-sowing"
        type="date"
        label={t('season.sowingDate')}
        value={sowingDate}
        onChange={setSowingDate}
      />
      {rows.map((r, i) => (
        <fieldset key={r.id} className="flex flex-col gap-2 rounded-row border border-line p-3">
          <legend className="t-meta px-1">{t('season.step.n', { n: i + 1 })}</legend>
          <TextField
            id={`step-title-${i}`}
            label={t('season.step.title')}
            value={r.title}
            onChange={(title) => set(r.id, { title })}
          />
          <SelectField
            id={`step-type-${i}`}
            label={t('field.type')}
            value={r.type}
            onChange={(v) => set(r.id, { type: v as Step['type'] })}
            options={SEASON_STEP_TYPES.map((value) => ({ value, label: t(`field.type.${value}`) }))}
          />
          <TextField
            id={`step-day-${i}`}
            inputMode="numeric"
            label={t('season.step.day')}
            value={r.day}
            onChange={(day) => set(r.id, { day })}
          />
          <BigButton variant="text" onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>
            {t('season.step.remove')}
          </BigButton>
        </fieldset>
      ))}
      <BigButton
        variant="secondary"
        fullWidth
        disabled={rows.length >= 30}
        onClick={() =>
          setRows([...rows, { id: `own-${Date.now()}`, title: '', type: 'irrigation', day: '0' }])
        }
      >
        {t('season.step.add')}
      </BigButton>
      <BigButton
        fullWidth
        disabled={!valid}
        onClick={() => {
          const rest = { ...season };
          delete rest.sowingDate;
          onSave({
            ...rest,
            ...(sowingDate && { sowingDate }),
            plan: rows.map((r) => ({ ...r, title: r.title.trim(), day: Number(r.day) })),
          });
        }}
      >
        {t('season.plan.save')}
      </BigButton>
      <BigButton variant="text" onClick={onCancel}>
        {t('settings.profile.cancel')}
      </BigButton>
    </section>
  );
}
