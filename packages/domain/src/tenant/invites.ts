import { z } from 'zod';
import { NonEmptyString, TimestampSchema } from '../schemas/primitives';

/** Davetle verilebilen roller. `owner` davet edilemez (sahiplik devri ayrı bir karar). */
export const INVITE_ROLES = ['manager', 'worker', 'vet', 'advisor'] as const;
export const InviteRoleSchema = z.enum(INVITE_ROLES);
export type InviteRole = z.infer<typeof InviteRoleSchema>;

/** Bir işletmedeki üye ve açık davet sınırları (istismar ve claims boyutu için; K017). */
export const MAX_MEMBERS = 20;
export const MAX_OPEN_INVITES = 20;
export const INVITE_TTL_DAYS = 7;

/** Davet bağlantısındaki gizli kod: URL güvenli, en az 128 bit rastgelelik (22+ karakter). */
export const InviteCodeSchema = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/, 'Geçersiz davet kodu');

/**
 * `tenants/{t}/invites/{sha256(kod)}`. Kodun kendisi saklanmaz; doküman kimliği özetidir.
 * Kabul edilince doküman silinir (üyelikte `invitedBy` izi kalır).
 */
export const InviteDocSchema = z
  .object({
    role: InviteRoleSchema,
    createdBy: NonEmptyString,
    createdAt: TimestampSchema,
    expiresAt: TimestampSchema,
  })
  .strict();
export type InviteDoc = z.infer<typeof InviteDocSchema>;

/**
 * Süre dolumu karşılaştırması. Tüm zaman damgaları `+03:00` (timestampIstanbul) biçiminde
 * olduğundan metin karşılaştırması doğrudur; Firestore sorguları da buna dayanır.
 */
export function isInviteExpired(invite: Pick<InviteDoc, 'expiresAt'>, now: string): boolean {
  return invite.expiresAt <= now;
}
