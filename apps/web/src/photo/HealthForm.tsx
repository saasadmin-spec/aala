import { useState } from 'react';
import type { AnimalView, ISODate } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import type { EventDraft } from '../data/records';
import { t } from '../i18n/t';
import { animalLabel } from '../today/taskText';

interface Props {
  animals: ReadonlyMap<string, AnimalView>;
  today: ISODate;
  onNext: (draft: EventDraft) => void;
}

/** Sağlık fotoğrafı: uygulama görüntüyü yorumlamaz; kullanıcı hayvanı seçer ve notunu yazar. */
export function HealthForm({ animals, today, onNext }: Props) {
  const [animalId, setAnimalId] = useState('');
  const [text, setText] = useState('');
  return (
    <>
      <p className="t-body">{t('photo.health.noDiagnosis')}</p>
      <SelectField
        id="health-animal"
        label={t('form.animal')}
        value={animalId}
        onChange={setAnimalId}
        options={[
          { value: '', label: t('form.choose') },
          ...[...animals].map(([value, a]) => ({ value, label: animalLabel(a) })),
        ]}
      />
      <TextField id="health-note" label={t('photo.health.note')} value={text} onChange={setText} />
      <BigButton
        fullWidth
        disabled={!animalId}
        onClick={() =>
          onNext({
            type: 'note',
            date: today,
            animalIds: [animalId],
            payload: { text: text.trim() || t('photo.health.defaultNote') },
            source: 'photo',
          } as EventDraft)
        }
      >
        {t('photo.health.next')}
      </BigButton>
    </>
  );
}
