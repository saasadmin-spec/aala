import type { ISODate } from '../date';
import { RECENT_EVENT_TYPES, type RecentEvent } from '../schemas/animal';
import type { DomainEvent } from '../schemas/events';

/** Aynı gün içindeki neden-sonuç sırası (kızgınlık → tohumlama → muayene). */
const ORDER: Record<RecentEvent['type'], number> = {
  calving: 0,
  abortion: 0,
  dry_off: 1,
  weaning: 1,
  weight: 1,
  treatment: 2,
  heat_observed: 3,
  insemination: 4,
  natural_service: 4,
  pregnancy_check: 5,
  colostrum_given: 6,
};

export function sortTimeline(events: readonly RecentEvent[]): RecentEvent[] {
  return [...events].sort(
    (a, b) =>
      a.date.localeCompare(b.date) || ORDER[a.type] - ORDER[b.type] || a.id.localeCompare(b.id),
  );
}

const isRelevant = (t: string): t is RecentEvent['type'] =>
  (RECENT_EVENT_TYPES as readonly string[]).includes(t);

/** Ham olaylardan bir hayvanın kompakt zaman çizgisi; iptal edilenler atılır. */
export function toRecentEvents(animalId: string, events: readonly DomainEvent[]): RecentEvent[] {
  const out: RecentEvent[] = [];
  for (const e of events) {
    if (e.voidedAt !== undefined || !isRelevant(e.type) || !e.animalIds?.includes(animalId))
      continue;
    const p = e.payload as {
      result?: RecentEvent['result'];
      milkWithdrawalUntil?: ISODate;
      meatWithdrawalUntil?: ISODate;
      kg?: number;
    };
    out.push({
      id: e.id,
      type: e.type,
      date: e.date,
      ...(e.type === 'pregnancy_check' && p.result && { result: p.result }),
      ...(p.milkWithdrawalUntil && { milkWithdrawalUntil: p.milkWithdrawalUntil }),
      ...(p.meatWithdrawalUntil && { meatWithdrawalUntil: p.meatWithdrawalUntil }),
      ...(e.type === 'weight' && p.kg !== undefined && { kg: p.kg }),
    });
  }
  return sortTimeline(out);
}
