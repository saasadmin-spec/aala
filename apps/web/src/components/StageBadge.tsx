import { t } from '../i18n/t';
import { STAGE_INFO, type Stage } from './stages';

interface Props {
  stage: Stage;
  closeUp?: boolean;
}

/**
 * Aşama rozeti. Renk bir şerit olarak taşınır; metin her zaman `--ink` üzerindedir (kontrast için)
 * ve renk hiçbir zaman adı/kısaltması olmadan tek başına kullanılmaz (docs/09).
 */
export function StageBadge({ stage, closeUp = false }: Props) {
  const info = STAGE_INFO[stage];
  const label = closeUp ? `${t(info.nameKey)}, ${t('stage.closeUp')}` : t(info.nameKey);
  return (
    <span
      className="t-meta inline-flex min-h-8 items-center gap-2 overflow-hidden rounded-row bg-surface pr-2 text-ink"
      aria-label={label}
    >
      <span
        aria-hidden="true"
        className={`h-8 w-3 shrink-0 ${info.bg} ${closeUp ? 'hatch-close-up' : ''}`}
      />
      <strong>{t(info.abbrKey)}</strong>
      <span>{label}</span>
    </span>
  );
}
