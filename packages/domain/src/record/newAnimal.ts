import { toRecentEvents } from '../rules/timeline';
import { AnimalIdentitySchema, type AnimalIdentity } from '../schemas/animal';
import { DomainEventSchema, type DomainEvent } from '../schemas/events';
import { createAnimal } from './createAnimal';
import { summaryOp, type WriteOp } from './ops';
import { statsOps } from './planRecord';
import type { PlanClock } from './replanAnimal';

/**
 * Elle hayvan ekleme: hayvan, geçmiş kayıtları (son doğum, tohumlama, muayene), görevler ve özet
 * tek batch'te (saf). Geçmiş kayıtlar olay olarak da yazılır; kaynak gerçek olaylardır.
 */
export function planNewAnimal(
  identity: AnimalIdentity,
  history: readonly DomainEvent[],
  clock: PlanClock,
): WriteOp[] {
  const animal = AnimalIdentitySchema.parse(JSON.parse(JSON.stringify(identity)));
  const events = history.map(
    (e) => DomainEventSchema.parse(JSON.parse(JSON.stringify(e))) as DomainEvent,
  );
  const created = createAnimal(animal, clock, undefined, toRecentEvents(animal.id, events));
  return [
    ...events.map((e): WriteOp => ({ op: 'set', path: `events/${e.id}`, data: { ...e } })),
    ...created.ops,
    ...statsOps(events),
    summaryOp(created.summary, clock.now),
  ];
}
