import { toRecentEvents } from '../rules/timeline';
import type { Warning } from '../rules/types';
import { RECENT_EVENT_TYPES } from '../schemas/animal';
import type { AnimalRecord } from '../schemas/animalDoc';
import type { EquipmentRecord } from '../schemas/equipmentDoc';
import { DomainEventSchema, type DomainEvent, type EventOf } from '../schemas/events';
import { calfIdsOf, calvesOf, createAnimal } from './createAnimal';
import { summaryOp, type FieldWrite, type WriteOp } from './ops';
import { replanAnimal, type AnimalChange, type PlanClock } from './replanAnimal';
import { replanEquipment, toEquipmentEvents } from './replanEquipment';
import { statsIncrements, statsPath } from './stats';

export interface RecordContext extends PlanClock {
  userId: string;
  /** Olayların dokunduğu hayvanlar; yerelde bulunamayan olmayabilir. */
  animals: ReadonlyMap<string, AnimalRecord>;
  /** Ekipman kaydı varsa; okunamayan ekipmanın görevleri sonraki kayıtta hesaplanır. */
  equipment?: ReadonlyMap<string, EquipmentRecord>;
}

export interface RecordPlan {
  ops: WriteOp[];
  warnings: (Warning & { animalId: string })[];
  /** Dokümanı okunamayan hayvanlar: yalnızca zaman çizgisi yazılır, durum bakımda hesaplanır. */
  missing: string[];
}

const LIFECYCLE_EXITS = new Set<string>(['death', 'sale']);

const changesAnimal = (type: string) =>
  (RECENT_EVENT_TYPES as readonly string[]).includes(type) ||
  type === 'group_move' ||
  LIFECYCLE_EXITS.has(type);

const calvings = (events: readonly DomainEvent[]) =>
  events.filter((e) => e.type === 'calving') as unknown as EventOf<'calving'>[];

/**
 * Hangi hayvan dokümanları okunmalı? Süt, not vb. kayıtlar hayvana dokunmaz (K008).
 * İptal edilen doğumun buzağıları da okunur.
 */
export function affectedAnimalIds(
  events: readonly DomainEvent[],
  voided: readonly DomainEvent[] = [],
): string[] {
  return [
    ...new Set([
      ...[...events, ...voided]
        .filter((e) => changesAnimal(e.type))
        .flatMap((e) => e.animalIds ?? []),
      ...calvings(voided).flatMap(calfIdsOf),
    ]),
  ];
}

export function affectedEquipmentIds(
  events: readonly DomainEvent[],
  voided: readonly DomainEvent[] = [],
): string[] {
  return [...new Set([...events, ...voided].flatMap((e) => e.equipmentId ?? []))];
}

export function animalChange(
  animalId: string,
  events: readonly DomainEvent[],
  voided: readonly DomainEvent[] = [],
): AnimalChange {
  const mine = (list: readonly DomainEvent[]) =>
    list.filter((e) => e.animalIds?.includes(animalId));
  const added = mine(events);
  const removed = mine(voided);
  const identity: AnimalChange['identity'] = {};

  // İptal önce geri alınır; aynı batch'teki düzeltme kaydı üstüne yazar.
  for (const e of removed) {
    if (LIFECYCLE_EXITS.has(e.type)) identity.active = true;
    const from =
      e.type === 'group_move' && (e as unknown as EventOf<'group_move'>).payload.fromGroup;
    if (from) identity.group = from;
  }
  if (calvings(voided).flatMap(calfIdsOf).includes(animalId)) identity.active = false;
  for (const e of added) {
    if (LIFECYCLE_EXITS.has(e.type)) identity.active = false;
    if (e.type === 'group_move')
      identity.group = (e as unknown as EventOf<'group_move'>).payload.toGroup;
  }

  return {
    add: toRecentEvents(animalId, added),
    removeIds: removed.map((e) => e.id),
    ...(Object.keys(identity).length > 0 && { identity }),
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
 * `voided` iptal edilen olaylardır; düzeltme = iptal + `replacesEventId` taşıyan yeni kayıt.
 * Saftır; girdi şemadan geçmezse hata fırlatır.
 */
export function planRecord(
  context: RecordContext,
  input: readonly DomainEvent[],
  voided: readonly DomainEvent[] = [],
  completeTaskIds: readonly string[] = [],
): RecordPlan {
  // Boş bırakılan alan (`undefined`) Firestore'da tüm batch'i düşürür; olay JSON'dur.
  const events = input.map(
    (e) => DomainEventSchema.parse(JSON.parse(JSON.stringify(e))) as DomainEvent,
  );
  const ops: WriteOp[] = events.map((e) => ({
    op: 'set',
    path: `events/${e.id}`,
    data: { ...e },
  }));
  for (const e of voided) {
    if (e.voidedAt !== undefined) throw new Error(`Olay zaten iptal edilmiş: ${e.id}`);
    ops.push({
      op: 'update',
      path: `events/${e.id}`,
      fields: [
        { field: ['voidedAt'], value: context.now },
        { field: ['voidedBy'], value: context.userId },
      ],
    });
  }
  const summary: FieldWrite[] = [];
  const warnings: RecordPlan['warnings'] = [];
  const missing: string[] = [];

  for (const id of affectedAnimalIds(events, voided)) {
    const change = animalChange(id, events, voided);
    const record = context.animals.get(id);
    if (!record) {
      missing.push(id);
      const fields: FieldWrite[] = [
        ...(change.removeIds ?? []).map((eventId) => ({
          field: ['recent', eventId],
          remove: true as const,
        })),
        ...(change.add ?? []).map(({ id: eventId, ...rest }) => ({
          field: ['recent', eventId],
          value: rest,
        })),
        ...Object.entries(change.identity ?? {}).map(([key, value]) => ({ field: [key], value })),
      ];
      if (fields.length > 0) ops.push({ op: 'update', path: `animals/${id}`, fields });
      if (change.identity?.active === false) summary.push({ field: ['animals', id], remove: true });
      continue;
    }
    const plan = replanAnimal(
      record,
      { ...change, completeTaskIds, userId: context.userId },
      context,
    );
    ops.push(...plan.ops);
    summary.push(...plan.summary);
    warnings.push(...plan.warnings.map((w) => ({ ...w, animalId: id })));
  }

  for (const id of affectedEquipmentIds(events, voided)) {
    const add = toEquipmentEvents(id, events);
    const removeIds = voided.filter((e) => e.equipmentId === id).map((e) => e.id);
    const record = context.equipment?.get(id);
    if (!record) {
      const fields: FieldWrite[] = [
        ...removeIds.map((eventId) => ({ field: ['recent', eventId], remove: true as const })),
        ...add.map(({ id: eventId, ...rest }) => ({ field: ['recent', eventId], value: rest })),
      ];
      if (fields.length > 0) ops.push({ op: 'update', path: `equipment/${id}`, fields });
      continue;
    }
    const plan = replanEquipment(
      record,
      { add, removeIds, completeTaskIds, userId: context.userId },
      context,
    );
    ops.push(...plan.ops);
    summary.push(...plan.summary);
  }

  for (const calving of calvings(events)) {
    for (const identity of calvesOf(calving)) {
      const calf = createAnimal(identity, context, calving.id);
      ops.push(...calf.ops);
      summary.push(...calf.summary);
    }
  }

  ops.push(...statsOps(voided, -1), ...statsOps(events));
  if (summary.length > 0) ops.push(summaryOp(summary, context.now));
  return { ops: mergeByPath(ops), warnings, missing };
}

/** Aynı dokümana iki yazma (iptal + düzeltme sayaçları) tek işlemde toplanır. */
function mergeByPath(ops: WriteOp[]): WriteOp[] {
  const out = new Map<string, WriteOp>();
  for (const op of ops) {
    const prev = out.get(op.path);
    if (!prev || prev.op !== 'merge' || op.op !== 'merge') {
      out.set(op.path, op);
      continue;
    }
    const totals = new Map<string, number>();
    for (const f of [...prev.fields, ...op.fields])
      if ('increment' in f)
        totals.set(f.field.join('.'), (totals.get(f.field.join('.')) ?? 0) + f.increment);
    out.set(op.path, {
      ...op,
      fields: [...totals].map(([key, increment]) => ({ field: [key], increment })),
    });
  }
  return [...out.values()];
}
