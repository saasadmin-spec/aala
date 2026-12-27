import { z } from 'zod';
import {
  ISODateSchema,
  NonEmptyString,
  NonNegativeNumber,
  PositiveNumber,
  TimestampSchema,
} from './primitives';

// ── Ekipman ────────────────────────────────────────────────────────────────
export const EQUIPMENT_TYPES = [
  'milking_unit',
  'milk_tank',
  'mixer_wagon',
  'tractor',
  'generator',
  'other',
] as const;
export const EquipmentTypeSchema = z.enum(EQUIPMENT_TYPES);
export type EquipmentType = z.infer<typeof EquipmentTypeSchema>;

/** Bakım planı: gün ve/veya çalışma saati aralığı. TODO(uzman): şablon aralıkları üretici kılavuzlarıyla doğrulanacak. */
export const MaintenancePlanSchema = z
  .object({
    id: NonEmptyString,
    title: NonEmptyString,
    intervalDays: z.number().int().positive().optional(),
    intervalHours: PositiveNumber.optional(),
    lastDoneDate: ISODateSchema.optional(),
    lastDoneHours: NonNegativeNumber.optional(),
    templateRef: NonEmptyString.optional(),
  })
  .strict()
  .refine((p) => p.intervalDays !== undefined || p.intervalHours !== undefined, {
    message: 'Gün veya saat aralığı gerekli',
  });

export type MaintenancePlan = z.infer<typeof MaintenancePlanSchema>;

export const EquipmentSchema = z
  .object({
    id: NonEmptyString,
    type: EquipmentTypeSchema,
    name: NonEmptyString,
    aliases: z.array(NonEmptyString),
    brand: NonEmptyString.optional(),
    model: NonEmptyString.optional(),
    serialNo: NonEmptyString.optional(),
    installDate: ISODateSchema.optional(),
    active: z.boolean(),
    maintenancePlans: z.array(MaintenancePlanSchema),
    hourMeter: z.object({ hours: NonNegativeNumber, asOf: ISODateSchema }).strict().optional(),
  })
  .strict();
export type Equipment = z.infer<typeof EquipmentSchema>;

// ── Finans ─────────────────────────────────────────────────────────────────
export const TRANSACTION_CATEGORIES = [
  'feed',
  'veterinary',
  'insemination',
  'energy',
  'labor',
  'rent',
  'maintenance',
  'milk_sales',
  'animal_sales',
  'subsidy',
  'other',
] as const;

/** Gelir/gider kaydı. Maliyetin tek kaynağı budur; olaylar `transactionId` ile bağlanır. */
export const TransactionSchema = z
  .object({
    id: NonEmptyString,
    date: ISODateSchema,
    direction: z.enum(['income', 'expense']),
    category: z.enum(TRANSACTION_CATEGORIES),
    amount: PositiveNumber,
    currency: z.literal('TRY'),
    vatAmount: NonNegativeNumber.optional(),
    description: NonEmptyString.optional(),
    counterparty: NonEmptyString.optional(),
    eventId: NonEmptyString.optional(),
    feedItemId: NonEmptyString.optional(),
    parcelId: NonEmptyString.optional(),
    seasonId: NonEmptyString.optional(),
    equipmentId: NonEmptyString.optional(),
    /** Süt satışında mandıranın ödediği litre. */
    liters: PositiveNumber.optional(),
    /** Yem alımında miktar (kg); stok ve birim fiyat bundan yazılır. */
    feedKg: PositiveNumber.optional(),
    /** Bu kayıtla birlikte yazılan yem fiyatı; iptalde o da iptal edilir. */
    priceId: NonEmptyString.optional(),
    source: z.enum(['voice', 'photo', 'manual', 'import']),
    createdBy: NonEmptyString,
    createdAt: TimestampSchema,
    voidedAt: TimestampSchema.optional(),
    voidedBy: NonEmptyString.optional(),
  })
  .strict()
  .refine((t) => t.vatAmount === undefined || t.vatAmount <= t.amount, {
    path: ['vatAmount'],
    message: 'KDV tutarı toplam tutarı aşamaz',
  });
export type Transaction = z.infer<typeof TransactionSchema>;

export const FEED_KINDS = ['tmr', 'roughage', 'concentrate', 'other'] as const;
/** Tüketim bu gruplar için günlük TOPLAM kg olarak girilir. */
export const FEED_GROUPS = ['lactating', 'dry', 'heifer', 'calf', 'fattening'] as const;
export type FeedGroup = (typeof FEED_GROUPS)[number];

/** Fiyat burada tutulmaz: bu dokümanı finans yetkisi olmayan çalışan da okur. */
export const FeedItemSchema = z
  .object({
    id: NonEmptyString,
    name: NonEmptyString,
    kind: z.enum(FEED_KINDS),
    origin: z.enum(['purchased', 'own']),
    dryMatterPct: z.number().min(0).max(100).optional(),
    active: z.boolean().default(true),
    /** Günlük tüketim; `from` gününden bir sonraki kayda kadar geçerli. */
    rations: z
      .array(
        z
          .object({
            from: ISODateSchema,
            dailyKg: z.partialRecord(z.enum(FEED_GROUPS), NonNegativeNumber),
          })
          .strict(),
      )
      .default([]),
    /** Son stok sayımı. */
    count: z.object({ date: ISODateSchema, kg: NonNegativeNumber }).strict().optional(),
    /** Alımlar (olay kimliği → miktar). */
    purchases: z
      .record(z.string(), z.object({ date: ISODateSchema, kg: PositiveNumber }).strict())
      .default({}),
  })
  .strict();
export type FeedItem = z.infer<typeof FeedItemSchema>;

// ── Bitkisel üretim (crop) ─────────────────────────────────────────────────
/** Firestore iç içe dizi saklamaz; sınır köşe noktaları listesidir. */
const PointSchema = z
  .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
  .strict();
export type GeoPoint = z.infer<typeof PointSchema>;

export const ParcelSchema = z
  .object({
    id: NonEmptyString,
    name: NonEmptyString,
    aliases: z.array(NonEmptyString),
    areaDecare: PositiveNumber,
    ownership: z.enum(['owned', 'leased']),
    cadastral: z
      .object({
        province: NonEmptyString.optional(),
        district: NonEmptyString.optional(),
        village: NonEmptyString.optional(),
        block: NonEmptyString.optional(),
        parcelNo: NonEmptyString.optional(),
      })
      .strict()
      .optional(),
    boundary: z.array(PointSchema).min(3).max(500).optional(),
    /** Hava durumu ızgarası. */
    gridId: NonEmptyString.optional(),
    active: z.boolean(),
  })
  .strict();
export type Parcel = z.infer<typeof ParcelSchema>;

export const LeaseSchema = z
  .object({
    id: NonEmptyString,
    parcelIds: z.array(NonEmptyString).min(1),
    lessor: NonEmptyString,
    startDate: ISODateSchema,
    endDate: ISODateSchema,
    amount: PositiveNumber,
    currency: z.literal('TRY'),
    unit: z.enum(['per_decare', 'total']),
    payments: z.array(
      z
        .object({
          dueDate: ISODateSchema,
          amount: PositiveNumber,
          paidTxId: NonEmptyString.optional(),
        })
        .strict(),
    ),
  })
  .strict()
  .refine((l) => l.endDate >= l.startDate, {
    path: ['endDate'],
    message: 'Bitiş başlangıçtan önce olamaz',
  });
export type Lease = z.infer<typeof LeaseSchema>;

export const SEASON_STEP_TYPES = [
  'tillage',
  'sowing',
  'fertilizing',
  'spraying',
  'irrigation',
  'mowing',
  'harvest',
] as const;

export const SeasonSchema = z
  .object({
    id: NonEmptyString,
    parcelId: NonEmptyString,
    year: z.number().int().min(2000).max(2100),
    /** 'silage_corn', 'alfalfa', 'wheat', 'barley', 'vetch_mix'… */
    crop: NonEmptyString,
    sowingDate: ISODateSchema.optional(),
    areaDecare: PositiveNumber,
    status: z.enum(['planned', 'active', 'harvested', 'closed']),
    /** Ürün şablonundan kopyalanan, kullanıcının düzenlediği işlem takvimi (ekimden gün sayısı). */
    plan: z
      .array(
        z
          .object({
            id: NonEmptyString,
            type: z.enum(SEASON_STEP_TYPES),
            day: z.number().int().min(0).max(730),
            title: NonEmptyString,
          })
          .strict(),
      )
      .max(30)
      .optional(),
  })
  .strict();
export type Season = z.infer<typeof SeasonSchema>;
