import { MilkingSlotSchema } from '../milk/milking';
import { z } from 'zod';
import {
  EarTagSchema,
  ISODateSchema,
  NonEmptyString,
  NonNegativeNumber,
  PositiveNumber,
  SexSchema,
  TimeSchema,
  TimestampSchema,
} from './primitives';

/**
 * Olay modeli (docs/03). Olaylar silinmez: iptal `voidedAt` ile, düzeltme `replacesEventId` ile yeni kayıt.
 * Para tutarı olay payload'ında tutulmaz; maliyet `transaction` kaydında, olay `transactionId` ile bağlanır.
 */
export const EVENT_TYPES = {
  livestock: [
    'calving',
    'heat_observed',
    'insemination',
    'natural_service',
    'pregnancy_check',
    'abortion',
    'dry_off',
    'group_move',
    'weaning',
    'milk_session',
    'herd_milk_total',
    'treatment',
    'vaccination',
    'hoof_trim',
    'body_condition',
    'weight',
    'colostrum_given',
    'death',
    'sale',
    'purchase',
    'note',
  ],
  equipment: ['maintenance_done', 'breakdown', 'hour_meter'],
  feed: ['feed_purchase', 'feed_stock_count', 'ration_change'],
  crop: [
    'tillage',
    'sowing',
    'fertilizing',
    'spraying',
    'irrigation',
    'mowing',
    'harvest',
    'service_purchase',
  ],
} as const;

export type EventType =
  | (typeof EVENT_TYPES.livestock)[number]
  | (typeof EVENT_TYPES.equipment)[number]
  | (typeof EVENT_TYPES.feed)[number]
  | (typeof EVENT_TYPES.crop)[number];

const Notes = z.object({ notes: z.string().optional() }).strict();

const Calf = z
  .object({
    sex: SexSchema,
    earTag: EarTagSchema.optional(),
    /** Küpe henüz takılmadıysa geçici kimlik (docs/ONERILER C). */
    tempId: NonEmptyString.optional(),
    name: NonEmptyString.optional(),
    stillborn: z.boolean().default(false),
  })
  .strict()
  .refine((c) => c.stillborn || c.earTag !== undefined || c.tempId !== undefined, {
    message: 'Canlı buzağı için küpe veya geçici kimlik gerekli',
  });

const Withdrawal = {
  /** Kullanıcının girdiği tedavi kaydındaki bitiş tarihleri; uygulama süre önermez (ilke 7). */
  milkWithdrawalUntil: ISODateSchema.optional(),
  meatWithdrawalUntil: ISODateSchema.optional(),
};

/** type → payload şeması */
export const PAYLOADS = {
  calving: z
    .object({
      calves: z.array(Calf).max(4),
      // TODO(uzman): güç doğum sınıflandırması ve değerleri veterinerle doğrulanacak.
      ease: z.enum(['unassisted', 'assisted', 'difficult']).optional(),
    })
    .strict(),
  heat_observed: Notes,
  insemination: z
    .object({
      bull: NonEmptyString.optional(),
      strawCode: NonEmptyString.optional(),
      technician: NonEmptyString.optional(),
      sexed: z.boolean().optional(),
    })
    .strict(),
  natural_service: z.object({ bull: NonEmptyString.optional() }).strict(),
  pregnancy_check: z
    .object({
      result: z.enum(['positive', 'negative', 'uncertain']),
      method: z.enum(['ultrasound', 'palpation', 'test']).optional(),
    })
    .strict(),
  abortion: Notes,
  dry_off: Notes,
  group_move: z.object({ toGroup: NonEmptyString, fromGroup: NonEmptyString.optional() }).strict(),
  weaning: Notes,
  /** Bir sağım oturumu tek olay (K008); hayvan dokümanı güncellenmez. */
  milk_session: z
    .object({
      milking: MilkingSlotSchema.optional(),
      measurements: z
        .array(
          z
            .object({
              animalId: NonEmptyString,
              liters: NonNegativeNumber,
              /** Mekanik ölçerde okunan kg ve dönüşüm katsayıları (K031). */
              kg: NonNegativeNumber.optional(),
              overReadPct: NonNegativeNumber.optional(),
              densityKgPerL: z.number().positive().optional(),
            })
            .strict(),
        )
        .min(1),
    })
    .strict()
    .refine((p) => new Set(p.measurements.map((m) => m.animalId)).size === p.measurements.length, {
      message: 'Aynı hayvan bir oturumda iki kez ölçülemez',
    }),
  herd_milk_total: z
    .object({
      liters: NonNegativeNumber,
      milking: MilkingSlotSchema.optional(),
    })
    .strict(),
  treatment: z
    .object({
      complaint: NonEmptyString,
      drug: NonEmptyString.optional(),
      byVet: z.boolean(),
      ...Withdrawal,
    })
    .strict(),
  vaccination: z.object({ vaccine: NonEmptyString, byVet: z.boolean().optional() }).strict(),
  hoof_trim: Notes,
  // TODO(uzman): BCS ölçeği (1–5, çeyrek puan) veterinerle doğrulanacak.
  body_condition: z.object({ score: z.number().min(1).max(5) }).strict(),
  weight: z.object({ kg: PositiveNumber }).strict(),
  colostrum_given: z.object({ liters: PositiveNumber.optional() }).strict(),
  death: z.object({ cause: NonEmptyString.optional() }).strict(),
  sale: z
    .object({ buyer: NonEmptyString.optional(), transactionId: NonEmptyString.optional() })
    .strict(),
  purchase: z
    .object({ seller: NonEmptyString.optional(), transactionId: NonEmptyString.optional() })
    .strict(),
  note: z.object({ text: NonEmptyString }).strict(),
  maintenance_done: z
    .object({
      description: NonEmptyString,
      transactionId: NonEmptyString.optional(),
      /** Hangi periyodik bakım planı yapıldı (R-EQ-01). */
      planId: NonEmptyString.optional(),
      /** Bakım sırasındaki sayaç saati (R-EQ-02). */
      hours: NonNegativeNumber.optional(),
    })
    .strict(),
  breakdown: z.object({ description: NonEmptyString }).strict(),
  hour_meter: z.object({ hours: NonNegativeNumber }).strict(),
  feed_purchase: z
    .object({
      item: NonEmptyString,
      quantity: PositiveNumber,
      unit: z.enum(['ton', 'kg', 'bale']),
      feedItemId: NonEmptyString.optional(),
      transactionId: NonEmptyString.optional(),
    })
    .strict(),
  feed_stock_count: z
    .object({
      feedItemId: NonEmptyString,
      quantity: NonNegativeNumber,
      unit: z.enum(['ton', 'kg', 'bale']),
    })
    .strict(),
  ration_change: z.object({ group: NonEmptyString, description: NonEmptyString }).strict(),
  tillage: z.object({ method: NonEmptyString.optional() }).strict(),
  sowing: z
    .object({
      crop: NonEmptyString,
      seedKgPerDecare: PositiveNumber.optional(),
      areaDecare: PositiveNumber.optional(),
    })
    .strict(),
  fertilizing: z
    .object({
      product: NonEmptyString,
      quantity: PositiveNumber.optional(),
      unit: z.enum(['kg', 'bag', 'liter']).optional(),
    })
    .strict(),
  spraying: z
    .object({
      product: NonEmptyString,
      /** Kullanıcının girdiği hasat öncesi bekleme süresi (gün); uygulama ilaç önermez (R-CROP-PHI). */
      preHarvestIntervalDays: z.number().int().nonnegative().optional(),
    })
    .strict(),
  irrigation: z.object({ durationHours: PositiveNumber.optional() }).strict(),
  mowing: z.object({ cutNo: z.number().int().positive().optional() }).strict(),
  harvest: z
    .object({
      product: NonEmptyString,
      quantity: PositiveNumber,
      unit: z.enum(['bale', 'ton', 'kg']),
      /** Stoğa giren kg; balyada kullanıcının girdiği balya ağırlığından hesaplanır. */
      kg: PositiveNumber.optional(),
      feedItemId: NonEmptyString.optional(),
    })
    .strict(),
  service_purchase: z
    .object({ service: NonEmptyString, transactionId: NonEmptyString.optional() })
    .strict(),
} satisfies Record<EventType, z.ZodType>;

export const eventPhotoPath = (tenantId: string, eventId: string, n = 1) =>
  `tenants/${tenantId}/events/${eventId}/${n}.jpg`;

const BaseEvent = z.object({
  id: NonEmptyString,
  date: ISODateSchema,
  time: TimeSchema.optional(),
  animalIds: z.array(NonEmptyString).optional(),
  equipmentId: NonEmptyString.optional(),
  parcelId: NonEmptyString.optional(),
  seasonId: NonEmptyString.optional(),
  source: z.enum(['voice', 'photo', 'manual', 'device', 'import']),
  rawInputId: NonEmptyString.optional(),
  /** Olaya eklenen görsellerin Storage yolları (`eventPhotoPath`). Teşhis değil, yalnızca ek. */
  photos: z
    .array(z.string().regex(/^tenants\/[\w-]+\/events\/[\w-]+\/[1-4]\.jpg$/))
    .max(4)
    .optional(),
  createdBy: NonEmptyString,
  createdAt: TimestampSchema,
  voidedAt: TimestampSchema.optional(),
  voidedBy: NonEmptyString.optional(),
  replacesEventId: NonEmptyString.optional(),
});

function variant<T extends EventType>(type: T) {
  return BaseEvent.extend({ type: z.literal(type), payload: PAYLOADS[type] }).strict();
}

const ALL_TYPES = [
  ...EVENT_TYPES.livestock,
  ...EVENT_TYPES.equipment,
  ...EVENT_TYPES.feed,
  ...EVENT_TYPES.crop,
] as const;

/** Hedef gereksinimi: hangi olay türü hangi alanı zorunlu kılar. */
const ANIMAL_REQUIRED = new Set<EventType>([
  'calving',
  'heat_observed',
  'insemination',
  'natural_service',
  'pregnancy_check',
  'abortion',
  'dry_off',
  'group_move',
  'weaning',
  'treatment',
  'vaccination',
  'hoof_trim',
  'body_condition',
  'weight',
  'colostrum_given',
  'death',
  'sale',
]);
const SINGLE_ANIMAL = new Set<EventType>(['calving', 'abortion']);
const EQUIPMENT_REQUIRED = new Set<EventType>(['maintenance_done', 'breakdown', 'hour_meter']);
const PARCEL_REQUIRED = new Set<EventType>(
  [...EVENT_TYPES.crop].filter((t) => t !== 'service_purchase'),
);

const variants = ALL_TYPES.map((t) => variant(t)) as unknown as [
  ReturnType<typeof variant>,
  ...ReturnType<typeof variant>[],
];

export const DomainEventSchema = z.discriminatedUnion('type', variants).superRefine((e, ctx) => {
  const type = e.type as EventType;
  const issue = (path: string, message: string) =>
    ctx.addIssue({ code: 'custom', path: [path], message });
  const animals = e.animalIds ?? [];
  if (ANIMAL_REQUIRED.has(type) && animals.length === 0)
    issue('animalIds', 'En az bir hayvan gerekli');
  if (SINGLE_ANIMAL.has(type) && animals.length !== 1)
    issue('animalIds', 'Tam olarak bir hayvan gerekli');
  if (new Set(animals).size !== animals.length) issue('animalIds', 'Aynı hayvan tekrarlanamaz');
  if (EQUIPMENT_REQUIRED.has(type) && !e.equipmentId) issue('equipmentId', 'Ekipman gerekli');
  if (PARCEL_REQUIRED.has(type) && !e.parcelId) issue('parcelId', 'Parsel gerekli');
  if (e.voidedAt && !e.voidedBy) issue('voidedBy', 'İptal eden gerekli');
  if (type === 'treatment') {
    const p = e.payload as z.infer<typeof PAYLOADS.treatment>;
    for (const key of ['milkWithdrawalUntil', 'meatWithdrawalUntil'] as const) {
      const until = p[key];
      if (until !== undefined && until < e.date)
        issue('payload', `${key} olay tarihinden önce olamaz`);
    }
  }
});

export type DomainEvent = z.infer<typeof DomainEventSchema>;
export type EventPayload<T extends EventType> = z.infer<(typeof PAYLOADS)[T]>;
/** Belirli türdeki olay (tür daraltması için; `DomainEvent` genel birleşimdir). */
export type EventOf<T extends EventType> = Omit<DomainEvent, 'type' | 'payload'> & {
  type: T;
  payload: EventPayload<T>;
};
/** Tür koruyucu: `events.filter(isEventOfType('treatment'))`. */
export const isEventOfType =
  <T extends EventType>(type: T) =>
  (e: DomainEvent): e is EventOf<T> =>
    e.type === type;
