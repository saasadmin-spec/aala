import { useState } from 'react';
import {
  CROP_TEMPLATES,
  CROPS,
  parseAmount,
  type Crop,
  type Parcel,
  type Season,
} from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';

interface Props {
  id: string;
  parcel: Parcel;
  /** Aynı ürünün önceki sezonunda düzenlenen takvim yenisine taşınır. */
  previous: readonly Season[];
  today: string;
  onSave: (season: Season) => void;
  onCancel: () => void;
}

export const cropLabel = (crop: string) =>
  (CROPS as readonly string[]).includes(crop) ? t(`crop.${crop}` as TrKey) : crop;

export function SeasonForm({ id, parcel, previous, today, onSave, onCancel }: Props) {
  const [crop, setCrop] = useState<Crop>('silage_corn');
  const [sowingDate, setSowingDate] = useState('');
  const [area, setArea] = useState(String(parcel.areaDecare).replace('.', ','));
  const size = parseAmount(area);

  const save = () => {
    const last = [...previous]
      .filter((s) => s.crop === crop && s.plan?.length)
      .sort((a, b) => b.year - a.year)[0];
    onSave({
      id,
      parcelId: parcel.id,
      year: Number((sowingDate || today).slice(0, 4)),
      crop,
      ...(sowingDate && { sowingDate }),
      areaDecare: size!,
      status: sowingDate && sowingDate <= today ? 'active' : 'planned',
      plan:
        last?.plan ??
        CROP_TEMPLATES[crop].map(({ key, ...step }) => ({
          ...step,
          title: t(`crop.step.${key}` as TrKey),
        })),
    });
  };

  return (
    <section className="flex flex-col gap-3">
      <SelectField
        id="season-crop"
        label={t('season.crop')}
        value={crop}
        onChange={(v) => setCrop(v as Crop)}
        options={CROPS.map((value) => ({ value, label: cropLabel(value) }))}
      />
      <TextField
        id="season-sowing"
        type="date"
        label={t('season.sowingDate')}
        value={sowingDate}
        onChange={setSowingDate}
      />
      <TextField
        id="season-area"
        inputMode="decimal"
        label={t('parcel.area')}
        value={area}
        onChange={setArea}
      />
      <p className="t-meta text-steel-text">{t('season.template.note')}</p>
      <BigButton fullWidth disabled={!size} onClick={save}>
        {t('season.save')}
      </BigButton>
      <BigButton variant="text" onClick={onCancel}>
        {t('settings.profile.cancel')}
      </BigButton>
    </section>
  );
}
