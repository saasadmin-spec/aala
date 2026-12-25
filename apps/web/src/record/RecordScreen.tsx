import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FEMALE_ONLY_EVENTS, todayIstanbul, viewSummary } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { CheckField } from '../components/CheckField';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import type { EventDraft } from '../data/records';
import { useSummaryState } from '../data/SummaryProvider';
import { reportFailure, useRecords } from '../data/useRecords';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { ScreenHeader } from '../shells/ScreenHeader';
import { animalLabel } from '../today/taskText';
import { ConfirmRecord } from './ConfirmRecord';
import { emptyRecord, FORM_EVENT_TYPES, toDraft, type RecordFields } from './formDraft';

/** Elle kayıt: ses gelene kadar (Faz 06) mikrofonun açtığı yedek form. */
export function RecordScreen() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const state = useSummaryState();
  const records = useRecords();
  const today = todayIstanbul(new Date());
  const view = useMemo(
    () => (state.status === 'ready' ? viewSummary(state.summary, today) : undefined),
    [state, today],
  );
  const [f, setF] = useState<RecordFields>(() => ({
    ...emptyRecord(today),
    animalId: params.get('hayvan') ?? '',
  }));
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState<EventDraft>();
  const set = (patch: Partial<RecordFields>) => {
    setError(undefined);
    setF((old) => ({ ...old, ...patch }));
  };

  const animals = new Map(view?.animals.map((a) => [a.id, a]));
  const male = animals.get(f.animalId)?.male;
  const types = FORM_EVENT_TYPES.filter((type) => !male || !FEMALE_ONLY_EVENTS.has(type));
  const sorted = [...(view?.animals ?? [])].sort((a, b) =>
    animalLabel(a).localeCompare(animalLabel(b), 'tr'),
  );

  const next = () => {
    const result = toDraft(f);
    if ('error' in result) setError(t(`form.error.${result.error}`));
    else setPending(result.draft);
  };

  const save = (drafts: EventDraft[]) => {
    if (!records) return;
    records
      .commitRecord(drafts)
      .then((committed) => {
        committed.server.catch(reportFailure);
        navigate('/');
      })
      .catch((e) => {
        reportFailure(e);
        navigate('/');
      });
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('form.record.title')} />
      <p className="t-meta text-steel-text">{t('form.record.hint')}</p>
      <SelectField
        id="animal"
        label={t('form.animal')}
        value={f.animalId}
        onChange={(animalId) => set({ animalId, type: 'heat_observed' })}
        options={[
          { value: '', label: t('form.choose') },
          ...sorted.map((a) => ({ value: a.id, label: animalLabel(a) })),
        ]}
      />
      <SelectField
        id="type"
        label={t('form.type')}
        value={types.includes(f.type) ? f.type : types[0]!}
        onChange={(type) => set({ type: type as RecordFields['type'] })}
        options={types.map((type) => ({ value: type, label: t(`event.${type}` as TrKey) }))}
      />
      <TextField
        type="date"
        id="date"
        label={t('form.date')}
        value={f.date}
        max={today}
        onChange={(date) => set({ date })}
      />
      {f.type === 'pregnancy_check' && (
        <SelectField
          id="result"
          label={t('form.result')}
          value={f.result}
          onChange={(result) => set({ result: result as RecordFields['result'] })}
          options={(['positive', 'negative', 'uncertain'] as const).map((r) => ({
            value: r,
            label: t(`pregnancy.${r}`),
          }))}
        />
      )}
      {f.type === 'treatment' && (
        <>
          <TextField
            id="complaint"
            label={t('form.complaint')}
            value={f.complaint}
            onChange={(complaint) => set({ complaint })}
          />
          <TextField
            id="drug"
            label={t('form.drug')}
            value={f.drug}
            onChange={(drug) => set({ drug })}
          />
          <CheckField
            label={t('form.byVet')}
            checked={f.byVet}
            onChange={(byVet) => set({ byVet })}
          />
          <p className="t-meta text-steel-text">{t('form.withdrawal.hint')}</p>
          <TextField
            type="date"
            id="milk"
            label={t('form.withdrawal.milk')}
            value={f.milkUntil}
            onChange={(milkUntil) => set({ milkUntil })}
          />
          <TextField
            type="date"
            id="meat"
            label={t('form.withdrawal.meat')}
            value={f.meatUntil}
            onChange={(meatUntil) => set({ meatUntil })}
          />
        </>
      )}
      {f.type === 'weight' && (
        <TextField
          id="kg"
          label={t('form.kg')}
          inputMode="decimal"
          value={f.kg}
          onChange={(kg) => set({ kg })}
        />
      )}
      {f.type === 'note' && (
        <TextField
          id="text"
          label={t('form.note')}
          value={f.text}
          onChange={(text) => set({ text })}
        />
      )}
      {f.type === 'group_move' && (
        <TextField
          id="group"
          label={t('form.group')}
          value={f.group}
          onChange={(group) => set({ group })}
        />
      )}
      {f.type === 'calving' && (
        <>
          <SelectField
            id="calfSex"
            label={t('form.calfSex')}
            value={f.calfSex}
            onChange={(calfSex) => set({ calfSex: calfSex as RecordFields['calfSex'] })}
            options={(['female', 'male'] as const).map((s) => ({
              value: s,
              label: t(`calf.${s}`),
            }))}
          />
          <TextField
            id="calfTag"
            label={t('form.calfTag')}
            value={f.calfTag}
            onChange={(calfTag) => set({ calfTag })}
          />
          <TextField
            id="calfName"
            label={t('form.calfName')}
            value={f.calfName}
            onChange={(calfName) => set({ calfName })}
          />
          <CheckField
            label={t('form.stillborn')}
            checked={f.stillborn}
            onChange={(stillborn) => set({ stillborn })}
          />
        </>
      )}
      {error && (
        <p role="alert" className="t-body font-bold">
          {error}
        </p>
      )}
      <BigButton onClick={next}>{t('form.next')}</BigButton>
      {pending && (
        <ConfirmRecord
          drafts={[pending]}
          animals={animals}
          today={today}
          onConfirm={save}
          onCancel={() => setPending(undefined)}
        />
      )}
    </div>
  );
}
