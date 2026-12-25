import { t } from '../i18n/t';

export type MicState = 'idle' | 'listening' | 'processing' | 'offline';

interface Props {
  state?: MicState;
  /** Ses şiddeti 0–1 (dinlerken halka kalınlığı). */
  level?: number;
  onPress?: () => void;
  /** Beklemedeki metin (ses henüz yokken). */
  idleLabel?: string;
}

export const MIC_LABEL_KEY = {
  idle: 'mic.idle',
  listening: 'mic.listening',
  processing: 'mic.processing',
  offline: 'mic.offline',
} as const;

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-16 w-16" fill="currentColor" aria-hidden="true">
      <path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm-6-4a1 1 0 1 0-2 0 8 8 0 0 0 7 7.93V21H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.07A8 8 0 0 0 20 11a1 1 0 1 0-2 0 6 6 0 0 1-12 0Z" />
    </svg>
  );
}

/** Büyük mikrofon: gölge ve gradyan yalnızca burada (docs/09). Dalga animasyonu azaltılmış harekette statik gösterge olur. */
export function MicButton({ state = 'idle', level = 0, onPress, idleLabel }: Props) {
  const label = state === 'idle' && idleLabel ? idleLabel : t(MIC_LABEL_KEY[state]);
  const ringPx = 6 + Math.round(Math.min(Math.max(level, 0), 1) * 18);
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={onPress}
        aria-label={label}
        aria-pressed={state === 'listening'}
        className={`relative flex h-mic w-mic items-center justify-center rounded-full text-on-tag shadow-mic transition-transform duration-fast ease-out ${state === 'listening' ? 'mic-listening' : 'bg-tag'}`}
        style={
          state === 'listening'
            ? { boxShadow: `0 0 0 ${ringPx}px var(--tag), var(--shadow-mic)` }
            : undefined
        }
      >
        {state === 'processing' && (
          <span
            aria-hidden="true"
            className="mic-ring-processing absolute inset-[-10px] rounded-full border-[6px] border-ink border-t-transparent"
          />
        )}
        {state === 'listening' ? (
          <span className="flex h-16 items-center gap-1" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className="mic-bar block h-full w-2 rounded-full bg-ink"
                style={{ animationDelay: `${i * 110}ms` }}
              />
            ))}
          </span>
        ) : (
          <MicIcon />
        )}
      </button>
      <p className="t-body text-center" role="status">
        {label}
      </p>
    </div>
  );
}
