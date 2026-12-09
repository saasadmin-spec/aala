import { describe, expect, it } from 'vitest';
import {
  INVITE_ROLES,
  InviteCodeSchema,
  InviteDocSchema,
  InviteRoleSchema,
  isInviteExpired,
} from './invites';

describe('davet şemaları', () => {
  it('owner davet edilemez', () => {
    expect(InviteRoleSchema.safeParse('owner').success).toBe(false);
    for (const r of INVITE_ROLES) expect(InviteRoleSchema.safeParse(r).success).toBe(true);
  });
  it('kod: yeterince uzun ve URL güvenli', () => {
    expect(InviteCodeSchema.safeParse('a'.repeat(22)).success).toBe(true);
    expect(InviteCodeSchema.safeParse('a'.repeat(21)).success).toBe(false);
    expect(InviteCodeSchema.safeParse('a'.repeat(21) + '/').success).toBe(false);
    expect(InviteCodeSchema.safeParse('a'.repeat(21) + ' ').success).toBe(false);
  });
  it('doküman katı: fazladan alan yok', () => {
    const base = {
      role: 'vet',
      createdBy: 'u1',
      createdAt: '2026-12-09T08:00:00+03:00',
      expiresAt: '2026-12-16T08:00:00+03:00',
    };
    expect(InviteDocSchema.safeParse(base).success).toBe(true);
    expect(InviteDocSchema.safeParse({ ...base, usedBy: 'x' }).success).toBe(false);
  });
  it('süre dolumu: sınır anı dolmuş sayılır', () => {
    const inv = { expiresAt: '2026-12-16T08:00:00+03:00' };
    expect(isInviteExpired(inv, '2026-12-16T07:59:59+03:00')).toBe(false);
    expect(isInviteExpired(inv, '2026-12-16T08:00:00+03:00')).toBe(true);
  });
});
