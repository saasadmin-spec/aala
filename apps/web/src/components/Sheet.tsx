import { useEffect, useRef, type ReactNode } from 'react';
import { t } from '../i18n/t';
import { BigButton } from './BigButton';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Alttan açılan sayfa. Escape ve "Vazgeç" kapatır; arka plana dokunmak kapatmaz (yanlışlıkla kayıp olmasın). */
export function Sheet({ title, onClose, children }: Props) {
  const ref = useRef<HTMLElement>(null);
  // Odak yalnızca açılışta: yeniden çizimde form alanından odağı çalmasın.
  useEffect(() => ref.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <div aria-hidden="true" className="absolute inset-0 bg-ink opacity-40" />
      <section
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex max-h-full w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-sheet bg-surface p-gutter shadow-sheet"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="t-title">{title}</h2>
          <BigButton variant="text" onClick={onClose}>
            {t('sheet.cancel')}
          </BigButton>
        </div>
        {children}
      </section>
    </div>
  );
}
