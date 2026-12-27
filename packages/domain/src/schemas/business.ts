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

export const FeedItemSchema = z
  .object({
    id: NonEmptyString,
    name: NonEmptyString,
    kind: z.enum(['tmr', 'roughage', 'concentrate', 'other']),
    unit: z.enum(['ton', 'kg', 'bale']),
    origin: z.enum(['purchased', 'own']),
    stockQuantity: NonNegativeNumber,
    /** Birim maliyet (TRY/birim): satın alınanda fatura, kendi üretiminde sezon maliyetinden. */
    unitCost: NonNegativeNumber.optional(),
    dryMatterPct: z.number().min(0).max(100).optional(),
  })
  .strict();
export type FeedItem = z.infer<typeof FeedItemSchema>;

// ── Bitkisel üretim (crop) ─────────────────────────────────────────────────
const PolygonSchema = z
  .object({
    type: z.literal('Polygon'),
    coordinates: z.array(z.array(z.tuple([z.number(), z.number()])).min(4)).min(1),
  })
  .strict();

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
    boundary: PolygonSchema.optional(),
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
  })
  .strict();
export type Season = z.infer<typeof SeasonSchema>;
