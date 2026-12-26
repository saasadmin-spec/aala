import { z } from 'zod';
import { TimeSchema } from './primitives';

/**
 * Biyolojik ve işletme ayarları. Değerler `docs/05-kural-motoru.md` tablosundandır ve kod içinde
 * sabit yazılmaz: `defaultSettings` + tenant `settings` birleşimi (`resolveSettings`) kullanılır.
 * ⚠️ Canlıya almadan önce işletmenin veteriner hekimiyle gözden geçirilmeli (TODO(uzman)).
 */
export const SETTING_RANGES = {
  gestationDays: [270, 295],
  estrusCycleDays: [18, 24],
  pregnancyCheckDays: [28, 45],
  voluntaryWaitingDays: [40, 70],
  noHeatAlertDays: [55, 90],
  dryOffBeforeCalving: [45, 70],
  closeUpBeforeCalving: [14, 28],
  weaningAgeDays: [42, 90],
  heiferBreedingAgeMonths: [12, 17],
  heiferBreedingWeightRatio: [0.5, 0.65],
  colostrumHours: [1, 6],
  freshCowCheckDays: [7, 14],
} as const satisfies Record<string, readonly [number, number]>;

type RangedKey = keyof typeof SETTING_RANGES;

function ranged(key: RangedKey, integer = true) {
  const [min, max] = SETTING_RANGES[key];
  const base = integer ? z.number().int() : z.number();
  return base.min(min).max(max);
}

export const SettingsSchema = z
  .object({
    gestationDays: ranged('gestationDays'),
    estrusCycleDays: ranged('estrusCycleDays'),
    /** Tohumlama sonrası geri dönüş kızgınlığı penceresi [başlangıç, bitiş] (gün). */
    returnHeatWindow: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    pregnancyCheckDays: ranged('pregnancyCheckDays'),
    voluntaryWaitingDays: ranged('voluntaryWaitingDays'),
    noHeatAlertDays: ranged('noHeatAlertDays'),
    dryOffBeforeCalving: ranged('dryOffBeforeCalving'),
    closeUpBeforeCalving: ranged('closeUpBeforeCalving'),
    weaningAgeDays: ranged('weaningAgeDays'),
    heiferBreedingAgeMonths: ranged('heiferBreedingAgeMonths'),
    heiferBreedingWeightRatio: ranged('heiferBreedingWeightRatio', false),
    /** Irka göre ayar; aralık sınırı yok (TODO(uzman): ırk tablosu). */
    matureWeightKg: z.number().positive(),
    colostrumHours: ranged('colostrumHours', false),
    freshCowCheckDays: ranged('freshCowCheckDays'),
    milkingsPerDay: z.union([z.literal(2), z.literal(3)]),
    milkingTimes: z.array(TimeSchema).min(2).max(3),
    testDayFrequency: z.enum(['every_milking', 'weekly', 'twice_monthly', 'monthly']),
    /** Mekanik süt ölçerinin fazla gösterme payı (%) ve sütün yoğunluğu (K031). */
    meterOverReadPct: z.number().min(0).max(20).default(3),
    milkDensityKgPerL: z.number().min(1).max(1.1).default(1.03),
    /** Sabah bildirim saati (sağımdan 30 dk sonra; docs/10). */
    notificationTime: TimeSchema,
    // Kural pencereleri (docs/05). `default`: eski tenant dokümanlarında alan olmayabilir.
    /** Beklenen kızgınlığın ± gün penceresi. */
    heatWindowDays: z.number().int().nonnegative().default(3),
    /** Kuruya ayırma hedefinin ± gün penceresi. */
    dryOffWindowDays: z.number().int().nonnegative().default(5),
    /** Beklenen doğumdan kaç gün önce hazırlık hatırlatılır. */
    calvingPrepDays: z.array(z.number().int().positive()).default([7, 1]),
    /** Beklenen doğumdan kaç gün sonra "doğum kaydı yok" uyarısı. */
    calvingOverdueDays: z.number().int().positive().default(7),
    heiferStageMonths: z.number().int().positive().default(6),
    bullStageMonths: z.number().int().positive().default(6),
    repeatBreedingCount: z.number().int().min(2).default(3),
    /** Belirsiz gebelik muayenesinden sonra yeniden kontrol. TODO(uzman): süre. */
    pregnancyRecheckDays: z.number().int().positive().default(7),
    /** Ağız sütü/göbek bakımı görevinin doğumdan sonra açık kaldığı gün. TODO(uzman). */
    newbornCareDays: z.number().int().nonnegative().default(1),
    /** Buzağı yasal bildirim süresi. Varsayılan yok (TODO(uzman): mevzuat); boşsa görev üretilmez. */
    calfRegistrationDays: z.number().int().positive().optional(),
    /** Bu gruptaki hayvan zaten ayrılmıştır: "yakın kuru gruba al" görevi üretilmez. */
    closeUpGroups: z.array(z.string().min(1)).default(['Yakın kuru']),
  })
  .strict()
  .refine((s) => s.returnHeatWindow[0] < s.returnHeatWindow[1], {
    path: ['returnHeatWindow'],
    message: 'Pencere başlangıcı bitişten küçük olmalı',
  })
  .refine((s) => s.dryOffBeforeCalving > s.closeUpBeforeCalving, {
    path: ['dryOffBeforeCalving'],
    message: 'Kuruya ayırma, yakın kuru döneminden önce olmalı',
  })
  .refine((s) => s.milkingTimes.length === s.milkingsPerDay, {
    path: ['milkingTimes'],
    message: 'Sağım saatleri sayısı günlük sağım sayısına eşit olmalı',
  });
export type Settings = z.infer<typeof SettingsSchema>;

export const defaultSettings: Settings = {
  gestationDays: 280,
  estrusCycleDays: 21,
  returnHeatWindow: [18, 24],
  pregnancyCheckDays: 32,
  voluntaryWaitingDays: 50,
  noHeatAlertDays: 70,
  dryOffBeforeCalving: 60,
  closeUpBeforeCalving: 21,
  weaningAgeDays: 60,
  heiferBreedingAgeMonths: 14,
  heiferBreedingWeightRatio: 0.55,
  matureWeightKg: 650,
  colostrumHours: 2,
  freshCowCheckDays: 10,
  milkingsPerDay: 2,
  milkingTimes: ['05:30', '17:30'],
  testDayFrequency: 'twice_monthly',
  meterOverReadPct: 3,
  milkDensityKgPerL: 1.03,
  notificationTime: '06:00',
  heatWindowDays: 3,
  dryOffWindowDays: 5,
  calvingPrepDays: [7, 1],
  calvingOverdueDays: 7,
  heiferStageMonths: 6,
  bullStageMonths: 6,
  repeatBreedingCount: 3,
  pregnancyRecheckDays: 7,
  newbornCareDays: 1,
  closeUpGroups: ['Yakın kuru'],
};

/** Tenant ayarlarını varsayılanlarla birleştirir ve doğrular (saf). Geçersizse hata fırlatır. */
export function resolveSettings(overrides: Partial<Settings> = {}): Settings {
  const defined = Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined));
  return SettingsSchema.parse({ ...defaultSettings, ...defined });
}
