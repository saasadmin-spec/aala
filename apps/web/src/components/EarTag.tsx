import { t } from '../i18n/t';
import { STAGE_INFO, type Stage } from './stages';

interface Props {
  shortTag: string;
  name?: string;
  stage: Stage;
  closeUp?: boolean;
  /** Arınma süresindeki hayvan: sağ üstte kızıl nokta. */
  withdrawal?: boolean;
  size?: 'lg' | 'sm';
}

/** Küpe kartı: sarı yüzey, üstte delik, iri kısa numara, ad ve aşama şeridi (docs/09). */
export function EarTag({
  shortTag,
  name,
  stage,
  closeUp = false,
  withdrawal = false,
  size = 'lg',
}: Props) {
  const info = STAGE_INFO[stage];
  const small = size === 'sm';
  return (
    <div
      className={`relative flex flex-col items-center bg-tag text-on-tag rounded-t-tag-top rounded-b-tag-bottom ${small ? 'w-20 px-2 pb-2 pt-4' : 'w-48 px-4 pb-4 pt-8'}`}
      role="group"
      aria-label={name ? `${name}, ${shortTag}` : shortTag}
    >
      <span
        aria-hidden="true"
        className={`absolute left-1/2 -translate-x-1/2 rounded-full bg-ground ${small ? 'top-1.5 h-2 w-2' : 'top-3 h-4 w-4'}`}
      />
      {withdrawal && (
        <span
          role="img"
          aria-label={t('tag.withdrawal')}
          className={`absolute rounded-full bg-alarm-on-tag ${small ? 'right-1.5 top-1.5 h-2 w-2' : 'right-3 top-3 h-4 w-4'}`}
        />
      )}
      <span
        className={small ? 'text-[28px] font-extrabold leading-8' : 't-tag'}
        style={{ fontStretch: '78%' }}
      >
        {shortTag}
      </span>
      {name && !small && <span className="t-title mt-1 text-center">{name}</span>}
      <span className={`flex w-full items-center gap-2 ${small ? 'mt-1' : 'mt-3'}`}>
        <span
          aria-hidden="true"
          className={`h-2 flex-1 rounded-full ${info.bg} ${closeUp ? 'hatch-close-up' : ''}`}
        />
        <span className="t-meta font-bold">{t(info.abbrKey)}</span>
      </span>
    </div>
  );
}
