/**
 * Rapor kataloğu: kimlik, parametre şeması, veri bağımlılığı ve modelin seçtiği açıklama.
 * Bileşenler `apps/web/src/reports` içindedir (bu paket React'sizdir).
 */
import { z } from 'zod';
import { can, ISODateSchema, type Role } from '@suru/domain';

export * from './range';

export const REPORT_IDS = [
  'herd_overview',
  'repro_calendar',
  'upcoming_calvings',
  'dry_off_list',
  'heifer_pipeline',
  'animal_milk_curve',
  'herd_milk_trend',
  'kpi_milk',
  'kpi_repro',
] as const;
export type ReportId = (typeof REPORT_IDS)[number];

export const ReportParamsSchema = z
  .object({
    animalId: z
      .string()
      .regex(/^[\w-]+$/)
      .optional(),
    from: ISODateSchema.optional(),
    to: ISODateSchema.optional(),
  })
  .strict();
export type ReportParams = z.infer<typeof ReportParamsSchema>;
export type ReportParam = keyof ReportParams;

export interface ReportDef {
  id: ReportId;
  /** `show_report` aracına eklenen açıklama (model yalnızca listeden seçer). */
  description: string;
  params: readonly ReportParam[];
  /** Raporun okuduğu veri; maliyeti belirler. */
  data: 'summary' | 'animals' | 'events' | 'stats';
}

export const REPORTS: readonly ReportDef[] = [
  {
    id: 'herd_overview',
    description: 'Sürü özeti: aşamalara göre hayvan sayıları.',
    params: [],
    data: 'summary',
  },
  {
    id: 'repro_calendar',
    description: 'Üreme takvimi: yaklaşan tohumlama, gebelik muayenesi ve kızgınlık işleri.',
    params: [],
    data: 'summary',
  },
  {
    id: 'upcoming_calvings',
    description: 'Beklenen doğumlar ("bu yıl kaç doğum bekliyoruz", "bu ay kim doğuracak").',
    params: ['from', 'to'],
    data: 'animals',
  },
  {
    id: 'dry_off_list',
    description: 'Kuruya ayrılacak inekler.',
    params: [],
    data: 'summary',
  },
  {
    id: 'heifer_pipeline',
    description: 'Düve ve dişi buzağı durumu.',
    params: [],
    data: 'summary',
  },
  {
    id: 'animal_milk_curve',
    description: 'Tek bir ineğin süt grafiği (animalRef gerekir).',
    params: ['animalId', 'from', 'to'],
    data: 'events',
  },
  {
    id: 'herd_milk_trend',
    description: 'Sürünün aylık süt eğilimi (tank toplamı ve ölçülen süt).',
    params: ['from', 'to'],
    data: 'stats',
  },
  {
    id: 'kpi_milk',
    description: 'Süt göstergeleri: inek başına süt, sağmal oranı, laktasyon günü.',
    params: [],
    data: 'events',
  },
  {
    id: 'kpi_repro',
    description: 'Üreme göstergeleri: buzağılama aralığı, boş gün, gebe kalma oranı.',
    params: [],
    data: 'events',
  },
];

export const isReportId = (v: unknown): v is ReportId =>
  (REPORT_IDS as readonly unknown[]).includes(v);

export const reportById = (id: ReportId): ReportDef => REPORTS.find((r) => r.id === id)!;

/** Aylık sayaçları yalnızca sahip ve yönetici okuyabilir (firestore.rules `stats`). */
export const canSeeReport = (role: Role, def: ReportDef): boolean =>
  def.data !== 'stats' || can(role, 'finance.read');
export * from './select';
