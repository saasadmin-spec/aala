import type { MessageLine } from '@suru/domain';
import { t } from './t';
import { tr, type TrKey } from './tr';

/** Domain'in ürettiği `{ key, params }` satırını Türkçe cümleye çevirir. Bilinmeyen anahtar görünür kalır (hata ayıklama). */
export function tLine(line: MessageLine): string {
  if (!(line.key in tr)) return line.key;
  const params: Record<string, string | number> = { ...line.params };
  const freq = params.frequency;
  if (typeof freq === 'string') {
    const key = `frequency.${freq}`;
    if (key in tr) params.frequency = t(key as TrKey);
  }
  return t(line.key as TrKey, params);
}
