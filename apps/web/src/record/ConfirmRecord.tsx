import { useState } from 'react';
import { validateDraft, type AnimalView, type ISODate, type Summary } from '@suru/domain';
import { ConfirmationSheet } from '../components/ConfirmationSheet';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import type { EventDraft } from '../data/records';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { dateLabel } from '../today/dates';

export interface ConfirmChoice {
  label: string;
  /** Seçilince taslaklara uygulanır ve kaydedilir. */
  apply: (draft: EventDraft) => EventDraft;
}

interface Props {
  drafts: EventDraft[];
  animals: ReadonlyMap<string, AnimalView | Summary['animals'][string]>;
  today: ISODate;
  choices?: ConfirmChoice[];
  /** Kayıt yazmadan ikinci seçenek (ör. "Yalnızca kapat"). */
  secondary?: { label: string; onPick: () => void };
  onConfirm: (drafts: EventDraft[]) => void;
  onCancel: () => void;
}

const sentence = (d: EventDraft) => t(`event.${d.type}` as TrKey);

/** Yapay zekâ ya da form çıktısı yalnızca bu karttan geçerek yazılır (CLAUDE.md ilke 2). */
export function ConfirmRecord(props: Props) {
  const { animals, today, choices, secondary, onConfirm, onCancel } = props;
  const [drafts, setDrafts] = useState(props.drafts);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const checks = drafts.map((d) => validateDraft(d, animals.get(d.animalIds?.[0] ?? ''), today));
  const issues = [...new Set(checks.flatMap((c) => [...c.errors, ...c.warnings]))];
  const blocked = checks.some((c) => c.errors.length > 0) || drafts.length === 0;
  const save = (next: EventDraft[]) => {
    setBusy(true);
    onConfirm(next);
  };
  const setDate = (i: number, date: string) =>
    setDrafts(drafts.map((d, j) => (j === i ? { ...d, date } : d)));

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <div aria-hidden="true" className="absolute inset-0 bg-ink opacity-40" />
      <div className="relative flex max-h-full w-full max-w-xl items-end">
        <ConfirmationSheet
          rows={drafts.map((d, i) => {
            const animal = animals.get(d.animalIds?.[0] ?? '');
            return {
              id: String(i),
              shortTag: animal?.tag ?? '—',
              stage: animal?.stage ?? 'suckling_calf',
              sentence: animal?.name ? `${animal.name}: ${sentence(d)}` : sentence(d),
              dateLabel: dateLabel(d.date, today),
            };
          })}
          notes={issues.map((i) => t(`issue.${i}`))}
          disabled={busy || blocked}
          {...(choices && {
            choices: choices.map((c) => ({
              label: c.label,
              onPick: () => save(drafts.map(c.apply)),
            })),
          })}
          onConfirm={() => save(drafts)}
          {...(!editing && { onEdit: () => setEditing(true) })}
          onCancel={onCancel}
        >
          {editing &&
            drafts.map((d, i) => (
              <div key={i} className="mt-3 flex items-end gap-3">
                <TextField
                  type="date"
                  id={`date-${i}`}
                  label={`${sentence(d)}: ${t('record.date')}`}
                  value={d.date}
                  max={today}
                  onChange={(v) => v && setDate(i, v)}
                  className="flex-1"
                />
                {drafts.length > 1 && (
                  <BigButton
                    variant="text"
                    onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}
                  >
                    {t('sheet.remove')}
                  </BigButton>
                )}
              </div>
            ))}
          {secondary && (
            <BigButton variant="secondary" fullWidth onClick={secondary.onPick} className="mt-3">
              {secondary.label}
            </BigButton>
          )}
        </ConfirmationSheet>
      </div>
    </div>
  );
}
