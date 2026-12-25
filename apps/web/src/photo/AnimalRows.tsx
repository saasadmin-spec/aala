import { BULK_GROUPS, type BulkGroup, type BulkRowError } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';

export interface RowFields {
  key: string;
  earTag: string;
  name: string;
  group: BulkGroup;
  birthDate: string;
  lowConfidence: boolean;
}

export const newRow = (fields: Partial<RowFields> & { key: string }): RowFields => ({
  earTag: '',
  name: '',
  group: 'milking',
  birthDate: '',
  lowConfidence: false,
  ...fields,
});

interface Props {
  rows: RowFields[];
  onRows: (rows: RowFields[]) => void;
  errors: ReadonlyMap<string, BulkRowError>;
  today: string;
}

/** Fotoğraftan okunan hayvanlar: kullanıcı kontrol eder, grubu seçer. */
export function AnimalRows({ rows, onRows, errors, today }: Props) {
  const update = (key: string, patch: Partial<RowFields>) =>
    onRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <ul className="flex flex-col gap-4">
      {rows.map((row) => {
        const error = errors.get(row.key);
        return (
          <li key={row.key} className="flex flex-col gap-3 rounded-row border border-line p-3">
            {row.lowConfidence && (
              <p className="t-body rounded-row border-4 border-tag p-3 font-bold">
                {t('photo.lowConfidence')}
              </p>
            )}
            <TextField
              id={`tag-${row.key}`}
              label={t('form.animal.earTag')}
              value={row.earTag}
              autoCapitalize="characters"
              onChange={(earTag) => update(row.key, { earTag, lowConfidence: false })}
            />
            <TextField
              id={`name-${row.key}`}
              label={t('form.animal.name')}
              value={row.name}
              onChange={(name) => update(row.key, { name })}
            />
            <SelectField
              id={`group-${row.key}`}
              label={t('photo.group')}
              value={row.group}
              onChange={(group) => update(row.key, { group: group as BulkGroup })}
              options={BULK_GROUPS.map((g) => ({ value: g, label: t(`photo.group.${g}`) }))}
            />
            {row.group === 'calf' && (
              <TextField
                type="date"
                id={`birth-${row.key}`}
                label={t('form.animal.birth')}
                value={row.birthDate}
                max={today}
                onChange={(birthDate) => update(row.key, { birthDate })}
              />
            )}
            {error && (
              <p role="alert" className="t-body font-bold text-alarm">
                {t(`photo.error.${error}`)}
              </p>
            )}
            {rows.length > 1 && (
              <BigButton variant="text" onClick={() => onRows(rows.filter((r) => r !== row))}>
                {t('sheet.remove')}
              </BigButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}
