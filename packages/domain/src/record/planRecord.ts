import { toRecentEvents } from '../rules/timeline';
import type { Warning } from '../rules/types';
import { RECENT_EVENT_TYPES } from '../schemas/animal';
import type { AnimalRecord } from '../schemas/animalDoc';
import { DomainEventSchema, type DomainEvent, type EventOf } from '../schemas/events';
import { summaryOp, type FieldWrite, type WriteOp } from './ops';
import { replanAnimal, type AnimalChange, type PlanClock } from './replanAnimal';
import { statsIncrements, statsPath } from './stats';

export interface RecordContext extends PlanClock {
  /** Olayların dokunduğu hayvanlar; yerelde bulunamayan olmayabilir. */
  animals: ReadonlyMap<string, AnimalRecord>;
}

export interface RecordPlan {
  ops: WriteOp[];
  warnings: (Warning & { animalId: string })[];
  /** Dokümanı okunamayan hayvanlar: yalnızca zaman çizgisi yazılır, durum bakımda hesaplanır. */
  missing: string[];
}

const changesAnimal = (type: string) =>
  (RECENT_EVENT_TYPES as readonly string[]).includes(type) || type === 'group_move';

/** Hangi hayvan dokümanları okunmalı? Süt, not vb. kayıtlar hayvana dokunmaz (K008). */
export function affectedAnimalIds(events: readonly DomainEvent[]): string[] {
  return [
    ...new Set(events.filter((e) => changesAnimal(e.type)).flatMap((e) => e.animalIds ?? [])),
  ];
}

export function animalChange(animalId: string, events: readonly DomainEvent[]): AnimalChange {
  const mine = events.filter((e) => e.animalIds?.includes(animalId));
  const move = mine.filter((e): e is DomainEvent => e.type === 'group_move').at(-1) as
    EventOf<'group_move'> | undefined;
  return {
    add: toRecentEvents(animalId, mine),
    ...(move && { identity: { group: move.payload.toGroup } }),
  };
}

export function statsOps(events: readonly DomainEvent[], sign: 1 | -1 = 1): WriteOp[] {
  const byPath = new Map<string, Record<string, number>>();
  for (const e of events) {
    for (const [key, value] of Object.entries(statsIncrements(e))) {
      const totals = byPath.get(statsPath(e)) ?? {};
      totals[key] = (totals[key] ?? 0) + sign * value;
      byPath.set(statsPath(e), totals);
    }
  }
  return [...byPath].map(([path, totals]) => ({
    op: 'merge',
    path,
    fields: Object.entries(totals).map(([key, increment]) => ({ field: [key], increment })),
  }));
}

/**
 * Onaylanan kayıtların tek batch'lik yazma planı: olay → kural motoru → hayvan, görev, özet, sayaç.
 * Saftır; girdi şemadan geçmezse hata fırlatır.
 */
export function planRecord(context: RecordContext, input: readonly DomainEvent[]): RecordPlan {
  const events = input.map((e) => DomainEventSchema.parse(e) as DomainEvent);
  const ops: WriteOp[] = events.map((e) => ({
    op: 'set',
    path: `events/${e.id}`,
    data: { ...e },
  }));
  const summary: FieldWrite[] = [];
  const warnings: RecordPlan['warnings'] = [];
  const missing: string[] = [];

  for (const id of affectedAnimalIds(events)) {
    const change = animalChange(id, events);
    const record = context.animals.get(id);
    if (!record) {
      missing.push(id);
      const fields: FieldWrite[] = (change.add ?? []).map(({ id: eventId, ...rest }) => ({
        field: ['recent', eventId],
        value: rest,
      }));
      if (change.identity?.group !== undefined)
        fields.push({ field: ['group'], value: change.identity.group });
      if (fields.length > 0) ops.push({ op: 'update', path: `animals/${id}`, fields });
      continue;
    }
    const plan = replanAnimal(record, change, context);
    ops.push(...plan.ops);
    summary.push(...plan.summary);
    warnings.push(...plan.warnings.map((w) => ({ ...w, animalId: id })));
  }

  ops.push(...statsOps(events));
  if (summary.length > 0) ops.push(summaryOp(summary, context.now));
  return { ops, warnings, missing };
}
