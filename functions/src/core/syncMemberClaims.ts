import { applyMembership, type MemberDoc } from '@suru/domain';
import type { ClaimsStore, UserFlagStore } from './types';

export type SyncOutcome = 'unchanged' | 'updated' | 'overflow' | 'no-user';

/**
 * `tenants/{t}/members/{uid}` yazımına göre custom claims'i senkronlar (idempotent).
 * Not: kaldırılan üyenin mevcut ID token'ı süresi (≤ 1 saat) dolana kadar geçerli kalır.
 */
export async function syncMemberClaims(
  deps: { claims: ClaimsStore; flags: UserFlagStore },
  tenantId: string,
  uid: string,
  after: Pick<MemberDoc, 'role'> | undefined,
): Promise<SyncOutcome> {
  const role = after?.role ?? null;
  const current = await deps.claims.getClaims(uid);
  if (current === null) return 'no-user';
  const update = applyMembership(current, tenantId, role);
  if (update.overflow) {
    await deps.flags.markClaimsOverflow(uid);
    return 'overflow';
  }
  if (JSON.stringify(update.claims) === JSON.stringify(current ?? {})) return 'unchanged';
  await deps.claims.setClaims(uid, update.claims);
  return 'updated';
}
