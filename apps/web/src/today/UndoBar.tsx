import { useEffect } from 'react';
import { BigButton } from '../components/BigButton';
import { t } from '../i18n/t';

interface Props {
  message: string;
  onUndo?: () => void;
  onClose: () => void;
}

const VISIBLE_MS = 8000;

/** Kayıttan sonra kısa süre görünen "Geri al". */
export function UndoBar({ message, onUndo, onClose }: Props) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, VISIBLE_MS);
    return () => window.clearTimeout(timer);
    // Yalnızca yeni mesajda yeniden başlar (onClose her çizimde yeni fonksiyondur).
  }, [message]);
  return (
    <div
      role="status"
      className="flex shrink-0 items-center justify-between gap-3 rounded-row bg-surface px-3"
    >
      <p className="t-body font-bold">{message}</p>
      {onUndo && (
        <BigButton variant="text" onClick={onUndo}>
          {t('toast.undo')}
        </BigButton>
      )}
    </div>
  );
}
