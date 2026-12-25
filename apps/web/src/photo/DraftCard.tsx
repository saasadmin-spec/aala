import { useState } from 'react';
import { PhotoDraftSchema, type PhotoDraft } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';

const FIELDS = {
  invoice: ['supplier', 'date', 'total', 'vat'],
  equipment: ['brand', 'model', 'serialNo'],
} as const;
const NUMBERS = new Set(['total', 'vat']);

interface Props {
  draft: PhotoDraft;
  lowConfidence: readonly string[];
  onConfirm: (draft: PhotoDraft, changed: string[]) => void;
}

type Values = Record<string, string>;

const initial = (draft: PhotoDraft): Values => {
  const source = draft as unknown as Record<string, unknown>;
  return Object.fromEntries(FIELDS[draft.kind].map((f) => [f, String(source[f] ?? '')]));
};

/** Fatura ve plaka taslağının onay kartı. Emin okunamayan alanlar vurgulanır. */
export function DraftCard({ draft, lowConfidence, onConfirm }: Props) {
  const [values, setValues] = useState(() => initial(draft));
  const [lines, setLines] = useState(draft.kind === 'invoice' ? draft.lines : []);
  const [invalid, setInvalid] = useState(false);

  const save = () => {
    const filled = Object.fromEntries(
      Object.entries(values)
        .filter(([, v]) => v.trim())
        .map(([k, v]) => [k, NUMBERS.has(k) ? Number(v.replace(',', '.')) : v.trim()]),
    );
    const next = PhotoDraftSchema.safeParse({
      kind: draft.kind,
      ...filled,
      ...(draft.kind === 'invoice' && { lines }),
    });
    if (!next.success) return setInvalid(true);
    const before = initial(draft);
    onConfirm(
      next.data,
      Object.keys(values).filter((k) => values[k] !== before[k]),
    );
  };

  return (
    <>
      <p className="t-meta text-steel-text">{t(`photo.draft.${draft.kind}`)}</p>
      {FIELDS[draft.kind].map((field) => (
        <div
          key={field}
          className={lowConfidence.includes(field) ? 'rounded-row border-4 border-tag p-3' : ''}
        >
          {lowConfidence.includes(field) && <p className="t-body font-bold">{t('photo.check')}</p>}
          <TextField
            id={`draft-${field}`}
            type={field === 'date' ? 'date' : 'text'}
            inputMode={NUMBERS.has(field) ? 'decimal' : 'text'}
            label={t(`photo.field.${field}`)}
            value={values[field]!}
            onChange={(v) => {
              setInvalid(false);
              setValues({ ...values, [field]: v });
            }}
          />
        </div>
      ))}
      {lines.length > 0 && (
        <ul className="flex flex-col gap-2">
          {lines.map((line, i) => (
            <li key={i} className="flex items-center justify-between gap-3">
              <span className="t-body">
                {[line.name, line.quantity, line.unit, line.amount && `${line.amount} TL`]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <BigButton variant="text" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                {t('sheet.remove')}
              </BigButton>
            </li>
          ))}
        </ul>
      )}
      {invalid && (
        <p role="alert" className="t-body font-bold text-alarm">
          {t('photo.draft.invalid')}
        </p>
      )}
      <BigButton fullWidth onClick={save}>
        {t('photo.draft.save')}
      </BigButton>
    </>
  );
}
