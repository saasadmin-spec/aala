import { t } from '../i18n/t';

interface Props {
  current: number;
  total: number;
}

/** Üstte ilerleme çubuğu ve "3/6" yazısı; adım sayısı koşullara göre değişir. */
export function StepProgress({ current, total }: Props) {
  const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-label={t('onboarding.progress.label', { current, total })}
      className="flex items-center gap-3"
    >
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
      </div>
      <span className="t-meta text-steel-text">{t('onboarding.progress', { current, total })}</span>
    </div>
  );
}
