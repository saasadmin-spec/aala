import { describe, expect, it } from 'vitest';
import { errorCode, isPermanentTenantError, mapAuthError } from './errors';
import { tr } from '../i18n/tr';

describe('mapAuthError', () => {
  it('kullanıcı iptali sessizdir', () => {
    expect(mapAuthError('auth/popup-closed-by-user')).toBeNull();
    expect(mapAuthError('auth/cancelled-popup-request')).toBeNull();
  });
  it('bilinen kodlar anahtara, bilinmeyenler genel hataya eşlenir', () => {
    expect(mapAuthError('auth/popup-blocked')).toBe('auth.error.popupBlocked');
    expect(mapAuthError('auth/network-request-failed')).toBe('auth.error.network');
    expect(mapAuthError('functions/unavailable')).toBe('auth.error.network');
    expect(mapAuthError('auth/invalid-email')).toBe('auth.error.invalidEmail');
    expect(mapAuthError('auth/expired-action-code')).toBe('auth.error.linkInvalid');
    expect(mapAuthError('functions/resource-exhausted')).toBe('tenant.error.limit');
    expect(mapAuthError('functions/invalid-argument')).toBe('tenant.error.invalid');
    expect(mapAuthError('baska/sey')).toBe('auth.error.unknown');
    expect(mapAuthError(undefined)).toBe('auth.error.unknown');
  });
  it("tüm anahtarlar tr.ts'te tanımlı", () => {
    for (const c of [
      'auth/popup-blocked',
      'auth/network-request-failed',
      'auth/invalid-email',
      'auth/invalid-action-code',
      'functions/resource-exhausted',
      'functions/invalid-argument',
      'x',
    ]) {
      const k = mapAuthError(c);
      expect(k && k in tr).toBe(true);
    }
  });
  it('errorCode ve kalıcı hata ayrımı', () => {
    expect(errorCode({ code: 'a/b' })).toBe('a/b');
    expect(errorCode(new Error('x'))).toBeUndefined();
    expect(errorCode(null)).toBeUndefined();
    expect(isPermanentTenantError('functions/resource-exhausted')).toBe(true);
    expect(isPermanentTenantError('functions/unavailable')).toBe(false);
  });
});
