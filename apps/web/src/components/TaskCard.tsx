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

/** Görev kartı: solda tarih bloğu, yanında iş cümlesi; altta "Ertele" ve sağda tek dokunuş "Yapıldı". */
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
      className={`flex flex-col gap-2 rounded-row bg-surface p-3 ${status === 'snoozed' ? 'opacity-70' : ''}`}
      data-card="task"
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex w-16 shrink-0 flex-col items-center rounded-row py-1 ${urgent ? 'bg-alarm text-surface' : 'bg-ground text-ink'}`}
        >
          <span className="t-num-lg">{day}</span>
          <span className="t-meta">{monthLabel}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="t-body break-words font-bold">{title}</p>
          <p className="t-meta flex flex-wrap items-center gap-x-3">
            {animalLabel &&
              (onOpen ? (
                <button
                  type="button"
                  onClick={onOpen}
                  className="min-h-touch text-left text-steel-text underline"
                >
                  {animalLabel}
                </button>
              ) : (
                <span className="text-steel-text">{animalLabel}</span>
              ))}
            {overdue && <strong>{t('task.overdue')}</strong>}
            {status === 'snoozed' && <span className="text-steel-text">{t('task.snoozed')}</span>}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onSnooze} className="t-body min-h-touch px-2 underline">
          {t('task.snooze')}
        </button>
        <BigButton onClick={onDone} className="shrink-0">
          {t('task.done')}
        </BigButton>
      </div>
    </div>
  );
}
