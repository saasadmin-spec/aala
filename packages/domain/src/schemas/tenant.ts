import { z } from 'zod';
import { ISODateSchema, NonEmptyString, TimestampSchema } from './primitives';
import {
  FeaturesSchema,
  ModulesSchema,
  OnboardingAnswersSchema,
  OnboardingStateSchema,
} from './onboarding';
import { SettingsSchema } from './settings';
import { PushSchema } from '../notify/digest';

export const ROLES = ['owner', 'manager', 'worker', 'vet', 'advisor'] as const;
export const RoleSchema = z.enum(ROLES);
export type Role = z.infer<typeof RoleSchema>;

/** KVKK aydınlatma/açık rıza kaydı. Ses saklama ayrı ve varsayılan kapalıdır. */
export const ConsentInputSchema = z
  .object({
    kvkkAccepted: z.literal(true, { error: 'KVKK aydınlatmasını onaylamanız gerekiyor' }),
    textVersion: NonEmptyString,
    audioStorage: z.boolean(),
  })
  .strict();
export type ConsentInput = z.infer<typeof ConsentInputSchema>;

export const ConsentRecordSchema = z
  .object({
    acceptedAt: TimestampSchema,
    textVersion: NonEmptyString,
    audioStorage: z.boolean(),
  })
  .strict();

/** `tenants/{t}` dokümanı. İstemci yalnızca owner olarak ve `plan`/`createdAt` hariç günceller. */
export const TenantDocSchema = z
  .object({
    profile: OnboardingAnswersSchema,
    modules: ModulesSchema,
    features: FeaturesSchema,
    settings: SettingsSchema,
    onboarding: OnboardingStateSchema,
    consent: ConsentRecordSchema,
    /** Ücretli plan modeli netleşene kadar sabit (K017). */
    plan: z.literal('pilot'),
    createdAt: TimestampSchema,
    createdBy: NonEmptyString,
  })
  .strict();
export type TenantDoc = z.infer<typeof TenantDocSchema>;

/** `tenants/{t}/members/{uid}` */
export const MemberDocSchema = z
  .object({
    role: RoleSchema,
    displayName: NonEmptyString.optional(),
    invitedBy: NonEmptyString.optional(),
    joinedAt: TimestampSchema,
  })
  .strict();
export type MemberDoc = z.infer<typeof MemberDocSchema>;

/** `users/{uid}`: yetki taşımaz; claims yalnızca Auth'ta tutulur. */
export const UserDocSchema = z
  .object({
    displayName: NonEmptyString.optional(),
    email: z.string().optional(),
    preferredTenantId: NonEmptyString.optional(),
    /** Sunucu tarafından yazılır; kullanıcı başına işletme sınırı için. */
    ownedTenantCount: z.number().int().nonnegative(),
    /** Claims boyut sınırı aşıldığında sunucu işaretler. */
    claimsOverflow: z.boolean().optional(),
    /** Bildirim tercihi ve cihazlar (kullanıcı yazar). */
    push: PushSchema.optional(),
    /** Aynı gün ikinci bildirim gitmesin (sunucu yazar). */
    lastDigestOn: ISODateSchema.optional(),
    createdAt: TimestampSchema,
  })
  .strict();
export type UserDoc = z.infer<typeof UserDocSchema>;
