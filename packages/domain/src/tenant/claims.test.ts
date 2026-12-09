import { describe, expect, it } from 'vitest';
import {
  CLAIMS_RESERVE_BYTES,
  MAX_CLAIMS_BYTES,
  applyMembership,
  claimsSize,
  roleFromClaims,
  tenantIdsFromClaims,
} from './claims';

const id = (n: number) => `tenant${String(n).padStart(14, '0')}`; // 20 karakter, Firestore otomatik kimliği boyu

describe('custom claims', () => {
  it('üyelik ekler, günceller, siler; başka claim korunur', () => {
    let c = applyMembership({ admin: true }, 'a', 'owner').claims;
    expect(c).toEqual({ admin: true, t: { a: 'owner' } });
    c = applyMembership(c, 'b', 'vet').claims;
    c = applyMembership(c, 'a', 'manager').claims;
    expect(c).toEqual({ admin: true, t: { a: 'manager', b: 'vet' } });
    c = applyMembership(c, 'a', null).claims;
    c = applyMembership(c, 'b', null).claims;
    expect(c).toEqual({ admin: true });
  });
  it('olmayan üyeliği silmek zararsız; boş claims ile başlanabilir', () => {
    expect(applyMembership(undefined, 'x', null).claims).toEqual({});
    expect(applyMembership(undefined, 'x', 'worker').claims).toEqual({ t: { x: 'worker' } });
  });
  it('girdiyi değiştirmez', () => {
    const input = { t: { a: 'owner' as const } };
    applyMembership(input, 'b', 'vet');
    expect(input).toEqual({ t: { a: 'owner' } });
  });
  it('20 işletmeye kadar sığar, sınır aşılınca eski claims döner ve overflow bildirilir', () => {
    let c: Record<string, unknown> | undefined;
    let overflowAt = -1;
    for (let i = 0; i < 40; i++) {
      const r = applyMembership(c, id(i), 'advisor');
      if (r.overflow) {
        overflowAt = i;
        expect(r.claims).toEqual(c);
        break;
      }
      c = r.claims;
    }
    expect(overflowAt).toBeGreaterThanOrEqual(20);
    expect(claimsSize(c ?? {})).toBeLessThanOrEqual(MAX_CLAIMS_BYTES - CLAIMS_RESERVE_BYTES);
  });
  it('sınırdayken rol güncellemesi/silme yine çalışır', () => {
    let c: Record<string, unknown> | undefined;
    for (let i = 0; i < 40; i++) {
      const r = applyMembership(c, id(i), 'advisor');
      if (r.overflow) break;
      c = r.claims;
    }
    const ids = tenantIdsFromClaims(c);
    expect(applyMembership(c, ids[0]!, 'owner').overflow).toBe(false);
    expect(applyMembership(c, ids[0]!, null).overflow).toBe(false);
  });
  it('rol ve işletme listesi okunur; geçersiz değer yok sayılır', () => {
    const c = { t: { a: 'owner', b: 'hacker' } };
    expect(roleFromClaims(c, 'a')).toBe('owner');
    expect(roleFromClaims(c, 'b')).toBeUndefined();
    expect(roleFromClaims(c, 'z')).toBeUndefined();
    expect(roleFromClaims(undefined, 'a')).toBeUndefined();
    expect(roleFromClaims({ t: 5 }, 'a')).toBeUndefined();
    expect(tenantIdsFromClaims(c)).toEqual(['a', 'b']);
    expect(tenantIdsFromClaims({})).toEqual([]);
  });
  it('çok baytlı karakterler doğru sayılır', () => {
    expect(claimsSize({ a: 'ğ' })).toBe(JSON.stringify({ a: 'ğ' }).length + 1);
    expect(claimsSize({ a: '😀' })).toBe(JSON.stringify({ a: '😀' }).length + 2);
  });
});
