import { addDays, type ISODate } from '../date';
import { parseAmount, planTransaction, planVoidTransaction } from '../finance/transactions';
import { summaryOp, type FieldWrite, type WriteOp } from '../record/ops';
import { planTaskAction } from '../record/taskAction';
import type { Parcel, Season, Transaction } from '../schemas/business';
import { DomainEventSchema, type DomainEvent } from '../schemas/events';
import type { Task, TaskDraft } from '../schemas/task';
import { seasonTasks } from './season';
import { syncTasks } from './tasks';

export const FIELD_TYPES = [
  'tillage',
  'sowing',
  'fertilizing',
  'spraying',
  'irrigation',
  'mowing',
  'harvest',
  'service_purchase',
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** Formun ve sesli önerinin ortak alanları. */
export interface FieldInput {
  type: FieldType;
  date: ISODate;
  /** Gübre/ilaç adı, hasat ürünü ya da alınan hizmet. */
  product: string;
  quantity: string;
  unit: 'kg' | 'bag' | 'liter' | 'bale' | 'ton';
  baleKg: string;
  preHarvestDays: string;
  /** TL; yalnızca finans yetkisi olan girer. */
  cost: string;
  feedItemId: string;
}

export const emptyFieldInput = (today: ISODate): FieldInput => ({
  type: 'irrigation',
  date: today,
  product: '',
  quantity: '',
  unit: 'kg',
  baleKg: '',
  preHarvestDays: '',
  cost: '',
  feedItemId: '',
});

/** Hasadın stoğa girecek kg karşılığı; balyada balya ağırlığı gerekir. */
export function harvestKg(
  input: Pick<FieldInput, 'quantity' | 'unit' | 'baleKg'>,
): number | undefined {
  const quantity = parseAmount(input.quantity);
  if (!quantity) return undefined;
  if (input.unit === 'kg') return quantity;
  if (input.unit === 'ton') return quantity * 1000;
  const bale = input.unit === 'bale' ? parseAmount(input.baleKg) : undefined;
  return bale && quantity * bale;
}

/** Türe göre olay yükü; zorunlu alan eksikse `undefined`. */
function payloadOf(input: FieldInput, season?: Season): Record<string, unknown> | undefined {
  const product = input.product.trim();
  const quantity = parseAmount(input.quantity);
  switch (input.type) {
    case 'tillage':
      return product ? { method: product } : {};
    case 'sowing':
      return product || season ? { crop: product || season!.crop } : undefined;
    case 'fertilizing':
      return product
        ? {
            product,
            ...(quantity &&
              (input.unit === 'kg' || input.unit === 'bag' || input.unit === 'liter') && {
                quantity,
                unit: input.unit,
              }),
          }
        : undefined;
    case 'spraying': {
      const text = input.preHarvestDays.trim();
      const days = Number(text);
      if (!product || (text && (!Number.isInteger(days) || days < 0))) return undefined;
      return { product, ...(text && { preHarvestIntervalDays: days }) };
    }
    case 'irrigation':
      return quantity ? { durationHours: quantity } : {};
    case 'mowing':
      return {};
    case 'harvest': {
      if (!product || !quantity || !['bale', 'ton', 'kg'].includes(input.unit)) return undefined;
      const kg = harvestKg(input);
      return {
        product,
        quantity,
        unit: input.unit,
        ...(kg && { kg }),
        ...(input.feedItemId && { feedItemId: input.feedItemId }),
      };
    }
    case 'service_purchase':
      return product ? { service: product } : undefined;
  }
}

export interface FieldMeta {
  eventId: string;
  parcelId: string;
  season?: Season;
  source: 'voice' | 'manual';
  createdBy: string;
  createdAt: string;
}

export function toFieldEvent(input: FieldInput, meta: FieldMeta): DomainEvent | undefined {
  const payload = payloadOf(input, meta.season);
  if (!payload) return undefined;
  const parsed = DomainEventSchema.safeParse({
    id: meta.eventId,
    type: input.type,
    date: input.date,
    parcelId: meta.parcelId,
    ...(meta.season && { seasonId: meta.season.id }),
    source: meta.source,
    createdBy: meta.createdBy,
    createdAt: meta.createdAt,
    payload,
  });
  return parsed.success ? parsed.data : undefined;
}

const phiDays = (e: DomainEvent) =>
  e.type === 'spraying' && !e.voidedAt
    ? ((e.payload as { preHarvestIntervalDays?: number }).preHarvestIntervalDays ?? 0)
    : 0;

/**
 * Kullanıcının ilaçlama kaydına girdiği bekleme süresinden: `on` tarihinde biçim/hasat için
 * beklenmesi gereken en geç gün. Süre dolmuşsa `undefined`. Uygulama süre önermez.
 */
export function harvestBlockedUntil(
  events: readonly DomainEvent[],
  on: ISODate,
): ISODate | undefined {
  return events
    .filter((e) => phiDays(e) > 0 && e.date <= on)
    .map((e) => addDays(e.date, phiDays(e)))
    .filter((until) => until > on)
    .sort()
    .at(-1);
}

/** R-CROP-02: bekleme süresinin dolduğu gün görünen uyarı. */
function phiDraft(event: DomainEvent, parcelName: string): TaskDraft[] {
  const days = phiDays(event);
  if (!days) return [];
  return [
    {
      ruleId: 'R-CROP-02',
      dedupeKey: `R-CROP-02:${event.parcelId}:${event.id}`,
      kind: 'warning',
      dueDate: addDays(event.date, days),
      parcelId: event.parcelId!,
      titleKey: 'task.crop02',
      params: { parcel: parcelName },
    },
  ];
}

export interface FieldRecord {
  event: DomainEvent;
  parcel: Parcel;
  season?: Season;
  /** Parselin `tasks` koleksiyonundaki görevleri. */
  tasks: readonly Task[];
  /** Maliyet girildiyse aynı batch'te gider olur. */
  expense?: Transaction;
}

/**
 * Tarla işi: olay, varsa gider, hasatta yem stoğu, ilaçlamada uyarı ve aynı türdeki en eski açık
 * plan görevinin kapanması tek batch'te (saf).
 */
export function planFieldRecord({ event, parcel, season, tasks, expense }: FieldRecord): WriteOp[] {
  const by = { userId: event.createdBy, now: event.createdAt };
  const ops: WriteOp[] = [{ op: 'set', path: `events/${event.id}`, data: { ...event } }];
  if (expense) ops.push(...planTransaction(expense).ops);
  const { feedItemId, kg } = event.payload as { feedItemId?: string; kg?: number };
  if (event.type === 'harvest' && feedItemId && kg)
    ops.push({
      op: 'update',
      path: `feedItems/${feedItemId}`,
      fields: [{ field: ['purchases', event.id], value: { date: event.date, kg } }],
    });

  const summary: FieldWrite[] = [];
  const planned = season
    ? seasonTasks(season.id, tasks)
        .filter(
          (t) => t.status !== 'done' && t.status !== 'dismissed' && t.params.type === event.type,
        )
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
    : undefined;
  const sync = syncTasks([], phiDraft(event, parcel.name), by.now);
  ops.push(...sync.ops);
  summary.push(...sync.summary);
  if (planned) {
    for (const op of planTaskAction(planned, { type: 'done' }, by)) {
      if (op.path === 'summary/current' && op.op === 'update')
        summary.push(...op.fields.filter((f) => f.field[0] === 'tasks'));
      else ops.push(op);
    }
  }
  if (summary.length) ops.push(summaryOp(summary, by.now));
  return ops;
}

/** İptal: olay, bağlı gider, stok satırı ve bekleme uyarısı geri alınır. */
export function planFieldVoid(
  event: DomainEvent,
  expense: Transaction | undefined,
  tasks: readonly Task[],
  by: { voidedBy: string; voidedAt: string },
): WriteOp[] {
  const ops: WriteOp[] = [
    {
      op: 'update',
      path: `events/${event.id}`,
      fields: Object.entries(by).map(([field, value]) => ({ field: [field], value })),
    },
  ];
  if (expense) ops.push(...planVoidTransaction(expense, by));
  const { feedItemId, kg } = event.payload as { feedItemId?: string; kg?: number };
  if (event.type === 'harvest' && feedItemId && kg)
    ops.push({
      op: 'update',
      path: `feedItems/${feedItemId}`,
      fields: [{ field: ['purchases', event.id], remove: true }],
    });
  const warnings = tasks.filter((t) => t.dedupeKey.endsWith(`:${event.id}`));
  const sync = syncTasks(warnings, [], by.voidedAt);
  ops.push(...sync.ops);
  if (sync.summary.length) ops.push(summaryOp(sync.summary, by.voidedAt));
  return ops;
}
