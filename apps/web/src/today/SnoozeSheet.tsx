import { useState } from 'react';
import { addDays, type ISODate } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { Sheet } from '../components/Sheet';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';

interface Props {
  title: string;
  today: ISODate;
  onPick: (until: ISODate) => void;
  onClose: () => void;
}

export function SnoozeSheet({ title, today, onPick, onClose }: Props) {
  const [date, setDate] = useState('');
  return (
    <Sheet title={t('snooze.title')} onClose={onClose}>
      <p className="t-body">{title}</p>
      <BigButton variant="secondary" onClick={() => onPick(addDays(today, 1))}>
        {t('snooze.one')}
      </BigButton>
      <BigButton variant="secondary" onClick={() => onPick(addDays(today, 3))}>
        {t('snooze.three')}
      </BigButton>
      <TextField
        type="date"
        label={t('snooze.date')}
        value={date}
        min={addDays(today, 1)}
        onChange={setDate}
      />
      <BigButton disabled={date <= today} onClick={() => onPick(date)}>
        {t('snooze.confirm')}
      </BigButton>
    </Sheet>
  );
}
