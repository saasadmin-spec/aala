import { MaintenancePlanSchema, type MaintenancePlan } from '../schemas/business';

export interface PlanFields {
  title: string;
  intervalDays: string;
  intervalHours: string;
  lastDoneDate: string;
  lastDoneHours: string;
}

/** "1.250" ve "12,5" gibi Türkçe yazımları sayıya çevirir; boş alan `undefined`. */
export function parseHours(text: string): number | undefined {
  const clean = text.trim().replace(/\./g, '').replace(',', '.');
  if (!clean) return undefined;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : Number.NaN;
}

/** Plan formu → şema; geçersizse (aralık yok, sayı bozuk) `undefined`. */
export function toMaintenancePlan(id: string, fields: PlanFields): MaintenancePlan | undefined {
  const days = parseHours(fields.intervalDays);
  const hours = parseHours(fields.intervalHours);
  const lastHours = parseHours(fields.lastDoneHours);
  const parsed = MaintenancePlanSchema.safeParse({
    id,
    title: fields.title.trim(),
    ...(days !== undefined && { intervalDays: days }),
    ...(hours !== undefined && { intervalHours: hours }),
    ...(fields.lastDoneDate && { lastDoneDate: fields.lastDoneDate }),
    ...(lastHours !== undefined && { lastDoneHours: lastHours }),
  });
  return parsed.success ? parsed.data : undefined;
}
