import { useState } from 'react';
import { PhotoDraftSchema, type PhotoDraft } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import { t } from '../i18n/t';

const FIELDS = ['brand', 'model', 'serialNo'] as const;

interface Props {
  draft: PhotoDraft;
  lowConfidence: readonly string[];
  onConfirm: (draft: PhotoDraft, changed: string[]) => void;
}

type Values = Record<string, string>;

const initial = (draft: PhotoDraft): Values => {
  const source = draft as unknown as Record<string, unknown>;
  return Object.fromEntries(FIELDS.map((f) => [f, String(source[f] ?? '')]));
};

/** Ekipman plakası taslağının onay kartı. Emin okunamayan alanlar vurgulanır. */
export function DraftCard({ draft, lowConfidence, onConfirm }: Props) {
  const [values, setValues] = useState(() => initial(draft));
  const [invalid, setInvalid] = useState(false);

  const save = () => {
    const filled = Object.fromEntries(
      Object.entries(values)
        .filter(([, v]) => v.trim())
        .map(([k, v]) => [k, v.trim()]),
    );
    const next = PhotoDraftSchema.safeParse({ kind: draft.kind, ...filled });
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
      {FIELDS.map((field) => (
        <div
          key={field}
          className={lowConfidence.includes(field) ? 'rounded-row border-4 border-tag p-3' : ''}
        >
          {lowConfidence.includes(field) && <p className="t-body font-bold">{t('photo.check')}</p>}
          <TextField
            id={`draft-${field}`}
            label={t(`photo.field.${field}`)}
            value={values[field]!}
            onChange={(v) => {
              setInvalid(false);
              setValues({ ...values, [field]: v });
            }}
          />
        </div>
      ))}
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
