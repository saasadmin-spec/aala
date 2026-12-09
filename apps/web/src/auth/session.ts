import { roleFromClaims, tenantIdsFromClaims, type Role } from '@suru/domain';

export interface Membership {
  tenantId: string;
  role: Role;
}

/** ID token claim'lerinden (`t: { [tenantId]: role }`) üyelik listesi; geçersiz roller atlanır. */
export function deriveMemberships(claims: Record<string, unknown> | undefined): Membership[] {
  const out: Membership[] = [];
  for (const tenantId of tenantIdsFromClaims(claims)) {
    const role = roleFromClaims(claims, tenantId);
    if (role) out.push({ tenantId, role });
  }
  return out;
}

/**
 * Aktif işletme: mevcut seçim hâlâ geçerliyse o; değilse kullanıcının tercih ettiği; o da yoksa
 * kimliğe göre ilk üyelik. Üyelik yoksa `null` (onboarding gerekir).
 */
export function chooseActiveTenant(
  memberships: readonly Membership[],
  preferredTenantId?: string,
  currentTenantId?: string | null,
): string | null {
  const has = (id: string | null | undefined): id is string =>
    id != null && memberships.some((m) => m.tenantId === id);
  if (has(currentTenantId)) return currentTenantId;
  if (has(preferredTenantId)) return preferredTenantId;
  return memberships[0]?.tenantId ?? null;
}
