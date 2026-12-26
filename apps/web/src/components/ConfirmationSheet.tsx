import type { ReactNode } from 'react';
import { t } from '../i18n/t';
import { BigButton } from './BigButton';
import { EarTag } from './EarTag';
import type { Stage } from './stages';

export interface ConfirmationRow {
  id: string;
  /** Hayvana bağlı olmayan kayıtta (ör. tank sütü) küpe gösterilmez. */
  tag?: { shortTag: string; stage: Stage };
  sentence: string;
  dateLabel: string;
  /** Yazılacak ayrıntılar (litre, sonuç, ilaç…). */
  detail?: string;
  /** Düşük güvenli alan: kızıl değil, kesikli alt çizgi (dikkat, alarm değil). */
  lowConfidence?: boolean;
}

interface Props {
  rows: ConfirmationRow[];
  onConfirm?: () => void;
  onEdit?: () => void;
  onCancel?: () => void;
  /** Sesli kayıtta duyulan cümle. */
  heard?: string;
  /** Uyarı ve hata cümleleri. */
  notes?: string[];
  /** Verilirse "Onayla" yerine bu seçenekler gösterilir (seçim onaydır). */
  choices?: { label: string; onPick: () => void }[];
  disabled?: boolean;
  /** Düzeltme alanları. */
  children?: ReactNode;
}

/** Onay kartı: alttan açılan sayfa; her olay bir satır (docs/09). */
export function ConfirmationSheet({
  rows,
  onConfirm,
  onEdit,
  onCancel,
  heard,
  notes = [],
  choices,
  disabled = false,
  children,
}: Props) {
  return (
    <section
      role="dialog"
      aria-label={t('sheet.title')}
      className="max-h-full w-full overflow-y-auto rounded-t-sheet bg-surface p-gutter shadow-sheet"
    >
      {heard && <p className="t-meta mb-3 text-steel-text">{t('sheet.heard', { text: heard })}</p>}
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex items-center gap-3 border-b border-line pb-3 last:border-b-0"
          >
            {row.tag && <EarTag size="sm" {...row.tag} />}
            <div>
              <p
                className={`t-title ${row.lowConfidence ? 'underline decoration-dashed decoration-2 underline-offset-4' : ''}`}
              >
                {row.sentence}
              </p>
              {row.detail && <p className="t-body">{row.detail}</p>}
              <p className="t-meta text-steel-text">{row.dateLabel}</p>
            </div>
          </li>
        ))}
      </ul>
      {children}
      {notes.map((note) => (
        <p key={note} role="alert" className="t-body mt-3 font-bold">
          {note}
        </p>
      ))}
      {choices && (
        <div className="mt-4 flex flex-col gap-3">
          {choices.map((c) => (
            <BigButton key={c.label} fullWidth disabled={disabled} onClick={c.onPick}>
              {c.label}
            </BigButton>
          ))}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!choices && (
          <BigButton fullWidth disabled={disabled} onClick={onConfirm}>
            {t('sheet.confirm')}
          </BigButton>
        )}
        {onEdit && (
          <BigButton variant="text" onClick={onEdit}>
            {t('sheet.edit')}
          </BigButton>
        )}
        {onCancel && (
          <BigButton variant="text" onClick={onCancel}>
            {t('sheet.cancel')}
          </BigButton>
        )}
      </div>
    </section>
  );
}
