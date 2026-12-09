import {
  ConsentInputSchema,
  OnboardingAnswersSchema,
  UserDocSchema,
  applyMembership,
  buildTenant,
  timestampIstanbul,
  todayIstanbul,
} from '@suru/domain';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { TenantError, type ClaimsStore, type TenantStore, type WriteOp } from './types';

/** Kullanıcı başına en fazla bu kadar işletme sahibi olabilir (istismara karşı; K017). */
export const MAX_OWNED_TENANTS = 5;

export const CreateTenantInputSchema = z
  .object({
    /** İstemci üretir (UUID); aynı istek tekrarlanırsa aynı işletme döner, çift kayıt oluşmaz. */
    requestId: z.string().trim().min(8).max(64),
    answers: OnboardingAnswersSchema,
    /** KVKK onayı zorunlu; ses saklama ayrı ve isteğe bağlıdır. */
    consent: ConsentInputSchema,
    displayName: z.string().trim().min(1).max(100).optional(),
    email: z.string().trim().max(200).optional(),
  })
  .strict();
export type CreateTenantInput = z.infer<typeof CreateTenantInputSchema>;

export interface CreateTenantDeps {
  store: TenantStore;
  claims: ClaimsStore;
  now: () => Date;
}

export interface CreateTenantResult {
  tenantId: string;
  /** Aynı `requestId` ile daha önce oluşturulmuştu. */
  existing: boolean;
}

/** Deterministik, Firestore dostu 20 karakterlik işletme kimliği. */
export function tenantIdFor(uid: string, requestId: string): string {
  return createHash('sha256').update(`${uid}:${requestId}`).digest('hex').slice(0, 20);
}

export async function createTenantCore(
  deps: CreateTenantDeps,
  uid: string | undefined,
  rawInput: unknown,
): Promise<CreateTenantResult> {
  if (!uid) throw new TenantError('unauthenticated', 'Oturum açmanız gerekiyor');
  const parsed = CreateTenantInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new TenantError('invalid-argument', parsed.error.issues[0]?.message ?? 'Geçersiz girdi');
  }
  const input = parsed.data;
  const nowDate = deps.now();
  const now = timestampIstanbul(nowDate);
  const today = todayIstanbul(nowDate);
  const tenantId = tenantIdFor(uid, input.requestId);

  const result = await deps.store.transact<CreateTenantResult>(
    uid,
    tenantId,
    ({ user, tenantExists }) => {
      if (tenantExists) return { ops: [], result: { tenantId, existing: true } };
      const owned = user?.ownedTenantCount ?? 0;
      if (owned >= MAX_OWNED_TENANTS) {
        throw new TenantError(
          'resource-exhausted',
          `En fazla ${MAX_OWNED_TENANTS} işletme oluşturabilirsiniz`,
        );
      }
      const built = buildTenant({
        uid,
        ...(input.displayName !== undefined && { displayName: input.displayName }),
        answers: input.answers,
        consent: input.consent,
        today,
        now,
      });
      const base = `tenants/${tenantId}`;
      const userDoc = UserDocSchema.parse({
        ...(input.displayName !== undefined && { displayName: input.displayName }),
        ...(input.email !== undefined && input.email !== '' && { email: input.email }),
        ...(user?.preferredTenantId === undefined && { preferredTenantId: tenantId }),
        ownedTenantCount: owned + 1,
        createdAt: user?.createdAt ?? now,
      });
      const ops: WriteOp[] = [
        { path: base, data: built.tenant, mode: 'create' },
        { path: `${base}/members/${uid}`, data: built.member, mode: 'create' },
        { path: `${base}/summary/current`, data: built.summary, mode: 'create' },
        ...built.tasks.map((t): WriteOp => ({
          path: `${base}/tasks/${t.id}`,
          data: t,
          mode: 'create',
        })),
        ...built.equipment.map((e): WriteOp => ({
          path: `${base}/equipment/${e.id}`,
          data: e,
          mode: 'create',
        })),
        // Mevcut tercih edilen işletme korunur: `preferredTenantId` yalnızca ilk işletmede yazılır.
        { path: `users/${uid}`, data: userDoc, mode: 'merge' },
      ];
      return { ops, result: { tenantId, existing: false } };
    },
  );

  // İstemci token'ı hemen yenileyebilsin diye claim doğrudan yazılır (K009);
  // `onMemberWrite` aynı işi idempotent olarak tekrarlar.
  const current = await deps.claims.getClaims(uid);
  const update = applyMembership(current ?? undefined, result.tenantId, 'owner');
  if (!update.overflow) await deps.claims.setClaims(uid, update.claims);
  return result;
}
