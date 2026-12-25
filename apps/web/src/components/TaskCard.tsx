import { t } from '../i18n/t';
import { BigButton } from './BigButton';

interface Props {
  day: number;
  monthLabel: string;
  title: string;
  animalLabel?: string;
  status?: 'normal' | 'overdue' | 'snoozed';
  /** Kızıl tarih bloğu: ekranda en fazla iki kartta (docs/09). */
  urgent?: boolean;
  onOpen?: () => void;
  onDone?: () => void;
  onSnooze?: () => void;
}

/** Görev kartı: solda tarih bloğu, ortada iş cümlesi, sağda tek dokunuş "Yapıldı" (docs/09). */
export function TaskCard({
  day,
  monthLabel,
  title,
  animalLabel,
  status = 'normal',
  urgent = false,
  onOpen,
  onDone,
  onSnooze,
}: Props) {
  const overdue = status === 'overdue';
  return (
    <div
      className={`flex items-start gap-4 rounded-row bg-surface p-3 ${status === 'snoozed' ? 'opacity-70' : ''}`}
    >
      <div
        className={`flex w-16 shrink-0 flex-col items-center rounded-row py-2 ${urgent ? 'bg-alarm text-surface' : 'bg-ground text-ink'}`}
      >
        <span className="t-num-lg">{day}</span>
        <span className="t-meta">{monthLabel}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="t-body break-words font-bold">{title}</p>
        {animalLabel &&
          (onOpen ? (
            <button
              type="button"
              onClick={onOpen}
              className="t-meta min-h-touch text-left text-steel-text underline"
            >
              {animalLabel}
            </button>
          ) : (
            <p className="t-meta text-steel-text">{animalLabel}</p>
          ))}
        {overdue && <p className="t-meta font-bold">{t('task.overdue')}</p>}
        {status === 'snoozed' && <p className="t-meta text-steel-text">{t('task.snoozed')}</p>}
        <BigButton variant="text" onClick={onSnooze} className="-ml-6">
          {t('task.snooze')}
        </BigButton>
      </div>
      <BigButton onClick={onDone} className="shrink-0">
        {t('task.done')}
      </BigButton>
    </div>
  );
}
