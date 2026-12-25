import { isEventOfType, type DomainEvent } from '@suru/domain';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';

/** Olay geçmişi satırı: olay adı ve varsa kısa ayrıntısı. */
export function eventText(e: DomainEvent): string {
  const name = t(`event.${e.type}` as TrKey);
  const detail = eventDetail(e);
  return detail ? `${name}: ${detail}` : name;
}

function eventDetail(e: DomainEvent): string | undefined {
  if (isEventOfType('pregnancy_check')(e)) return t(`pregnancy.${e.payload.result}`);
  if (isEventOfType('treatment')(e)) return e.payload.complaint;
  if (isEventOfType('weight')(e)) return `${e.payload.kg} kg`;
  if (isEventOfType('note')(e)) return e.payload.text;
  if (isEventOfType('group_move')(e)) return e.payload.toGroup;
  return undefined;
}
