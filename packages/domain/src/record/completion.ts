import type { EventType } from '../schemas/events';

/** "Yapıldı" deyince onay kartında ne önerileceği (ürün sahibi onayı, K026). */
export type Completion =
  /** Kayıt yok; görev kapanır. */
  | { kind: 'close' }
  /** Tek kayıt önerisi. */
  | { kind: 'record'; type: EventType }
  /** Muayene sonucu seçilir. */
  | { kind: 'pregnancyResult' }
  /** "Görüldü" kaydı ya da yalnızca kapatma. */
  | { kind: 'observeOrClose'; type: 'heat_observed' }
  /** Doğum formu (buzağı bilgisi). */
  | { kind: 'calving' };

const BY_TITLE: Record<string, Completion> = {
  'task.dry01': { kind: 'record', type: 'dry_off' },
  'task.dry02': { kind: 'record', type: 'group_move' },
  'task.dry04': { kind: 'calving' },
  'task.repro05.check': { kind: 'pregnancyResult' },
  'task.repro05.recheck': { kind: 'pregnancyResult' },
  'task.repro02': { kind: 'observeOrClose', type: 'heat_observed' },
  'task.repro04': { kind: 'observeOrClose', type: 'heat_observed' },
  'task.repro05.heat': { kind: 'observeOrClose', type: 'heat_observed' },
  'task.repro07': { kind: 'observeOrClose', type: 'heat_observed' },
  'task.heifer02': { kind: 'observeOrClose', type: 'heat_observed' },
  'task.calf01.colostrum': { kind: 'record', type: 'colostrum_given' },
  'task.calf02': { kind: 'record', type: 'weaning' },
};

export const completionFor = (titleKey: string): Completion =>
  BY_TITLE[titleKey] ?? { kind: 'close' };
