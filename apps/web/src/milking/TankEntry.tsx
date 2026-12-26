import { useState } from 'react';
import { allowedMilkings, todayIstanbul, type MilkingSlot, type Settings } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import type { EventDraft } from '../data/records';
import { reportFailure, useRecords } from '../data/useRecords';
import { t } from '../i18n/t';
import { ConfirmRecord } from '../record/ConfirmRecord';
import { parseLiters } from './MilkingReview';

/** Tank sütü hızlı girişi. Aynı gün ve sağımın kaydı varsa yenisi onun yerine geçer (K030). */
export function TankEntry({ milkingsPerDay }: { milkingsPerDay: Settings['milkingsPerDay'] }) {
  const records = useRecords();
  const today = todayIstanbul(new Date());
  const [text, setText] = useState('');
  const [milking, setMilking] = useState<MilkingSlot>('day');
  const [pending, setPending] = useState<EventDraft>();
  const [saved, setSaved] = useState<string>();
  const liters = parseLiters(text);

  const review = () => {
    if (liters === undefined) return;
    setSaved(undefined);
    setPending({
      type: 'herd_milk_total',
      date: today,
      source: 'manual',
      payload: { liters, milking },
    } as EventDraft);
  };

  // Önceki kaydın yerine geçme uyarısı onay kartında, birleştirme kayıt servisindedir.
  const save = async (draft: EventDraft) => {
    if (!records) return;
    setPending(undefined);
    const { liters: n } = draft.payload as { liters: number };
    try {
      const written = await records.commitRecord([draft]);
      void written.server.catch(reportFailure);
      setText('');
      setSaved(t('milking.saved', { litres: n.toLocaleString('tr-TR') }));
    } catch (e) {
      reportFailure(e);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <h2 className="t-title">{t('milking.tank.title')}</h2>
      {saved && (
        <p role="status" className="t-title">
          {saved}
        </p>
      )}
      <SelectField
        id="tank-slot"
        label={t('milking.tank.slot')}
        value={milking}
        onChange={(v) => setMilking(v as MilkingSlot)}
        options={allowedMilkings(milkingsPerDay).map((value) => ({
          value,
          label: t(`milking.slot.${value}`),
        }))}
      />
      <TextField
        id="tank-liters"
        label={t('milking.tank.liters')}
        inputMode="decimal"
        value={text}
        onChange={setText}
      />
      <BigButton
        variant="secondary"
        fullWidth
        disabled={liters === undefined || !records}
        onClick={review}
      >
        {t('milking.tank.save')}
      </BigButton>
      {pending && (
        <ConfirmRecord
          drafts={[pending]}
          animals={new Map()}
          today={today}
          onConfirm={([draft]) => void save(draft!)}
          onCancel={() => setPending(undefined)}
        />
      )}
    </section>
  );
}
