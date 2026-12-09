import type { Role } from '../schemas/tenant';

/** Firebase custom claims sınırı 1000 bayt; standart alanlar için pay bırakılır. */
export const MAX_CLAIMS_BYTES = 1000;
export const CLAIMS_RESERVE_BYTES = 100;

export interface TenantClaims {
  t: Record<string, Role>;
}

function utf8Length(s: string): number {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

export function claimsSize(claims: Record<string, unknown>): number {
  return utf8Length(JSON.stringify(claims));
}

export interface ClaimsUpdate {
  claims: Record<string, unknown>;
  /** Boyut sınırı aşılacağı için yeni üyelik claim'e yazılmadı. */
  overflow: boolean;
}

/**
 * Mevcut claims üzerinde bir üyeliği ekler/günceller/siler (saf). `role === null` üyeliği siler.
 * Başka claim anahtarları korunur. Sınır aşılırsa eski claims aynen döner ve `overflow: true` olur.
 */
export function applyMembership(
  current: Record<string, unknown> | undefined,
  tenantId: string,
  role: Role | null,
): ClaimsUpdate {
  const base = { ...(current ?? {}) };
  const t = { ...((base.t as Record<string, Role> | undefined) ?? {}) };
  if (role === null) delete t[tenantId];
  else t[tenantId] = role;
  const next: Record<string, unknown> = { ...base };
  if (Object.keys(t).length > 0) next.t = t;
  else delete next.t;
  if (claimsSize(next) > MAX_CLAIMS_BYTES - CLAIMS_RESERVE_BYTES) {
    return { claims: base, overflow: true };
  }
  return { claims: next, overflow: false };
}

/** Claims'ten rol okur (istemci ve test yardımcısı). Geçersiz değerler yok sayılır. */
export function roleFromClaims(
  claims: Record<string, unknown> | undefined,
  tenantId: string,
): Role | undefined {
  const t = claims?.t;
  if (typeof t !== 'object' || t === null) return undefined;
  const r = (t as Record<string, unknown>)[tenantId];
  return r === 'owner' || r === 'manager' || r === 'worker' || r === 'vet' || r === 'advisor'
    ? r
    : undefined;
}

export function tenantIdsFromClaims(claims: Record<string, unknown> | undefined): string[] {
  const t = claims?.t;
  return typeof t === 'object' && t !== null ? Object.keys(t).sort() : [];
}
