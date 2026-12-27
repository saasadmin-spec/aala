import { useState } from 'react';
import { parseHours, todayIstanbul, type EquipmentRecord } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import type { EventDraft } from '../data/records';
import { t } from '../i18n/t';

export type RecordKind = 'maintenance_done' | 'breakdown' | 'hour_meter';

interface Props {
  record: EquipmentRecord;
  kind: RecordKind;
  onSave: (draft: EventDraft) => void;
  onCancel: () => void;
}

/** Bakım, arıza ve sayaç kaydı: elle giriş (sesle giriş onay kartından gelir). */
export function RecordForm({ record, kind, onSave, onCancel }: Props) {
  const today = todayIstanbul(new Date());
  const plans = record.equipment.maintenancePlans;
  const [date, setDate] = useState(today);
  const [planId, setPlanId] = useState(plans[0]?.id ?? '');
  const [hours, setHours] = useState('');
  const [text, setText] = useState('');

  const value = parseHours(hours);
  const valid =
    !!date &&
    date <= today &&
    !Number.isNaN(value) &&
    (kind !== 'hour_meter' || value !== undefined) &&
    (kind !== 'breakdown' || !!text.trim());

  const save = () => {
    const plan = plans.find((p) => p.id === planId);
    const payload =
      kind === 'hour_meter'
        ? { hours: value }
        : kind === 'breakdown'
          ? { description: text.trim() }
          : {
              description: text.trim() || (plan?.title ?? t('equipment.event.repair')),
              ...(plan && { planId: plan.id }),
              ...(value !== undefined && { hours: value }),
            };
    onSave({
      type: kind,
      date,
      equipmentId: record.equipment.id,
      source: 'manual',
      payload,
    } as EventDraft);
  };

  return (
    <section className="flex flex-col gap-3" aria-label={t(`equipment.record.${kind}`)}>
      <h2 className="t-title">{t(`equipment.record.${kind}`)}</h2>
      {kind === 'maintenance_done' && (
        <SelectField
          id="record-plan"
          label={t('equipment.which')}
          value={planId}
          onChange={setPlanId}
          options={[
            ...plans.map((p) => ({ value: p.id, label: p.title })),
            { value: '', label: t('equipment.event.repair') },
          ]}
        />
      )}
      {kind !== 'hour_meter' && (
        <TextField
          id="record-text"
          label={t(kind === 'breakdown' ? 'equipment.problem' : 'equipment.note')}
          value={text}
          onChange={setText}
        />
      )}
      {kind !== 'breakdown' && (
        <TextField
          id="record-hours"
          label={t(kind === 'hour_meter' ? 'equipment.hours' : 'equipment.hoursOptional')}
          inputMode="decimal"
          value={hours}
          onChange={setHours}
        />
      )}
      <TextField
        id="record-date"
        type="date"
        label={t('equipment.date')}
        max={today}
        value={date}
        onChange={setDate}
      />
      <BigButton fullWidth disabled={!valid} onClick={save}>
        {t('equipment.save')}
      </BigButton>
      <BigButton variant="text" onClick={onCancel}>
        {t('settings.profile.cancel')}
      </BigButton>
    </section>
  );
}
