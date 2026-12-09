import type { ReactNode } from 'react';
import { t } from '../i18n/t';
import { BigButton } from './BigButton';
import { StepProgress } from './StepProgress';

interface Props {
  title: string;
  hint?: string;
  progress?: { current: number; total: number };
  canContinue: boolean;
  /** Varsayılan: "Devam". */
  continueLabel?: string;
  busy?: boolean;
  onContinue: () => void;
  onBack?: () => void;
  /** Verilmezse "Şimdilik geç" gösterilmez. */
  onSkip?: () => void;
  error?: string | null;
  children: ReactNode;
}

/**
 * Onboarding ekranı iskeleti: üstte ilerleme ve geri, ortada soru ve seçenekler (kayar),
 * altta sabit "Devam" (72 px) ve "Şimdilik geç". Tek sütun; masaüstünde ortalanır.
 */
export function StepScreen({
  title,
  hint,
  progress,
  canContinue,
  continueLabel,
  busy = false,
  onContinue,
  onBack,
  onSkip,
  error,
  children,
}: Props) {
  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col px-gutter">
      <header className="flex flex-col gap-3 pt-4">
        {progress && <StepProgress current={progress.current} total={progress.total} />}
        <div className="min-h-touch">
          {onBack && (
            <BigButton variant="text" onClick={onBack} className="-ml-6">
              {t('onboarding.back')}
            </BigButton>
          )}
        </div>
      </header>
      <main className="-mx-2 flex-1 overflow-y-auto px-2 pb-4">
        <h1 className="t-display">{title}</h1>
        {hint && <p className="t-body mt-2 text-steel-text">{hint}</p>}
        <div className="mt-6 flex flex-col gap-3">{children}</div>
      </main>
      <footer className="flex flex-col gap-1 pb-4 pt-2">
        {error && (
          <p role="alert" className="t-body font-bold">
            {error}
          </p>
        )}
        <BigButton fullWidth disabled={!canContinue || busy} onClick={onContinue}>
          {continueLabel ?? t('onboarding.next')}
        </BigButton>
        {onSkip && (
          <BigButton variant="text" fullWidth disabled={busy} onClick={onSkip}>
            {t('onboarding.skip')}
          </BigButton>
        )}
      </footer>
    </div>
  );
}
