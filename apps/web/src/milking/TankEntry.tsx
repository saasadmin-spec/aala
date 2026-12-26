import { useState } from 'react';
import {
  allowedMilkings,
  findMilkRecord,
  todayIstanbul,
  type MilkingSlot,
  type Settings,
} from '@suru/domain';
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
  const [pending, setPending] = useState<{ draft: EventDraft; replaced?: number | undefined }>();
  const [saved, setSaved] = useState<string>();
  const liters = parseLiters(text);

  const existingFor = async (date: string, slot: MilkingSlot | undefined) => {
    const { events } = await records!.milkContext(date, []);
    return findMilkRecord(events, 'herd_milk_total', date, slot);
  };

  const review = async () => {
    if (!records || liters === undefined) return;
    try {
      const existing = await existingFor(today, milking);
      setSaved(undefined);
      setPending({
        draft: {
          type: 'herd_milk_total',
          date: today,
          source: 'manual',
          payload: { liters, milking },
        } as EventDraft,
        replaced: existing?.payload.liters,
      });
    } catch (e) {
      reportFailure(e);
    }
  };

  const save = async (draft: EventDraft) => {
    if (!records) return;
    setPending(undefined);
    const { liters: n, milking: slot } = draft.payload as { liters: number; milking?: MilkingSlot };
    try {
      // Kartta tarih değiştirilmiş olabilir: önceki kayıt yeniden aranır.
      const existing = await existingFor(draft.date, slot);
      const written = existing
        ? await records.correctEvent(existing.id, draft)
        : await records.commitRecord([draft]);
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
        onClick={() => void review()}
      >
        {t('milking.tank.save')}
      </BigButton>
      {pending && (
        <ConfirmRecord
          drafts={[pending.draft]}
          animals={new Map()}
          today={today}
          {...(pending.replaced !== undefined && {
            extraNotes: [
              t('milking.tank.replaces', { n: pending.replaced.toLocaleString('tr-TR') }),
            ],
          })}
          onConfirm={([draft]) => void save(draft!)}
          onCancel={() => setPending(undefined)}
        />
      )}
    </section>
  );
}
