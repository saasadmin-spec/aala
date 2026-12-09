import { EVENT_TYPES, type EventType } from '../schemas/events';
import type { Role } from '../schemas/tenant';

/**
 * Rol yetkileri için TEK KAYNAK (`docs/02-mimari.md` tablosu). `firestore.rules` bu tabloyla
 * birebir eşleşmeli; kural testleri her hücreyi sınar.
 */
export const ACTIONS = [
  'tenant.read',
  'tenant.update', // profil, modül, ayarlar
  'members.read',
  'members.write',
  'invites.manage', // davet oluşturma/listeleme/iptal
  'event.write', // olay + özet + görev
  'animal.createDelete',
  'equipment.createDelete',
  'parcel.write', // parsel, sezon (crop modülü açıkken)
  'finance.read',
  'finance.write',
  'feed.write',
  'protocol.write',
  'reports.read', // stats, usage
] as const;
export type Action = (typeof ACTIONS)[number];

const ALL: readonly Role[] = ['owner', 'manager', 'worker', 'vet', 'advisor'];

export const PERMISSIONS: Record<Action, readonly Role[]> = {
  'tenant.read': ALL,
  'tenant.update': ['owner'],
  'members.read': ALL,
  'members.write': ['owner'],
  'invites.manage': ['owner'],
  'event.write': ['owner', 'manager', 'worker', 'vet'],
  'animal.createDelete': ['owner', 'manager'],
  'equipment.createDelete': ['owner', 'manager'],
  'parcel.write': ['owner', 'manager'],
  'finance.read': ['owner', 'manager', 'advisor'],
  'finance.write': ['owner', 'manager'],
  'feed.write': ['owner', 'manager', 'worker'],
  'protocol.write': ['owner', 'manager', 'vet'],
  'reports.read': ['owner', 'manager'],
};

/** Veterinerin yazabildiği olay türleri. TODO(uzman): liste ürün kararıdır, veterinerle gözden geçirilecek. */
export const VET_EVENT_TYPES = [
  'treatment',
  'vaccination',
  'hoof_trim',
  'pregnancy_check',
  'body_condition',
  'note',
] as const satisfies readonly EventType[];

export function can(role: Role, action: Action): boolean {
  return PERMISSIONS[action].includes(role);
}

const CROP_TYPES = new Set<string>(EVENT_TYPES.crop);
export function isCropEventType(type: string): boolean {
  return CROP_TYPES.has(type);
}

/** Rolün belirli olay türünü yazıp yazamayacağı (modül kontrolü ayrıdır: `crop` kapalıysa crop olayları reddedilir). */
export function canWriteEventType(role: Role, type: EventType): boolean {
  if (!can(role, 'event.write')) return false;
  if (role === 'vet') return (VET_EVENT_TYPES as readonly string[]).includes(type);
  return true;
}
