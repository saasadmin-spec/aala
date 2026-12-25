import { addDays, can, todayIstanbul, type Role } from '@suru/domain';
import { TenantError } from './types';

/** Çevrimdışı kuyrukta en çok bu kadar beklemiş kayıt yorumlanır. */
const MAX_AGE_DAYS = 30;

export type UsageField = 'voiceCalls' | 'photoCalls';

export interface UsageStore {
  /** Bugünkü sayaç sınırın altındaysa artırır ve true döner (tek transaction). */
  reserve(tenantId: string, day: string, limit: number, field: UsageField): Promise<boolean>;
}

export interface Caller {
  uid: string;
  /** Rol claim'i: `{ [tenantId]: role }`. */
  tenants: Record<string, unknown>;
}

/** Model çağrısı öncesi ortak denetim: rol, kayıt günü ve günlük sınır (sayaç artar). */
export async function authorizeModelCall(
  deps: { usage: UsageStore; dailyLimit: number; now: () => Date },
  caller: Caller,
  req: { tenantId: string; recordedOn: string },
  field: UsageField,
): Promise<void> {
  const role = caller.tenants[req.tenantId] as Role | undefined;
  if (!role || !can(role, 'event.write'))
    throw new TenantError('permission-denied', 'Bu işletmede kayıt yetkiniz yok');
  const today = todayIstanbul(deps.now());
  if (req.recordedOn > today || req.recordedOn < addDays(today, -MAX_AGE_DAYS))
    throw new TenantError('invalid-argument', 'Kayıt tarihi geçersiz');
  if (!(await deps.usage.reserve(req.tenantId, today, deps.dailyLimit, field)))
    throw new TenantError('resource-exhausted', 'Bugünkü sınır doldu');
}
