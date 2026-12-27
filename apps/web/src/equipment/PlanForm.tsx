import { useState } from 'react';
import {
  todayIstanbul,
  toMaintenancePlan,
  type EquipmentType,
  type MaintenancePlan,
  type PlanFields,
} from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';

/** Yalnızca bakım ADI önerileri (docs/05). Aralıkları kullanıcı girer. TODO(uzman). */
const SUGGESTIONS: Partial<Record<EquipmentType, TrKey[]>> = {
  milking_unit: ['equipment.suggest.liners', 'equipment.suggest.vacuumOil'],
  milk_tank: ['equipment.suggest.condenser'],
  mixer_wagon: ['equipment.suggest.blades', 'equipment.suggest.grease'],
};

interface Props {
  type: EquipmentType;
  plan: MaintenancePlan | undefined;
  newId: string;
  onSave: (plan: MaintenancePlan) => void;
  onRemove?: () => void;
  onCancel: () => void;
}

export function PlanForm({ type, plan, newId, onSave, onRemove, onCancel }: Props) {
  const today = todayIstanbul(new Date());
  const [fields, setFields] = useState<PlanFields>({
    title: plan?.title ?? '',
    intervalDays: plan?.intervalDays?.toString() ?? '',
    intervalHours: plan?.intervalHours?.toString() ?? '',
    lastDoneDate: plan ? (plan.lastDoneDate ?? '') : today,
    lastDoneHours: plan?.lastDoneHours?.toString() ?? '',
  });
  const set = (patch: Partial<PlanFields>) => setFields((f) => ({ ...f, ...patch }));
  const draft = toMaintenancePlan(plan?.id ?? newId, fields);
  const number = (key: keyof PlanFields, label: TrKey) => (
    <TextField
      id={`plan-${key}`}
      label={t(label)}
      inputMode="numeric"
      value={fields[key]}
      onChange={(v) => set({ [key]: v })}
    />
  );

  return (
    <section className="flex flex-col gap-3" aria-label={t('equipment.plan')}>
      <h2 className="t-title">{t(plan ? 'equipment.plan.edit' : 'equipment.plan.add')}</h2>
      {!plan && (
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS[type]?.map((key) => (
            <BigButton key={key} variant="secondary" onClick={() => set({ title: t(key) })}>
              {t(key)}
            </BigButton>
          ))}
        </div>
      )}
      <TextField
        id="plan-title"
        label={t('equipment.plan.title')}
        value={fields.title}
        onChange={(title) => set({ title })}
      />
      <p className="t-meta text-steel-text">{t('equipment.plan.hint')}</p>
      {number('intervalDays', 'equipment.plan.days')}
      {number('intervalHours', 'equipment.plan.hours')}
      <TextField
        id="plan-last"
        type="date"
        label={t('equipment.plan.lastDate')}
        max={today}
        value={fields.lastDoneDate}
        onChange={(lastDoneDate) => set({ lastDoneDate })}
      />
      {fields.intervalHours.trim() && number('lastDoneHours', 'equipment.plan.lastHours')}
      <BigButton fullWidth disabled={!draft} onClick={() => draft && onSave(draft)}>
        {t('equipment.save')}
      </BigButton>
      {onRemove && (
        <BigButton variant="text" onClick={onRemove}>
          {t('equipment.plan.remove')}
        </BigButton>
      )}
      <BigButton variant="text" onClick={onCancel}>
        {t('settings.profile.cancel')}
      </BigButton>
    </section>
  );
}
