import { useState } from 'react';
import { toBulkAnimals, type BulkRow, type BulkRowError, type ISODate } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { t } from '../i18n/t';
import { AnimalRows, type RowFields } from './AnimalRows';

interface Props {
  initial: RowFields[];
  today: ISODate;
  /** Kısa küpesi eşleşen kayıtlı hayvanların tam küpelerini getirir. */
  knownEarTags: (rows: readonly RowFields[]) => Promise<Record<string, string>>;
  onConfirm: (rows: Omit<BulkRow, 'id'>[], known: Record<string, string>) => void;
}

const toRow = (r: RowFields): BulkRow => ({
  id: r.key,
  earTag: r.earTag,
  group: r.group,
  ...(r.name.trim() && { name: r.name.trim() }),
  ...(r.group === 'calf' && r.birthDate && { birthDate: r.birthDate }),
});

/** Onay kartı: hiçbir hayvan bu düğmeye basılmadan yazılmaz (CLAUDE.md ilke 2). */
export function AnimalsCard({ initial, today, knownEarTags, onConfirm }: Props) {
  const [rows, setRows] = useState(initial);
  const [errors, setErrors] = useState<ReadonlyMap<string, BulkRowError>>(new Map());
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const known = await knownEarTags(rows);
      const bulk = rows.map(toRow);
      const result = toBulkAnimals(bulk, known, today);
      if (!result.ok) {
        setErrors(new Map(result.errors.map((e) => [e.id, e.error])));
        return;
      }
      onConfirm(
        bulk.map(({ id: _key, ...row }) => row),
        known,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AnimalRows
        rows={rows}
        today={today}
        errors={errors}
        onRows={(next) => {
          setRows(next);
          setErrors(new Map());
        }}
      />
      <BigButton fullWidth disabled={busy || rows.length === 0} onClick={() => void save()}>
        {t('photo.save', { n: rows.length })}
      </BigButton>
    </>
  );
}
