import { t } from '../i18n/t';
import { BigButton } from './BigButton';
import { EarTag } from './EarTag';
import type { Stage } from './stages';

export interface ConfirmationRow {
  id: string;
  shortTag: string;
  stage: Stage;
  sentence: string;
  dateLabel: string;
  /** Düşük güvenli alan: kızıl değil, kesikli alt çizgi (dikkat, alarm değil). */
  lowConfidence?: boolean;
}

interface Props {
  rows: ConfirmationRow[];
  onConfirm?: () => void;
  onEdit?: () => void;
}

/** Onay kartı: alttan açılan sayfa; her olay bir satır (docs/09). */
export function ConfirmationSheet({ rows, onConfirm, onEdit }: Props) {
  return (
    <section
      role="dialog"
      aria-label={t('sheet.title')}
      className="rounded-t-sheet bg-surface p-gutter shadow-sheet"
    >
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex items-center gap-3 border-b border-line pb-3 last:border-b-0"
          >
            <EarTag size="sm" shortTag={row.shortTag} stage={row.stage} />
            <div>
              <p
                className={`t-title ${row.lowConfidence ? 'underline decoration-dashed decoration-2 underline-offset-4' : ''}`}
              >
                {row.sentence}
              </p>
              <p className="t-meta text-steel-text">{row.dateLabel}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center gap-3">
        <BigButton fullWidth onClick={onConfirm}>
          {t('sheet.confirm')}
        </BigButton>
        <BigButton variant="text" onClick={onEdit}>
          {t('sheet.edit')}
        </BigButton>
      </div>
    </section>
  );
}
