import { describe, expect, it } from 'vitest';
import { chooseActiveTenant, deriveMemberships } from './session';

describe('deriveMemberships', () => {
  it("claim'lerden üyelikleri sıralı çıkarır, geçersiz rolleri atlar", () => {
    expect(deriveMemberships({ t: { b: 'vet', a: 'owner', c: 'hacker' }, iss: 'x' })).toEqual([
      { tenantId: 'a', role: 'owner' },
      { tenantId: 'b', role: 'vet' },
    ]);
  });
  it('claim yoksa boş', () => {
    expect(deriveMemberships(undefined)).toEqual([]);
    expect(deriveMemberships({})).toEqual([]);
    expect(deriveMemberships({ t: 'owner' })).toEqual([]);
  });
});

describe('chooseActiveTenant', () => {
  const m = [
    { tenantId: 'a', role: 'owner' as const },
    { tenantId: 'b', role: 'vet' as const },
  ];
  it('mevcut seçim geçerliyse korunur', () => {
    expect(chooseActiveTenant(m, 'a', 'b')).toBe('b');
  });
  it('mevcut geçersizse tercih edilen, o da yoksa ilk üyelik', () => {
    expect(chooseActiveTenant(m, 'b', 'silinmis')).toBe('b');
    expect(chooseActiveTenant(m, 'yok', null)).toBe('a');
    expect(chooseActiveTenant(m)).toBe('a');
  });
  it('üyelik yoksa null', () => {
    expect(chooseActiveTenant([], 'a', 'a')).toBeNull();
  });
});
