import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { can, todayIstanbul } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { CheckField } from '../components/CheckField';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useSummaryState } from '../data/SummaryProvider';
import { reportFailure, useRecords } from '../data/useRecords';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { emptyAnimal, toNewAnimal, type NewAnimalFields } from './newAnimalForm';

/** Elle hayvan ekleme (küpe fotoğrafıyla toplu kurulum Faz 07'de). */
export function AddAnimalScreen() {
  const navigate = useNavigate();
  const records = useRecords();
  const state = useSummaryState();
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const today = todayIstanbul(new Date());
  const [f, setF] = useState<NewAnimalFields>(emptyAnimal);
  const [error, setError] = useState<string>();
  const [added, setAdded] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<NewAnimalFields>) => {
    setError(undefined);
    setAdded(undefined);
    setF((old) => ({ ...old, ...patch }));
  };

  if (role && !can(role, 'animal.createDelete'))
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
        <ScreenHeader title={t('today.addAnimal')} />
        <p className="t-body">{t('form.animal.notAllowed')}</p>
      </div>
    );

  // Aynı kısa numara uyarısı (engellemez: iki küpenin son 4 hanesi aynı olabilir).
  const short = f.earTag.replace(/\D/g, '').slice(-4);
  const twin =
    state.status === 'ready' && short.length === 4
      ? Object.values(state.summary.animals).find((a) => a.tag === short)
      : undefined;

  const save = () => {
    if (!records) return;
    const result = toNewAnimal(f, today);
    if ('error' in result) return setError(t(`form.animal.error.${result.error}`));
    setBusy(true);
    records
      .addAnimal(result.identity, result.history)
      .then((r) => {
        r.server.catch(reportFailure);
        setAdded(result.identity.name ?? result.identity.shortTag);
        setF(emptyAnimal);
      })
      .catch((e) => {
        reportFailure(e);
        setError(t('record.failed'));
      })
      .finally(() => setBusy(false));
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('today.addAnimal')} />
      {added && (
        <p role="status" className="t-title">
          {t('form.animal.added', { name: added })}
        </p>
      )}
      <TextField
        id="earTag"
        label={t('form.animal.earTag')}
        value={f.earTag}
        onChange={(earTag) => set({ earTag })}
      />
      {twin && (
        <p className="t-meta font-bold">
          {t('form.animal.twin', { name: twin.name ?? twin.tag ?? '' })}
        </p>
      )}
      <TextField
        id="name"
        label={t('form.animal.name')}
        value={f.name}
        onChange={(name) => set({ name })}
      />
      <SelectField
        id="sex"
        label={t('form.animal.sex')}
        value={f.sex}
        onChange={(sex) => set({ sex: sex as NewAnimalFields['sex'] })}
        options={(['female', 'male'] as const).map((s) => ({ value: s, label: t(`sex.${s}`) }))}
      />
      <TextField
        type="date"
        id="birth"
        label={t('form.animal.birth')}
        value={f.birthDate}
        max={today}
        onChange={(birthDate) => set({ birthDate })}
      />
      <TextField
        id="group"
        label={t('form.animal.group')}
        value={f.group}
        onChange={(group) => set({ group })}
      />
      {f.sex === 'female' && (
        <>
          <p className="t-meta text-steel-text">{t('form.animal.history')}</p>
          <TextField
            type="date"
            id="lastCalving"
            label={t('form.animal.lastCalving')}
            value={f.lastCalving}
            max={today}
            onChange={(lastCalving) => set({ lastCalving })}
          />
          <TextField
            type="date"
            id="lastInsemination"
            label={t('form.animal.lastInsemination')}
            value={f.lastInsemination}
            max={today}
            onChange={(lastInsemination) => set({ lastInsemination })}
          />
          <CheckField
            label={t('form.animal.pregnant')}
            checked={f.pregnant}
            onChange={(pregnant) => set({ pregnant })}
          />
          {f.pregnant && (
            <TextField
              type="date"
              id="checkDate"
              label={t('form.animal.checkDate')}
              value={f.checkDate}
              max={today}
              onChange={(checkDate) => set({ checkDate })}
            />
          )}
        </>
      )}
      {error && (
        <p role="alert" className="t-body font-bold">
          {error}
        </p>
      )}
      <BigButton disabled={busy} onClick={save}>
        {t('form.animal.save')}
      </BigButton>
      <BigButton variant="text" onClick={() => navigate('/')}>
        {t('form.animal.done')}
      </BigButton>
    </div>
  );
}
