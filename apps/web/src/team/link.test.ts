import { describe, expect, it } from 'vitest';
import { buildInviteLink, formatDateTr, invitePath, parseInviteParams } from './link';

const CODE = 'Ab-_'.repeat(6); // 24 karakter

describe('davet bağlantısı', () => {
  it('oluşturur ve ayrıştırır', () => {
    expect(buildInviteLink('https://x.app', 'tenant1', CODE)).toBe(
      `https://x.app/davet/tenant1/${CODE}`,
    );
    expect(invitePath('t', CODE)).toBe(`/davet/t/${CODE}`);
    expect(parseInviteParams('t', CODE)).toEqual({ tenantId: 't', code: CODE });
  });
  it('bozuk kod veya eksik parametre reddedilir', () => {
    expect(parseInviteParams('t', 'kisa')).toBeNull();
    expect(parseInviteParams(undefined, CODE)).toBeNull();
    expect(parseInviteParams('t', undefined)).toBeNull();
  });
  it('tarih biçimi', () => {
    expect(formatDateTr('2026-12-16T08:00:00+03:00')).toBe('16.12.2026');
    expect(formatDateTr('bozuk')).toBe('bozuk');
  });
});
